<?php
require_once __DIR__ . '/../config/setPath.php';

 
require_once __DIR__ . '/Database.php';

class Portfolio {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
        $this->createTableIfNotExists();
    }

    private function createTableIfNotExists() { 
        $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        
        if ($driver === 'sqlite') {
            $query = "CREATE TABLE IF NOT EXISTS portfolio_projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                image TEXT,
                project_url TEXT,
                github_url TEXT,
                technologies TEXT,
                category TEXT,
                completion_date TEXT,
                featured INTEGER DEFAULT 0,
                created_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            )";
        } else {
            $query = "CREATE TABLE IF NOT EXISTS portfolio_projects (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                image VARCHAR(255),
                project_url VARCHAR(255),
                github_url VARCHAR(255),
                technologies VARCHAR(255),
                category VARCHAR(255),
                completion_date DATE,
                featured BOOLEAN DEFAULT FALSE,
                created_by INT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )";
        }
        
        $this->db->exec($query);

        $columnRows = $this->db->query($driver === 'sqlite' ? 'PRAGMA table_info(portfolio_projects)' : 'SHOW COLUMNS FROM portfolio_projects')->fetchAll(PDO::FETCH_ASSOC);
        $columns = array_column($columnRows, $driver === 'sqlite' ? 'name' : 'Field');
        if (!in_array('category', $columns, true)) {
            $this->db->exec('ALTER TABLE portfolio_projects ADD COLUMN category ' . ($driver === 'sqlite' ? 'TEXT' : 'VARCHAR(255)'));
        }

        // CLI (tests, one-off scripts) never seeds, so it never writes into uploads/.
        if (PHP_SAPI !== 'cli') $this->applySeeds();
    }

    /**
     * Inserts each project in includes/portfolio_seed.php once. The key is
     * recorded first inside the transaction, so concurrent requests cannot add
     * it twice, and a project removed in the admin panel is not added back.
     */
    private function applySeeds() {
        $seeds = require __DIR__ . '/../includes/portfolio_seed.php';
        if (!$seeds) return;
        $this->db->exec("CREATE TABLE IF NOT EXISTS portfolio_seeds (
            seed_key VARCHAR(64) PRIMARY KEY,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )");
        $applied = $this->db->query('SELECT seed_key FROM portfolio_seeds')->fetchAll(PDO::FETCH_COLUMN);

        foreach ($seeds as $key => $seed) {
            if (in_array($key, $applied, true)) continue;
            $copied = null;
            try {
                $this->db->beginTransaction();
                $this->db->prepare('INSERT INTO portfolio_seeds (seed_key) VALUES (?)')->execute([$key]);

                if (isset($seed['strip_tech_versions'])) {
                    // Owner preference: name languages without versions ("PHP", not "PHP 8.2").
                    $rows = $this->db->query('SELECT id, technologies FROM portfolio_projects')->fetchAll(PDO::FETCH_ASSOC);
                    $update = $this->db->prepare('UPDATE portfolio_projects SET technologies = ? WHERE id = ?');
                    foreach ($rows as $row) {
                        $clean = preg_replace_callback('/\\b(' . implode('|', $seed['strip_tech_versions']) . ')\\s*v?\\d+(?:\\.\\d+)*\\+?/i',
                            fn($m) => $seed['strip_tech_versions'][array_search(strtolower($m[1]), array_map('strtolower', $seed['strip_tech_versions']))],
                            (string)$row['technologies']);
                        if ($clean !== $row['technologies']) $update->execute([$clean, $row['id']]);
                    }
                    $this->db->commit();
                    continue;
                }

                if (isset($seed['replace_project_url'])) {
                    $replacement = $seed['replace_project_url'];
                    $update = $this->db->prepare('UPDATE portfolio_projects SET project_url = ? WHERE project_url = ?');
                    $update->execute([$replacement['to'], $replacement['from']]);
                    $this->db->commit();
                    continue;
                }

                $exists = $this->db->prepare('SELECT COUNT(*) FROM portfolio_projects WHERE title = ?');
                $exists->execute([$seed['title']]);
                if (!$exists->fetchColumn()) {
                    $image = null;
                    $source = __DIR__ . '/../' . $seed['image_source'];
                    $uploadDir = __DIR__ . '/../uploads/portfolio/';
                    if (is_file($source) && (is_dir($uploadDir) || mkdir($uploadDir, 0755, true))) {
                        $filename = uniqid('', true) . '_' . basename($source);
                        if (copy($source, $uploadDir . $filename)) {
                            chmod($uploadDir . $filename, 0644);
                            $copied = $uploadDir . $filename;
                            $image = 'uploads/portfolio/' . $filename;
                        }
                    }
                    $stmt = $this->db->prepare("INSERT INTO portfolio_projects (
                            title, description, image, project_url, github_url, technologies, category, completion_date, featured, created_by
                        ) VALUES (
                            :title, :description, :image, :project_url, :github_url, :technologies, :category, :completion_date, :featured, 1
                        )");
                    $stmt->execute([
                        ':title' => $seed['title'],
                        ':description' => $seed['description'],
                        ':image' => $image,
                        ':project_url' => $seed['project_url'],
                        ':github_url' => $seed['github_url'],
                        ':technologies' => $seed['technologies'],
                        ':category' => $seed['category'],
                        ':completion_date' => $seed['completion_date'],
                        ':featured' => (int)$seed['featured'],
                    ]);
                }
                $this->db->commit();
            } catch (PDOException $e) {
                // Another request recorded the key first, or the insert failed.
                if ($this->db->inTransaction()) $this->db->rollBack();
                if ($copied !== null && is_file($copied)) unlink($copied);
                if ($e->getCode() !== '23000') error_log('Portfolio seed ' . $key . ' failed: ' . $e->getMessage());
            }
        }
    }

    public function getAllProjects() {
        $query = "SELECT * FROM portfolio_projects ORDER BY created_at DESC";
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getRecentProjects($limit = 5) {
        $query = "SELECT * FROM portfolio_projects ORDER BY created_at DESC LIMIT :limit";
        $stmt = $this->db->prepare($query);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getProjectById($id) {
        $query = "SELECT * FROM portfolio_projects WHERE id = :id";
        $stmt = $this->db->prepare($query);
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();
        
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function createProject($data) {
        requireAdminSession(true);
        $query = "INSERT INTO portfolio_projects (
                    title, description, image, project_url, github_url, technologies, category, completion_date, featured, created_by
                ) VALUES (
                    :title, :description, :image, :project_url, :github_url, :technologies, :category, :completion_date, :featured, :created_by
                )";
        
        $stmt = $this->db->prepare($query);
        
        $stmt->bindValue(':title', $data['title'], PDO::PARAM_STR);
        $stmt->bindValue(':description', $data['description'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':image', $data['image'] ?? null, PDO::PARAM_STR);
        $stmt->bindValue(':project_url', $data['project_url'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':github_url', $data['github_url'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':technologies', $data['technologies'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':category', $data['category'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':completion_date', $data['completion_date'] ?? date('Y-m-d'), PDO::PARAM_STR);
        $stmt->bindValue(':featured', $data['featured'] ?? 0, PDO::PARAM_INT);
        $stmt->bindValue(':created_by', $_SESSION['user_id'] ?? 1, PDO::PARAM_INT);
        
        return $stmt->execute();
    }

    public function updateProject($id, $data) {
        requireAdminSession(true);
        $query = "UPDATE portfolio_projects SET 
                  title = :title, 
                  description = :description, 
                  project_url = :project_url, 
                  github_url = :github_url, 
                  technologies = :technologies, 
                  category = :category,
                  completion_date = :completion_date, 
                  featured = :featured";
        
        if (isset($data['image']) && $data['image']) {
            $query .= ", image = :image";
        }
        
        $query .= " WHERE id = :id";
        
        $stmt = $this->db->prepare($query);
        
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->bindValue(':title', $data['title'], PDO::PARAM_STR);
        $stmt->bindValue(':description', $data['description'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':project_url', $data['project_url'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':github_url', $data['github_url'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':technologies', $data['technologies'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':category', $data['category'] ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':completion_date', $data['completion_date'] ?? date('Y-m-d'), PDO::PARAM_STR);
        $stmt->bindValue(':featured', $data['featured'] ?? 0, PDO::PARAM_INT);
        
        if (isset($data['image']) && $data['image']) {
            $stmt->bindValue(':image', $data['image'], PDO::PARAM_STR);
        }
        
        return $stmt->execute();
    }

    public function deleteProject($id) {
        requireAdminSession(true);
        $project = $this->getProjectById($id);
        
        $query = "DELETE FROM portfolio_projects WHERE id = :id";
        $stmt = $this->db->prepare($query);
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $result = $stmt->execute();
        
        if ($result && $project && !empty($project['image'])) {
            $imagePath = __DIR__ . '/../' . $project['image'];
            if (file_exists($imagePath)) {
                unlink($imagePath);
            }
        }
        
        return $result;
    }

    public function getFeaturedProjects($limit = 3) {
        $query = "SELECT * FROM portfolio_projects WHERE featured = 1 ORDER BY completion_date DESC LIMIT :limit";
        $stmt = $this->db->prepare($query);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getTotalProjects() {
        $query = "SELECT COUNT(*) FROM portfolio_projects";
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        
        return $stmt->fetchColumn();
    }

    public function getDistinctCategories() {
        try {
            $query = "SELECT DISTINCT category FROM portfolio_projects WHERE category IS NOT NULL AND category != '' ORDER BY category ASC";
            $stmt = $this->db->prepare($query);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_COLUMN);
        } catch (\PDOException $e) {
            return [];
        }
    }

    public function getDistinctYears() {
        $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            $query = "SELECT DISTINCT CAST(strftime('%Y', completion_date) AS INTEGER) AS year FROM portfolio_projects WHERE completion_date IS NOT NULL AND completion_date != '' ORDER BY year DESC";
        } else {
            $query = "SELECT DISTINCT YEAR(completion_date) AS year FROM portfolio_projects WHERE completion_date IS NOT NULL AND completion_date != '' ORDER BY year DESC";
        }
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }
    
    public function getPaginatedProjects($offset = 0, $limit = 10) {
        $query = "SELECT * FROM portfolio_projects ORDER BY id DESC LIMIT :limit OFFSET :offset";
        $stmt = $this->db->prepare($query);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}