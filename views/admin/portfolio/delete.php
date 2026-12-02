<?php
require_once dirname(__DIR__, 3) . '/config/setPath.php';
require_once dirname(__DIR__, 3) . '/global.php';
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Portfolio.php';
require_once dirname(__DIR__, 3) . '/includes/csrf.php';
require_once __DIR__ . '/../partials/helpers.php';

// Deleting changes data: POST with the session's CSRF token only.
adminRequirePost(false);
verifyAdminAction();
Auth::checkLogin();

$listUrl = FULL_BASE_PATH . 'admin/portfolio';

if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
    adminFlash('error', 'Your security token expired. Reload the page and try again.');
    header('Location: ' . $listUrl, true, 303);
    exit;
}

$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
$portfolio = new Portfolio();
if ($id === false || $id < 1 || !$portfolio->getProjectById($id)) {
    adminFlash('error', 'That project no longer exists.');
    header('Location: ' . $listUrl, true, 303);
    exit;
}

try {
    $deleted = (bool)$portfolio->deleteProject($id);
} catch (Throwable $e) {
    error_log('Portfolio delete failed: ' . $e->getMessage());
    $deleted = false;
}
if ($deleted) {
    adminFlash('success', 'Project deleted.');
} else {
    adminFlash('error', 'The project could not be deleted.');
}
header('Location: ' . $listUrl, true, 303);
exit;
