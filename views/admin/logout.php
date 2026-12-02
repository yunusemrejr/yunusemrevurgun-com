<?php
require_once dirname(__DIR__, 2) . '/config/setPath.php';

// Prevent direct access to this file
if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

require_once dirname(__DIR__, 2) . '/global.php';
require_once dirname(__DIR__, 2) . '/includes/csrf.php';
require_once dirname(__DIR__, 2) . '/models/Auth.php';

ensureSessionStarted();

// Signing out changes state, so it takes a POST with the session's CSRF token.
// A plain visit (an old bookmark or a link) only goes back to the dashboard.
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Location: ' . FULL_BASE_PATH . 'admin/dashboard', true, 303);
    exit;
}
if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Security token expired. Reload the page and sign out again.');
}

(new Auth())->logout();
