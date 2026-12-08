<?php
/** Isolated regressions: php dev/qa/regression.php. Never uses production DB. */
putenv('MODE=development');
putenv('DB_CONNECTION=sqlite');
putenv('DB_NAME=:memory:');
$_SERVER['PHP_SELF'] = '/index.php';
$_SERVER['HTTP_HOST'] = 'localhost';
require_once __DIR__ . '/../../models/HtmlSanitizer.php';
require_once __DIR__ . '/../../models/Sitemap.php';
$checks = 0;
function check(bool $ok, string $name): void {
    global $checks;
    if (!$ok) throw new RuntimeException('FAIL: ' . $name);
    $checks++;
}
$html = HtmlSanitizer::clean('<h2>Öğrenme</h2><p>Read <a href="https://example.com" target="_blank" onclick="bad()">more</a>.</p><script>bad()</script><svg onload="bad()"><a href="javascript:bad()">bad</a></svg><iframe srcdoc="bad"></iframe>');
check(str_contains($html, 'Öğrenme'), 'Unicode content survives');
check(!preg_match('/script|svg|iframe|onclick|srcdoc/', $html), 'Executable tags and attributes removed');
check(str_contains($html, 'rel="noopener noreferrer"'), 'External window protection');
foreach (['javascript:alert(1)', "java\nscript:alert(1)", 'data:text/html,bad', '//evil.example', 'https:\\evil.example'] as $url) {
    $safe = HtmlSanitizer::clean('<a href="' . htmlspecialchars($url, ENT_QUOTES) . '">x</a>');
    check(!str_contains($safe, 'href='), 'Unsafe link stripped');
}
$html = HtmlSanitizer::clean('<table><tr><th>Title</th><td><code>value</code></td></tr></table><img src="/uploads/a.jpg" width="100" height="200" alt="Photo">');
check(str_contains($html, '<table>') && str_contains($html, '<code>'), 'Article formatting preserved');
check(str_contains($html, 'loading="lazy"') && str_contains($html, 'alt="Photo"'), 'Images keep descriptions and lazy loading');
$db = Database::getInstance()->getConnection();
$db->exec('CREATE TABLE blog_posts (slug TEXT, status TEXT, created_at TEXT, updated_at TEXT)');
$db->exec("INSERT INTO blog_posts VALUES ('public-post', 'published', '2026-01-01', '2026-02-01'), ('private-draft', 'draft', '2026-01-01', NULL)");
$sitemap = new Sitemap();
$xml = $sitemap->renderXML();
$doc = new DOMDocument();
check($doc->loadXML($xml), 'Sitemap is valid XML');
check(str_contains($xml, '/blog/public-post'), 'Published post included');
check(!str_contains($xml, 'private-draft'), 'Draft excluded');
check(!str_contains($xml, '<priority>') && !str_contains($xml, '<changefreq>'), 'Unsupported sitemap hints removed');
check(str_contains($xml, '2026-02-01'), 'Real article modification date');
$before = hash_file('sha256', __DIR__ . '/../../sitemap.xml');
check($sitemap->generateSitemapXML(), 'Local snapshot hook works');
check(hash_file('sha256', __DIR__ . '/../../sitemap.xml') === $before, 'Local generation leaves production snapshot untouched');
require_once __DIR__ . '/../../models/Travel.php';
$travel = new Travel();
$db->exec("INSERT INTO travel_locations (id, country, city, lat, lng) VALUES (1, 'Test country', 'Test city', 1, 2)");
$db->exec("INSERT INTO travel_location_images (location_id, filename) VALUES (1, 'a.jpg'), (1, 'b.jpg')");
check((int)$travel->getAllLocations()[0]['image_count'] === 2, 'Travel counts grouped in one query');
check(count($travel->getImagesGroupedByLocation()[1]) === 2, 'Travel images grouped');
$_SERVER['REQUEST_URI'] = '/admin/blog/edit?id=1';
$page = 'blog-edit';
require __DIR__ . '/../../views/admin/includes/admin-scripts.php';
check(getCurrentAdminPageContext() === 'blog-edit', 'Editor context is not duplicated');
check(in_array('admin-editor.js', getRequiredAdminModules(), true), 'Blog editor module loads');
require_once __DIR__ . '/../../models/Slop.php';
$slopModel = new Slop();
$db->exec("INSERT INTO slop_pages (title, slug, description, filename) VALUES ('Cube Test', 'cube-test', 'A cube.', 'cube.html')");
check($slopModel->createSlug('Spinning Cube!') === 'spinning-cube', 'Slop slug generated from title');
check($slopModel->createSlug('Cube Test') === 'cube-test-1', 'Slop slug conflict gets a number');
$slopXml = (new Sitemap())->renderXML();
check(str_contains($slopXml, '/slop/cube-test'), 'Slop page in sitemap');
check(str_contains($slopXml, '/slop</loc>'), 'Slop section in sitemap');
$injected = Slop::injectSeoAndHomeButton('<!DOCTYPE html><html><head></head><body><p>x</p></body></html>', ['title' => 'Cube Test', 'description' => 'A cube.'], 'http://localhost/slop/cube-test');
check(str_contains($injected, 'rel="canonical"') && str_contains($injected, 'yev-slop-home'), 'Slop SEO and home button injected');
check(str_contains($injected, '"@type":"CreativeWork"'), 'Slop structured data injected');
require_once __DIR__ . '/../../models/Papers.php';
$papersModel = new Papers();
$db->exec("INSERT INTO papers (title, slug, identifier, abstract, filename, created_at) VALUES ('Fourier Test', 'fourier-test', 'YEV:2612.01', 'A transform.', 'a.pdf', '2026-12-03 10:00:00'), ('Noether Test', 'noether-test', 'YEV:2612.02', 'A symmetry.', 'b.pdf', '2026-12-09 10:00:00')");
check($papersModel->createSlug('Spinning Tops: A Study!') === 'spinning-tops-a-study', 'Paper slug generated from title');
check($papersModel->createSlug('Fourier Test') === 'fourier-test-1', 'Paper slug conflict gets a number');
$papersXml = (new Sitemap())->renderXML();
check(str_contains($papersXml, '/papers/fourier-test'), 'Paper page in sitemap');
check(str_contains($papersXml, '/papers</loc>'), 'Papers section in sitemap');
$longAbstract = ['title' => 'T', 'abstract' => str_repeat('A long sentence about symmetry and conservation. ', 12)];
$description = Papers::metaDescription($longAbstract);
check(mb_strlen($description) <= 160 && str_ends_with($description, '…'), 'Paper description cut to search-result length');
$listed = array_column($papersModel->getAllPapers(), 'identifier', 'slug');
check(($listed['fourier-test'] ?? '') === 'YEV:2612.01' && ($listed['noether-test'] ?? '') === 'YEV:2612.02', 'Listed papers carry their identifier');
$month = gmdate('ym');
$db->exec("INSERT INTO papers (title, slug, identifier, filename) VALUES ('Gap Test', 'gap-test', 'YEV:$month.07', 'c.pdf')");
check($papersModel->nextIdentifier() === "YEV:$month.08", 'Next identifier follows the highest stored number of the month');
$db->exec("DELETE FROM papers WHERE slug = 'gap-test'");
check(Papers::cleanText("  Line one \n\t line   two  ", 100) === 'Line one line two', 'Paper text whitespace collapsed');
// Sitemap index + children (SEO overhaul): the index names typed children,
// posts land in the posts child, pages carry the image extension, and no
// child resurrects the ignored priority/changefreq hints.
$index = (new Sitemap())->renderIndex();
check($doc->loadXML($index), 'Sitemap index is valid XML');
check(str_contains($index, '<sitemapindex'), 'Sitemap index root element');
foreach (['sitemap-pages.xml', 'sitemap-posts.xml'] as $childName) {
    check(str_contains($index, $childName), 'Index names ' . $childName);
}
$postsXml = (new Sitemap())->renderGroup('posts');
check(str_contains($postsXml, '/blog/public-post'), 'Posts child holds blog posts');
check(!str_contains($postsXml, 'private-draft'), 'Posts child excludes drafts');
$pagesXml = (new Sitemap())->renderGroup('pages');
check(str_contains($pagesXml, 'xmlns:image'), 'Pages child declares image extension');
check(str_contains($pagesXml, '<image:loc>'), 'Pages child lists page images');
check(!str_contains($pagesXml, '<priority>') && !str_contains($pagesXml, '<changefreq>'), 'Children keep unsupported hints removed');
check(in_array('http://localhost/blog/public-post', (new Sitemap())->allUrls(), true) || str_contains(implode(' ', (new Sitemap())->allUrls()), '/blog/public-post'), 'allUrls enumerates entries');

// IndexNow key discovery reads the root key file (<key>.txt whose body is
// the key); submission itself is production-only and stays untested here.
require_once __DIR__ . '/../../models/IndexNow.php';
$keyFile = IndexNow::keyFile();
check($keyFile !== null && preg_match('/^[a-f0-9]{32}$/', $keyFile['key']) === 1, 'IndexNow key file discovered');
check(IndexNow::submit(['http://localhost/']) === 0, 'IndexNow is a no-op in development');

echo "PASS: $checks regression checks\n";
