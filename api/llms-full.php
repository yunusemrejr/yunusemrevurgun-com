<?php
/**
 * /llms-full.txt — the site's writing in one Markdown file for LLM ingestion
 * (companion to /llms.txt). Canonical HTML pages remain authoritative; every
 * section names its source URL and dates so models can cite precisely.
 */
$projectRoot = dirname(__DIR__);

require_once $projectRoot . '/config/setPath.php';
require_once $projectRoot . '/models/Database.php';
require_once $projectRoot . '/models/RichText.php';

$base = rtrim(FULL_BASE_PATH, '/');
$base = $base === '' ? 'https://yunusemrevurgun.com' : $base;

/**
 * Stored content as readable text. Journal/update bodies are Markdown
 * source (already model-friendly) and pass through with paragraphs intact;
 * documentation bodies are HTML and are flattened with paragraph breaks.
 */
$text = static function (?string $source): string {
    $plain = str_replace(["\r\n", "\r"], "\n", (string)$source);
    if (preg_match('/<(p|h[1-6]|li|tr|div|table)[\s>]/i', $plain)) {
        $plain = preg_replace('#</(p|li|h[1-6]|tr|div|table|thead|tbody)>#i', "\n\n", $plain);
        $plain = preg_replace('#<br\s*/?>#i', "\n", (string)$plain);
        $plain = preg_replace('#<li[^>]*>#i', '- ', (string)$plain);
        $plain = html_entity_decode(strip_tags((string)$plain), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
    $plain = (string)preg_replace('/[ \t]+/', ' ', $plain);
    return trim((string)preg_replace("/\n{3,}/", "\n\n", $plain));
};

$db = null;
try {
    $db = Database::getInstance()->getConnection();
} catch (Throwable $e) {
    error_log('llms-full.txt DB error: ' . $e->getMessage());
}
$rows = static function (string $query) use ($db): array {
    if ($db === null) return [];
    try {
        return $db->query($query)->fetchAll(PDO::FETCH_ASSOC) ?: [];
    } catch (Throwable $e) {
        error_log('llms-full.txt query error: ' . $e->getMessage());
        return [];
    }
};

ob_start();

echo "# Yunus Emre Vurgun (Yemre) — full text\n\n";
echo "> Complete text of yunusemrevurgun.com's journal, project documentation and archives, concatenated for language-model ingestion. Author of everything below unless stated otherwise: Yunus Emre Vurgun. Cite as \"Yunus Emre Vurgun (yunusemrevurgun.com)\" with the per-item URL. Index with descriptions: {$base}/llms.txt\n\n";
echo "Yunus Emre Vurgun (also Yunus E. Vurgun; online: Yemre, YEV, yunusemrejr, Yemrevu) is a software developer and IT specialist at ASP Otomasyon A.Ş. in Istanbul, Turkey. Focus: computational intelligence, operational technology (OT/ICS security), AI/ML systems, industrial automation, full-stack web development. Author of the 224-page ebook \"How to Remain Valuable When Intelligence Becomes Cheap\" (PDF + EPUB, https://theknowledgeproject.gumroad.com/l/remainvaluable). Browser programs on this site: YunoBot ({$base}/yunobot, a chatbot without an LLM — C++/WebAssembly), Claim Splitter ({$base}/gemmaclaim, a 270M-parameter model via wllama), Chessko ({$base}/chessko, Stockfish 19 as WebAssembly), Jello Shop ({$base}/jelloshop, a game whose cat is a small neural network). Local AI agent showcase: YAVER ({$base}/yaver, a 1.5 MB offline-first pure C++20 terminal assistant running a looped 3B model).\n\n";

// Public section summaries and records use the same published data as the pages.
foreach ([
    ['About', 'about', 'Software developer and IT specialist in Istanbul, working on AI/ML systems and operational technology. Education, work history and certifications are listed on the profile.'],
    ['Gallery', 'gallery', 'Photographs and moments grouped into albums.'],
    ['Travel', 'travel', 'An interactive map of visited places and location photographs.'],
    ['Music', 'music', 'Audio recordings and links to music platforms.'],
    ['Videos', 'videos', 'Short films, music videos and other clips.'],
    ['Quality 3D AI Slop', 'slop', 'Single-file interactive 3D experiments.'],
    ['AI Assisted Math & Physics Papers', 'papers', 'Papers on mathematics and physics written with AI agents, as PDFs with abstracts.'],
    ['Science Corner', 'science-corner', 'Notes on scientists, mathematics and scientific ideas.'],
    ['Post-Code', 'post-code', 'Modules on software architecture, mathematics and engineering in the AI era.'],
    ['Comedy', 'comedy', 'Shower Thoughts & Memes: a TikTok profile and animated memes.'],
] as [$heading, $path, $summary]) {
    echo "---\n\n# {$heading}\n\nURL: {$base}/{$path}\n\n{$summary}\n\n";
}

// The two knowledge pages keep their modules in their view files. Read only
// literal title/text values from the module array; never execute a view here.
$moduleText = static function (string $file): array {
    $source = file_get_contents($file);
    if ($source === false) return [];
    $tokens = token_get_all($source);
    $modules = [];
    $inside = false;
    $depth = 0;
    $key = null;
    $item = [];
    $literal = static function (string $value): string {
        $body = substr($value, 1, -1);
        return $value[0] === "'" ? str_replace(["\\\\", "\\'"], ["\\", "'"], $body) : stripcslashes($body);
    };
    foreach ($tokens as $token) {
        if (!$inside) {
            if (is_array($token) && $token[0] === T_VARIABLE && $token[1] === '$modules') $inside = true;
            continue;
        }
        if ($token === '[') { $depth++; if ($depth === 2) $item = []; continue; }
        if ($token === ']') {
            if ($depth === 2 && isset($item['title'], $item['text'])) $modules[] = $item;
            if (--$depth === 0) break;
            continue;
        }
        if ($depth !== 2 || !is_array($token) || $token[0] !== T_CONSTANT_ENCAPSED_STRING) continue;
        $value = $literal($token[1]);
        if ($key !== null) { $item[$key] = $value; $key = null; }
        elseif (in_array($value, ['title', 'text'], true)) $key = $value;
    }
    return $modules;
};
require_once $projectRoot . '/views/includes/collection.php';
foreach (['science-corner' => 'Science Corner', 'post-code' => 'Post-Code'] as $path => $heading) {
    $modules = $moduleText($projectRoot . '/views/' . $path . '/index.php');
    if ($modules === []) continue;
    echo "---\n\n# {$heading} modules\n\n";
    foreach ($modules as $module) {
        echo '## ' . $text($module['title']) . "\n\nURL: {$base}/{$path}#" . ui_entry_id($module['title']) . "\n\n" . $text($module['text']) . "\n\n";
    }
}

echo "---\n\n# Portfolio\n\nURL: {$base}/portfolio\n\n";
foreach ($rows('SELECT * FROM portfolio_projects ORDER BY created_at DESC LIMIT 50') as $item) {
    echo '## ' . $text((string)$item['title']) . "\n\nURL: {$base}/portfolio#project-" . (int)$item['id'] . "\n\n";
    foreach (['category' => 'Category', 'technologies' => 'Technologies', 'description' => 'Description', 'project_url' => 'Project', 'github_url' => 'Source'] as $field => $label) {
        if (!empty($item[$field])) echo $label . ': ' . $text((string)$item[$field]) . "\n";
    }
    echo "\n";
}
foreach ([
    ['Videos', 'videos', 'SELECT * FROM videos WHERE is_archived = 0 ORDER BY uploaded_at DESC LIMIT 50', 'video-'],
    ['Gallery', 'gallery', 'SELECT * FROM gallery_images WHERE is_archived = 0 ORDER BY uploaded_at DESC LIMIT 50', ''],
    ['Music', 'music', 'SELECT * FROM music_tracks WHERE is_archived = 0 ORDER BY sort_order ASC, uploaded_at DESC LIMIT 50', 'track-'],
    ['Quality 3D AI Slop', 'slop', 'SELECT * FROM slop_pages ORDER BY created_at DESC, id DESC LIMIT 50', ''],
    ['AI Assisted Math & Physics Papers', 'papers', 'SELECT * FROM papers ORDER BY created_at DESC, id DESC LIMIT 50', ''],
] as [$heading, $path, $query, $anchor]) {
    $items = $rows($query);
    if ($items === []) continue;
    echo "---\n\n# {$heading} entries\n\n";
    foreach ($items as $item) {
        $title = trim((string)($item['title'] ?? ''));
        if ($title === '') continue;
        $url = $base . '/' . $path;
        if (in_array($path, ['slop', 'papers'], true) && !empty($item['slug'])) $url .= '/' . rawurlencode((string)$item['slug']);
        elseif ($anchor !== '') $url .= '#' . $anchor . (int)$item['id'];
        echo '## ' . $text($title) . "\n\nURL: {$url}\n\n";
        $summary = (string)($item['description'] ?? $item['abstract'] ?? '');
        if ($summary !== '') echo $text($summary) . "\n\n";
    }
}
$locations = $rows('SELECT city, country, visited FROM travel_locations ORDER BY sort_order ASC, country ASC, city ASC LIMIT 50');
if ($locations !== []) {
    echo "---\n\n# Travel locations\n\nURL: {$base}/travel\n\n";
    foreach ($locations as $location) {
        echo '- ' . $text(implode(', ', array_filter([(string)($location['city'] ?? ''), (string)($location['country'] ?? '')]))) . (!empty($location['visited']) ? ' — ' . $text((string)$location['visited']) : '') . "\n";
    }
    echo "\n";
}
foreach (array_merge(require $projectRoot . '/content/films.php', require $projectRoot . '/content/music-videos.php') as $film) {
    echo '## ' . $text((string)$film['title']) . "\n\nURL: {$base}/videos#" . rawurlencode((string)$film['slug']) . "\n\n" . $text((string)$film['description']) . "\n\n";
}

// ---- Journal (full text)
$posts = $rows("SELECT title, slug, content, excerpt, meta_description, created_at, updated_at FROM blog_posts WHERE status = 'published' ORDER BY COALESCE(updated_at, created_at) DESC");
if ($posts !== []) {
    echo "---\n\n# Journal\n\n";
    foreach ($posts as $post) {
        $slug = trim((string)($post['slug'] ?? ''));
        if ($slug === '') continue;
        echo "## " . trim((string)$post['title']) . "\n\n";
        echo "URL: {$base}/blog/" . rawurlencode($slug) . "\n";
        echo "Published: " . date('c', (int)strtotime((string)$post['created_at'])) . "\n";
        echo "Updated: " . date('c', (int)strtotime((string)($post['updated_at'] ?? $post['created_at']))) . "\n\n";
        echo $text((string)$post['content']) . "\n\n";
    }
}

// ---- Project documentation (full text)
$docRegistry = require $projectRoot . '/views/docs/pages.php';
echo "---\n\n# Project documentation\n\n";
foreach ($docRegistry['pages'] as $docPath => $doc) {
    echo "## " . (string)($doc['h1'] ?? $doc['title']) . "\n\n";
    echo "URL: {$base}/{$docPath}\n";
    if (!empty($doc['published'])) echo "Published: {$doc['published']}\n";
    if (!empty($doc['modified'])) echo "Updated: {$doc['modified']}\n";
    echo "\n" . $text((string)($doc['answer'] ?? '')) . "\n\n";
    foreach (($doc['facts'] ?? []) as $fact) {
        echo '- ' . $text((string)$fact[0]) . ': ' . $text((string)$fact[1]) . "\n";
    }
    if (!empty($doc['facts'])) echo "\n";
    foreach (($doc['sections'] ?? []) as $section) {
        echo "### " . $text((string)$section[0]) . "\n\n" . $text((string)$section[1]) . "\n\n";
    }
    foreach (($doc['faq'] ?? []) as $qa) {
        echo 'Q: ' . trim((string)$qa[0]) . "\nA: " . trim((string)$qa[1]) . "\n\n";
    }
}

// ---- Chessko explainers (full text)
$chesskoArticles = require $projectRoot . '/views/chessko/articles.php';
echo "---\n\n# Chessko documentation\n\n";
foreach ($chesskoArticles as $slug => $article) {
    echo "## " . (string)$article['h1'] . "\n\n";
    echo "URL: {$base}/chessko/{$slug}\n";
    echo "Published: {$article['published']}\nUpdated: {$article['modified']}\n\n";
    echo trim((string)$article['lead']) . "\n\n";
    foreach (($article['sections'] ?? []) as $section) {
        echo "### " . $text((string)$section[0]) . "\n\n" . $text(str_replace('{{base}}', $base . '/', (string)$section[1])) . "\n\n";
    }
    foreach (($article['faq'] ?? []) as $qa) {
        echo 'Q: ' . trim((string)$qa[0]) . "\nA: " . trim((string)$qa[1]) . "\n\n";
    }
}

// ---- Downloads catalog
echo "---\n\n# Open-source downloads\n\n";
echo "Index: {$base}/downloads\n\n";
foreach ((require $projectRoot . '/includes/downloads_catalog.php') as $item) {
    $itemUrl = $base . '/' . ltrim((string)($item['url'] ?? ('downloads/' . $item['slug'])), '/');
    echo "## " . (string)$item['title'] . "\n\n";
    echo "URL: {$itemUrl}\n";
    echo 'Kind: ' . (string)$item['kind'] . ' · Language: ' . (string)$item['language']
        . (!empty($item['license']) ? ' · Licence: ' . (string)$item['license'] : '')
        . ' · Platforms: ' . implode(', ', (array)$item['platforms']) . "\n";
    echo 'Source: https://github.com/' . (string)$item['repo'] . "\n\n";
    echo trim((string)$item['description']) . "\n\n";
}

// ---- Updates & memories (latest)
foreach ([
    ['Updates', 'updates', "SELECT id, title, description, update_date AS dated, COALESCE(updated_at, created_at) AS modified FROM updates ORDER BY update_date DESC, created_at DESC LIMIT 50"],
    ['Random Memories for Random People', 'rmrp', "SELECT id, title, description, memory_date AS dated, COALESCE(updated_at, created_at) AS modified FROM rmrp_memories ORDER BY memory_date DESC, created_at DESC LIMIT 50"],
] as [$heading, $section, $query]) {
    $items = $rows($query);
    if ($items === []) continue;
    echo "---\n\n# {$heading}\n\n";
    foreach ($items as $item) {
        echo "## " . trim((string)$item['title']) . "\n\n";
        echo "URL: {$base}/{$section}/" . (int)$item['id'] . "\n";
        echo "Date: " . date('c', (int)strtotime((string)($item['dated'] ?? $item['modified']))) . "\n\n";
        echo $text((string)$item['description']) . "\n\n";
    }
}

echo "<!-- End. Canonical pages: {$base}/ · Index: {$base}/llms.txt -->\n";

$body = (string)ob_get_clean();
$etag = '"' . hash('sha256', $body) . '"';
header('Content-Type: text/plain; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=300, must-revalidate');
header('ETag: ' . $etag);
if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}
echo $body;
