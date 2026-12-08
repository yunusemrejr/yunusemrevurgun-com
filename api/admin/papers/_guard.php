<?php
/**
 * Shared front matter for the papers admin endpoints: XHR-only, signed-in
 * admin, POST, valid CSRF token. Leaves $papersRespond for JSON replies.
 */
error_reporting(E_ALL);
ini_set('display_errors', getenv('MODE') === 'development' ? '1' : '0');

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)
    || !isset($_SERVER['HTTP_X_REQUESTED_WITH']) || $_SERVER['HTTP_X_REQUESTED_WITH'] !== 'XMLHttpRequest') {
    http_response_code(403);
    exit('Direct access not allowed');
}

require_once dirname(__DIR__, 3) . '/config/setPath.php';
require_once dirname(__DIR__, 3) . '/global.php';
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Papers.php';
require_once dirname(__DIR__, 3) . '/models/Sitemap.php';
require_once dirname(__DIR__, 3) . '/includes/csrf.php';

header('Content-Type: application/json');

$papersRespond = static function (int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body);
    exit;
};

if (!Auth::checkLogin()) {
    $papersRespond(401, ['success' => false, 'message' => 'Authentication required']);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    $papersRespond(405, ['success' => false, 'message' => 'Method not allowed']);
}
// PHP silently empties $_POST/$_FILES when the body exceeds post_max_size.
if (empty($_POST) && empty($_FILES)) {
    $papersRespond(413, ['success' => false, 'message' => 'The upload is larger than the server accepts (' . ini_get('post_max_size') . ').']);
}
if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
    $papersRespond(403, ['success' => false, 'message' => 'Invalid CSRF token']);
}

/** Rebuild the sitemap snapshot; a failure is logged, never shown as a failed save. */
function papersRefreshSitemap(string $after): void {
    try {
        (new Sitemap())->generateSitemapXML();
    } catch (Exception $error) {
        error_log("Sitemap snapshot failed after paper $after: " . $error->getMessage());
    }
}
