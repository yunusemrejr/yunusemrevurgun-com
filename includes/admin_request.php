<?php
/** Shared guard for direct APIs and routed admin actions. No database access. */
require_once __DIR__ . '/../models/Auth.php';

function guardAdminRequest(bool $api = false): void {
    header('Cache-Control: no-store, private');
    header('X-Robots-Tag: noindex, nofollow');
    $fail = static function (int $status, string $message) use ($api): void {
        http_response_code($status);
        if ($api) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['success' => false, 'message' => $message]);
        } else {
            echo htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
        }
        exit;
    };
    if (!Auth::checkLogin(false)) {
        if (!$api) {
            header('Location: ' . getAdminLoginPath());
            exit;
        }
        $fail(401, 'Your session has expired. Please sign in again.');
    }
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, ['GET', 'HEAD', 'POST'], true)) {
        header('Allow: GET, HEAD, POST');
        $fail(405, 'Method not allowed.');
    }
    // No admin handler takes array-valued fields (uploads arrive in $_FILES), yet handlers
    // pass these values to trim(), hash and the database as strings: an array is a TypeError.
    $rejectArrayFields = static function (array $fields) use ($fail): void {
        foreach ($fields as $key => $value) {
            if (is_array($value)) {
                $fail(422, 'Invalid form field: ' . substr(preg_replace('/[^A-Za-z0-9_.-]/', '', (string)$key), 0, 40) . '.');
            }
        }
    };
    $rejectArrayFields($_GET);
    if ($method !== 'POST') return;
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        $fail(403, 'Please submit this action from the admin panel.');
    }
    // PHP discards both form fields and files when post_max_size is exceeded.
    $limit = trim(ini_get('post_max_size'));
    $bytes = (float)$limit * match (strtolower(substr($limit, -1))) {
        'g' => 1073741824, 'm' => 1048576, 'k' => 1024, default => 1,
    };
    if ($bytes > 0 && (float)($_SERVER['CONTENT_LENGTH'] ?? 0) > $bytes) {
        $fail(413, 'The upload exceeds the server size limit. Choose a smaller file.');
    }
    // Before the token check: an array-valued csrf_token is a malformed field (422), not a stale token.
    $rejectArrayFields($_POST);
    if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
        $fail(403, 'Security token expired. Reload the page before trying again.');
    }
}
