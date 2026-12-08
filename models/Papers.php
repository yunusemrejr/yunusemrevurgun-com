<?php
/**
 * AI Assisted Math & Physics Papers.
 *
 * PDFs uploaded by the admin and listed at /papers, each with its own page at
 * /papers/<slug>. The admin panel reads the PDF in the browser (pdf.js) and
 * sends the title, the abstract or opening paragraph, the page count and a
 * picture of page 1 along with the file; those become the page's title,
 * description, structured data and social image. When the browser could not
 * read the PDF, the server falls back to the document's own metadata title or
 * the file name.
 */
require_once __DIR__ . '/../config/setPath.php';
require_once __DIR__ . '/Database.php';

class Papers {
    private $db;

    /** Directory (relative to project root) holding the PDFs and their page-1 covers. */
    const UPLOAD_DIR = 'uploads/papers';

    /** Cloudflare refuses request bodies over 100 MB on its free plan; stay well under. */
    const MAX_FILE_SIZE = 80 * 1024 * 1024;
    const MAX_COVER_SIZE = 3 * 1024 * 1024;

    const SECTION_PATH = 'papers';
    const SECTION_TITLE = 'AI Assisted Math & Physics Papers';

    const MAX_TITLE = 255;
    const MAX_ABSTRACT = 5000;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
        $this->createTableIfNotExists();
    }

    private function createTableIfNotExists() {
        $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);

        if ($driver === 'sqlite') {
            $query = "CREATE TABLE IF NOT EXISTS papers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL DEFAULT 'Untitled',
                slug TEXT NOT NULL UNIQUE,
                identifier TEXT UNIQUE,
                abstract TEXT,
                page_count INT DEFAULT 0,
                filename TEXT NOT NULL,
                cover TEXT DEFAULT NULL,
                original_filename TEXT,
                file_size INT DEFAULT 0,
                created_by INT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT NULL,
                FOREIGN KEY (created_by) REFERENCES users(id)
            )";
        } else {
            $query = "CREATE TABLE IF NOT EXISTS papers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL DEFAULT 'Untitled',
                slug VARCHAR(255) NOT NULL,
                identifier VARCHAR(20) DEFAULT NULL,
                abstract TEXT,
                page_count INT DEFAULT 0,
                filename VARCHAR(255) NOT NULL,
                cover VARCHAR(255) DEFAULT NULL,
                original_filename VARCHAR(255),
                file_size INT DEFAULT 0,
                created_by INT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (created_by) REFERENCES users(id),
                UNIQUE KEY uq_papers_slug (slug),
                UNIQUE KEY uq_papers_identifier (identifier)
            ) DEFAULT CHARSET=utf8mb4";
        }
        $this->db->exec($query);
    }

    /** Newest first. */
    public function getAllPapers(): array {
        $rows = $this->db->query("SELECT * FROM papers ORDER BY created_at DESC, id DESC")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$row) {
            $row['identifier'] = (string)($row['identifier'] ?? '');
        }
        unset($row);
        return $rows;
    }

    public function getPaperById($id) {
        $stmt = $this->db->prepare("SELECT * FROM papers WHERE id = :id");
        $stmt->bindValue(':id', (int)$id, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    /** One paper with its identifier plus its older and newer neighbours (for the page's prev/next links). */
    public function getPaperBySlug($slug) {
        $all = $this->getAllPapers();
        foreach ($all as $index => $row) {
            if ($row['slug'] === $slug) {
                $row['newer'] = $all[$index - 1] ?? null;
                $row['older'] = $all[$index + 1] ?? null;
                return $row;
            }
        }
        return false;
    }

    public function getTotalPapers(): int {
        return (int)$this->db->query("SELECT COUNT(*) FROM papers")->fetchColumn();
    }

    public function addPaper(array $data) {
        requireAdminSession(false);
        $title = self::cleanText($data['title'] ?? '', self::MAX_TITLE);
        if ($title === '') {
            throw new Exception('Title is required.');
        }
        $abstract = self::cleanText($data['abstract'] ?? '', self::MAX_ABSTRACT, true);
        $cover = $data['cover'] ?? null;
        for ($attempt = 1; ; $attempt++) {
            try {
                $stmt = $this->db->prepare("INSERT INTO papers (title, slug, identifier, abstract, page_count, filename, cover, original_filename, file_size, created_by)
                    VALUES (:title, :slug, :identifier, :abstract, :page_count, :filename, :cover, :original_filename, :file_size, :created_by)");
                $stmt->bindValue(':title', $title, PDO::PARAM_STR);
                $stmt->bindValue(':slug', $this->createSlug($title), PDO::PARAM_STR);
                $stmt->bindValue(':identifier', $this->nextIdentifier(), PDO::PARAM_STR);
                $stmt->bindValue(':abstract', $abstract, PDO::PARAM_STR);
                $stmt->bindValue(':page_count', max(0, min(100000, (int)($data['page_count'] ?? 0))), PDO::PARAM_INT);
                $stmt->bindValue(':filename', (string)$data['filename'], PDO::PARAM_STR);
                $stmt->bindValue(':cover', $cover, $cover === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
                $stmt->bindValue(':original_filename', mb_substr((string)($data['original_filename'] ?? ''), 0, 255), PDO::PARAM_STR);
                $stmt->bindValue(':file_size', (int)($data['file_size'] ?? 0), PDO::PARAM_INT);
                $stmt->bindValue(':created_by', $_SESSION['user_id'] ?? null, PDO::PARAM_INT);
                if (!$stmt->execute()) {
                    return false;
                }
                return (int)$this->db->lastInsertId();
            } catch (PDOException $e) {
                // Two uploads at once can pick the same free slug or number; the unique keys refuse one, so it picks again.
                // Only a duplicate key is worth another try (MySQL 1062, SQLite "UNIQUE constraint failed"), not a foreign-key error.
                $duplicate = (int)($e->errorInfo[1] ?? 0) === 1062 || str_contains($e->getMessage(), 'UNIQUE constraint failed');
                if ($attempt >= 3 || !$duplicate) throw $e;
            }
        }
    }

    /**
     * The next identifier in the style of a preprint server, YEV:<yymm>.<nn>: one past the
     * highest number stored this month. Stored with the paper, so deleting one never renumbers the others.
     */
    public function nextIdentifier(): string {
        $prefix = 'YEV:' . gmdate('ym') . '.';
        $stmt = $this->db->prepare("SELECT identifier FROM papers WHERE identifier LIKE :prefix");
        $stmt->execute([':prefix' => $prefix . '%']);
        $highest = 0;
        foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $existing) {
            $highest = max($highest, (int)substr((string)$existing, strlen($prefix)));
        }
        return sprintf('%s%02d', $prefix, $highest + 1);
    }

    /** Retitle or rewrite the abstract. The slug stays: it is the public, indexed URL. */
    public function updatePaper($id, array $data): bool {
        requireAdminSession(false);
        $fields = [];
        $params = [':id' => (int)$id];
        if (array_key_exists('title', $data)) {
            $title = self::cleanText($data['title'], self::MAX_TITLE);
            if ($title === '') {
                throw new Exception('Title is required.');
            }
            $fields[] = 'title = :title';
            $params[':title'] = $title;
        }
        if (array_key_exists('abstract', $data)) {
            $fields[] = 'abstract = :abstract';
            $params[':abstract'] = self::cleanText($data['abstract'], self::MAX_ABSTRACT, true);
        }
        if (!$fields) return false;
        // SQLite has no ON UPDATE; set it here for both drivers.
        $fields[] = 'updated_at = CURRENT_TIMESTAMP';
        $stmt = $this->db->prepare('UPDATE papers SET ' . implode(', ', $fields) . ' WHERE id = :id');
        return $stmt->execute($params);
    }

    public function deletePaper($id): bool {
        requireAdminSession(false);
        $paper = $this->getPaperById($id);
        if (!$paper) return false;
        $stmt = $this->db->prepare("DELETE FROM papers WHERE id = :id");
        $stmt->bindValue(':id', (int)$id, PDO::PARAM_INT);
        $result = $stmt->execute();
        if ($result) {
            require_once __DIR__ . '/../includes/upload_files.php';
            $dir = dirname(__DIR__) . '/' . self::UPLOAD_DIR;
            removeUploadFile($dir, $paper['filename']);
            if (!empty($paper['cover'])) removeUploadFile($dir, $paper['cover']);
        }
        return $result;
    }

    public function slugExists(string $slug): bool {
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM papers WHERE slug = :slug");
        $stmt->execute([':slug' => $slug]);
        return ((int)$stmt->fetchColumn()) > 0;
    }

    /** Slug from a title, cut at a word near 80 characters; conflicts become title-1, title-2, ... */
    public function createSlug(string $text): string {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
        $slug = strtolower(is_string($ascii) ? $ascii : $text);
        $slug = trim(preg_replace('/[^a-z0-9]+/', '-', $slug), '-');
        if (strlen($slug) > 80) {
            $cut = substr($slug, 0, 80);
            $slug = rtrim(strrpos($cut, '-') > 40 ? substr($cut, 0, strrpos($cut, '-')) : $cut, '-');
        }
        if ($slug === '') $slug = 'paper-' . time();
        if (!$this->slugExists($slug)) return $slug;
        $i = 1;
        do {
            $candidate = $slug . '-' . $i++;
        } while ($this->slugExists($candidate));
        return $candidate;
    }

    /** Absolute filesystem path of a stored file; false when missing or outside the upload dir. */
    public static function storedFilePath(?string $filename) {
        if (!$filename || $filename !== basename($filename)) return false;
        $root = realpath(dirname(__DIR__) . '/' . self::UPLOAD_DIR);
        if ($root === false) return false;
        $path = $root . DIRECTORY_SEPARATOR . $filename;
        if (is_link($path) || !is_file($path)) return false;
        $real = realpath($path);
        return ($real !== false && dirname($real) === $root) ? $real : false;
    }

    public static function pageUrl(array $paper): string {
        return rtrim(FULL_BASE_PATH, '/') . '/' . self::SECTION_PATH . '/' . rawurlencode((string)$paper['slug']);
    }

    public static function fileUrl(array $paper): string {
        return rtrim(FULL_BASE_PATH, '/') . '/' . self::UPLOAD_DIR . '/' . rawurlencode((string)$paper['filename']);
    }

    public static function coverUrl(array $paper): ?string {
        if (empty($paper['cover']) || self::storedFilePath($paper['cover']) === false) return null;
        return rtrim(FULL_BASE_PATH, '/') . '/' . self::UPLOAD_DIR . '/' . rawurlencode((string)$paper['cover']);
    }

    /** [width, height] of the stored page-1 picture, so pages can reserve its space; null without one. */
    public static function coverSize(array $paper): ?array {
        $path = empty($paper['cover']) ? false : self::storedFilePath($paper['cover']);
        $size = $path ? @getimagesize($path) : false;
        return is_array($size) && $size[0] > 0 && $size[1] > 0 ? [(int)$size[0], (int)$size[1]] : null;
    }

    /** How many sheets to draw behind page 1, from the page count: 0, 1, 2 or 3. */
    public static function stackDepth(int $pages): int {
        if ($pages <= 1) return 0;
        if ($pages <= 5) return 1;
        return $pages <= 15 ? 2 : 3;
    }

    /** A file name a reader would want to keep: the slug, not the stored random prefix. */
    public static function downloadName(array $paper): string {
        return (string)$paper['slug'] . '.pdf';
    }

    /** Search-result length description: the abstract cut at a word near 155 characters. */
    public static function metaDescription(array $paper): string {
        $text = trim(preg_replace('/\s+/u', ' ', (string)($paper['abstract'] ?? '')));
        if ($text === '') {
            return mb_substr(trim((string)$paper['title']) . ' — a math and physics paper written with AI agents by Yunus Emre Vurgun.', 0, 160);
        }
        if (mb_strlen($text) <= 158) return $text;
        $cut = mb_substr($text, 0, 155);
        $space = mb_strrpos($cut, ' ');
        if ($space !== false && $space > 100) $cut = mb_substr($cut, 0, $space);
        return rtrim($cut, " ,;:.-—") . '…';
    }

    public static function sizeLabel(int $bytes): string {
        if ($bytes >= 1024 * 1024) return number_format($bytes / 1048576, 1) . ' MB';
        return max(1, (int)round($bytes / 1024)) . ' KB';
    }

    /** Collapse control characters and runs of spaces; keep paragraph breaks only where asked. */
    public static function cleanText($value, int $max, bool $keepParagraphs = false): string {
        $text = (string)$value;
        if (!mb_check_encoding($text, 'UTF-8')) $text = mb_convert_encoding($text, 'UTF-8', 'UTF-8');
        $text = strip_tags($text);
        if (class_exists('Normalizer')) $text = Normalizer::normalize($text, Normalizer::FORM_KC) ?: $text;
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $text = preg_replace('/[^\P{C}\n]/u', ' ', $text) ?? $text;
        if ($keepParagraphs) {
            $text = preg_replace('/[ \t]*\n[ \t]*\n\s*/u', "\n\n", $text);
            $text = preg_replace('/(?<!\n)\n(?!\n)/u', ' ', $text);
            $text = preg_replace('/[ \t]+/u', ' ', $text);
        } else {
            $text = preg_replace('/\s+/u', ' ', $text);
        }
        return mb_substr(trim($text), 0, $max);
    }

    /**
     * Server-side fallback when the browser sent no title: the PDF's own
     * metadata title (Info dictionary or XMP), else a readable file name.
     * Reads only the first and last 2 MB, where those dictionaries live.
     */
    public static function fallbackTitle(string $path, string $originalName): string {
        $size = filesize($path) ?: 0;
        $chunks = [file_get_contents($path, false, null, 0, 2 * 1048576) ?: ''];
        if ($size > 4 * 1048576) $chunks[] = file_get_contents($path, false, null, $size - 2 * 1048576) ?: '';
        foreach ($chunks as $chunk) {
            if (preg_match('#<dc:title>.*?<rdf:li[^>]*>(.*?)</rdf:li>#s', $chunk, $m)) {
                $title = self::cleanText(html_entity_decode($m[1], ENT_QUOTES | ENT_XML1, 'UTF-8'), self::MAX_TITLE);
                if (self::usableTitle($title)) return $title;
            }
            if (preg_match('#/Title\s*\(((?:\\\\.|[^\\\\)])*)\)#s', $chunk, $m)) {
                $raw = preg_replace_callback('#\\\\([nrtbf()\\\\]|[0-7]{1,3})#', function ($e) {
                    $map = ['n' => "\n", 'r' => "\r", 't' => "\t", 'b' => '', 'f' => '', '(' => '(', ')' => ')', '\\' => '\\'];
                    return $map[$e[1]] ?? chr(octdec($e[1]) & 0xFF);
                }, $m[1]);
                if (str_starts_with($raw, "\xFE\xFF")) $raw = mb_convert_encoding(substr($raw, 2), 'UTF-8', 'UTF-16BE');
                elseif (!mb_check_encoding($raw, 'UTF-8')) $raw = mb_convert_encoding($raw, 'UTF-8', 'ISO-8859-1');
                $title = self::cleanText($raw, self::MAX_TITLE);
                if (self::usableTitle($title)) return $title;
            }
        }
        $name = pathinfo($originalName, PATHINFO_FILENAME);
        $name = trim(preg_replace('/[\s_\-]+/', ' ', $name));
        return $name !== '' ? mb_substr(ucfirst($name), 0, self::MAX_TITLE) : 'Untitled paper';
    }

    /** Rejects the placeholder titles LaTeX, Word and converters leave behind. */
    public static function usableTitle(string $title): bool {
        if (mb_strlen($title) < 4) return false;
        return !preg_match('/^(untitled|document\d*|microsoft word\b.*|.*\.(tex|pdf|docx?|md)|main|output|paper)$/i', $title);
    }
}
