<?php
/**
 * RSS 2.0 feed for the "Random Memories for Random People" log — served at
 * /rmrp.xml via the .htaccess rewrite rule below. Dynamic (always fresh from
 * the DB), so no file writes or regeneration hooks are needed.
 */
$projectRoot = dirname(__DIR__);

require_once $projectRoot . '/config/setPath.php';
require_once $projectRoot . '/models/Database.php';
require_once $projectRoot . '/models/RichText.php';
require_once $projectRoot . '/includes/feed_helpers.php';

header('Content-Type: application/rss+xml; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$base = rtrim(FULL_BASE_PATH, '/');
$base = $base === '' ? 'https://yunusemrevurgun.com' : $base;

$items = [];
try {
    $db = Database::getInstance()->getConnection();
    $stmt = $db->prepare(
        'SELECT id, title, description, memory_date, category, importance, created_at, updated_at
         FROM rmrp_memories
         ORDER BY memory_date DESC, created_at DESC
         LIMIT 25'
    );
    $stmt->execute();
    $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
} catch (Throwable $e) {
    feedUnavailable('rmrp.xml generation error', $e->getMessage());
}

// Real build time = newest entry change; stamping "now" would claim a
// refresh that never happened and defeat reader/CDN conditional GETs.
$feedUpdated = 0;
foreach ($items as $item) {
    $feedUpdated = max($feedUpdated, (int)strtotime((string)($item['updated_at'] ?? $item['created_at'] ?? $item['memory_date'] ?? '')));
}
if ($feedUpdated <= 0) $feedUpdated = time();

ob_start();
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">' . "\n";
echo '  <channel>' . "\n";
echo '    <title>Random Memories for Random People — Yunus Emre Vurgun</title>' . "\n";
echo '    <link>' . feedXml($base . '/rmrp') . '</link>' . "\n";
echo '    <description>Fragments, fleeting thoughts, and small moments worth keeping anyway — by Yunus Emre Vurgun.</description>' . "\n";
echo '    <language>en-us</language>' . "\n";
echo '    <copyright>© Yunus Emre Vurgun</copyright>' . "\n";
echo '    <lastBuildDate>' . date('r', $feedUpdated) . '</lastBuildDate>' . "\n";
echo '    <generator>yunusemrevurgun.com</generator>' . "\n";
echo '    <ttl>60</ttl>' . "\n";
echo '    <image><url>' . feedXml($base . '/assets/images/pwa-icon-192.png') . '</url><title>Random Memories for Random People — Yunus Emre Vurgun</title><link>' . feedXml($base . '/rmrp') . '</link></image>' . "\n";
echo '    <atom:link href="' . feedXml($base . '/rmrp.xml') . '" rel="self" type="application/rss+xml"/>' . "\n";

foreach ($items as $item) {
    $url = $base . '/rmrp/' . (int) $item['id'];
    echo '    <item>' . "\n";
    echo '      <title>' . feedXml($item['title'] ?? '') . '</title>' . "\n";
    echo '      <link>' . feedXml($url) . '</link>' . "\n";
    echo '      <guid isPermaLink="true">' . feedXml($url) . '</guid>' . "\n";
    echo '      <pubDate>' . date('r', strtotime($item['memory_date'] ?? $item['created_at'] ?? 'now')) . '</pubDate>' . "\n";
    echo '      <dc:creator>Yunus Emre Vurgun</dc:creator>' . "\n";
    if (!empty($item['category'])) {
        echo '      <category>' . feedXml($item['category']) . '</category>' . "\n";
    }
    echo '      <description>' . feedXml(RichText::markdown($item['description'] ?? '')) . '</description>' . "\n";
    echo '    </item>' . "\n";
}

echo '  </channel>' . "\n";
echo '</rss>' . "\n";

$body = (string)ob_get_clean();
$etag = '"' . hash('sha256', $body) . '"';
header('Cache-Control: public, max-age=300, must-revalidate');
header('ETag: ' . $etag);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $feedUpdated) . ' GMT');
if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}
echo $body;
