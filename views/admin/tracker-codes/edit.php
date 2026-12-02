<?php
require_once dirname(__DIR__, 3) . '/config/setPath.php';
require_once dirname(__DIR__, 3) . '/global.php';
restrictDirectAccess();
verifyAdminAction();
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Tracker.php';
require_once dirname(__DIR__, 3) . '/includes/csrf.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$tracker = new Tracker();
$listUrl = FULL_BASE_PATH . 'admin/tracker-codes';

$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
$trackerCode = ($id !== false && $id > 0) ? $tracker->getTrackerCodeById($id) : null;
if (!$trackerCode) {
    adminFlash('error', 'That tracker code no longer exists.');
    header('Location: ' . $listUrl, true, 303);
    exit;
}

$error = '';
$form = [
    'name' => (string)($trackerCode['name'] ?? ''),
    'code' => (string)($trackerCode['code'] ?? ''),
    'is_active' => !empty($trackerCode['is_active']) ? 1 : 0,
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $form = [
        'name' => trim((string)($_POST['name'] ?? '')),
        'code' => trim((string)($_POST['code'] ?? '')),
        'is_active' => isset($_POST['is_active']) ? 1 : 0,
    ];
    if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
        $error = 'Your security token expired. Reload the page and try again.';
    } elseif ($form['name'] === '' || $form['code'] === '') {
        $error = 'Add a name and the tracking code.';
    } elseif ($tracker->updateTrackerCode($id, $form)) {
        adminFlash('success', 'Tracker code saved.');
        header('Location: ' . $listUrl, true, 303);
        exit;
    } else {
        $error = 'The tracker code could not be saved.';
    }
}
$nameInvalid = $error !== '' && $form['name'] === '' && $_SERVER['REQUEST_METHOD'] === 'POST';
$codeInvalid = $error !== '' && $form['code'] === '' && $_SERVER['REQUEST_METHOD'] === 'POST';

$page = 'tracker-codes-edit';
$pageTitle = 'Edit Tracker Code';
$actionButton = '<a href="' . adminH($listUrl) . '" class="admin-btn"><i class="bi bi-arrow-left" aria-hidden="true"></i>All tracker codes</a>';
include __DIR__ . '/../includes/header.php';
?>

<?php if ($error !== ''): ?>
    <div class="admin-alert admin-alert-danger" id="formError" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span><?= adminH($error) ?></span></div>
<?php endif; ?>

        <div class="admin-card admin-form-card">
            <form method="post" action="" class="admin-form" novalidate>
                <?= adminCsrfField() ?>

                <div class="admin-form-group">
                    <label for="name" class="admin-form-label">Name</label>
                    <input type="text" class="admin-form-control<?= $nameInvalid ? ' is-invalid' : '' ?>" id="name" name="name" value="<?= adminH($form['name']) ?>" placeholder="e.g. Google Analytics" maxlength="120" required aria-describedby="nameHelp<?= $nameInvalid ? ' formError' : '' ?>"<?= $nameInvalid ? ' aria-invalid="true"' : '' ?>>
                    <div class="admin-form-text" id="nameHelp">A name you will recognise in this list.</div>
                </div>

                <div class="admin-form-group">
                    <label for="code" class="admin-form-label">Tracking code</label>
                    <textarea class="admin-form-control admin-code-field<?= $codeInvalid ? ' is-invalid' : '' ?>" id="code" name="code" rows="8" spellcheck="false" placeholder="Paste the full snippet, script tags included" required aria-describedby="codeHelp<?= $codeInvalid ? ' formError' : '' ?>"<?= $codeInvalid ? ' aria-invalid="true"' : '' ?>><?= adminH($form['code']) ?></textarea>
                    <div class="admin-form-text" id="codeHelp">Runs on every public page while the code is active.</div>
                </div>

                <div class="admin-form-group">
                    <div class="admin-form-check">
                        <input type="checkbox" class="admin-form-check-input" id="is_active" name="is_active" value="1"<?= $form['is_active'] ? ' checked' : '' ?>>
                        <label class="admin-form-check-label" for="is_active">Active</label>
                    </div>
                </div>

                <div class="admin-form-actions">
                    <button type="submit" class="admin-btn admin-btn-primary"><i class="bi bi-check-lg" aria-hidden="true"></i>Save changes</button>
                    <a href="<?= adminH($listUrl) ?>" class="admin-btn">Cancel</a>
                </div>
            </form>
        </div>

<?php include __DIR__ . '/../includes/footer.php'; ?>
