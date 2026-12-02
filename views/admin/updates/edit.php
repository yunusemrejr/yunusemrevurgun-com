<?php
require_once dirname(__DIR__, 3) . '/config/setPath.php';

if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

require_once dirname(__DIR__, 3) . '/global.php';
restrictDirectAccess();
verifyAdminAction();
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Updates.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

// Get update ID from URL
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

$updates = new Updates();
$update = $id > 0 ? $updates->getUpdateById($id) : null;
if (!$update) {
    adminFlash('error', 'That update no longer exists.');
    header('Location: ' . FULL_BASE_PATH . 'admin/updates');
    exit;
}

$error = '';
$titleInvalid = false;
$editUrl = FULL_BASE_PATH . 'admin/updates/edit?id=' . $id;

// Process form submission
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)($_POST['csrf_token'] ?? ''))) {
        adminFlash('error', 'Invalid security token. Please refresh and try again.');
        header('Location: ' . $editUrl);
        exit;
    }
    if (isset($_POST['auto_save']) && $_POST['auto_save'] === '1') {
        header('Content-Type: application/json');
        echo json_encode(['status' => 'success', 'message' => 'Draft cached locally']);
        exit;
    }
    if (isset($_POST['delete'])) {
        if ($updates->deleteUpdate($id)) {
            adminFlash('success', 'Update deleted.');
            header('Location: ' . FULL_BASE_PATH . 'admin/updates');
            exit;
        }
        adminFlash('error', 'Failed to delete update.');
        header('Location: ' . $editUrl);
        exit;
    }

    $title = trim((string)($_POST['title'] ?? ''));
    $content = trim((string)($_POST['content'] ?? ''));
    $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_POST['date'] ?? '')) ? $_POST['date'] : date('Y-m-d');
    $category = mb_substr(trim(strip_tags((string)($_POST['category'] ?? ''))), 0, 50);
    $importance = in_array(($_POST['importance'] ?? 'medium'), ['low', 'medium', 'high'], true) ? $_POST['importance'] : 'medium';

    if ($title === '') {
        $error = 'Title is required.';
        $titleInvalid = true;
    }

    $data = [
        'title' => $title,
        'content' => $content,
        'date' => $date,
        'category' => $category,
        'importance' => $importance
    ];

    if (!$error) {
        try {
            if ($updates->updateUpdate($id, $data)) {
                adminFlash('success', 'Update saved.');
                header('Location: ' . $editUrl);
                exit;
            }
            $error = 'Failed to update.';
        } catch (Exception $e) {
            if (getenv('MODE') === 'development') {
                error_log("Updates edit error: " . $e->getMessage());
            }
            $error = 'An error occurred while updating.';
        }
    }
    // Keep what was typed visible when validation or saving failed.
    $update = array_merge($update, [
        'title' => $title,
        'description' => $content,
        'update_date' => $date,
        'category' => $category,
        'importance' => $importance,
    ]);
}

$mSync = (string)($update['mastodon_sync_status'] ?? 'not_requested');
$mUrl = (string)($update['mastodon_status_url'] ?? '');
$mErr = (string)($update['mastodon_last_error'] ?? '');
$bSync = (string)($update['bluesky_sync_status'] ?? 'not_requested');
$bUrl = (string)($update['bluesky_status_url'] ?? '');
$bErr = (string)($update['bluesky_last_error'] ?? '');

// One platform's status line: label, state badge, link and a shortened error.
$statusRow = static function (string $label, string $sync, string $url, string $err): string {
    $html = '<div class="updates-status-row"><dt>' . adminH($label) . '</dt><dd>';
    if ($sync === 'published') {
        $html .= '<span class="admin-badge admin-badge-success">Published</span>';
        if ($url !== '') {
            $html .= ' <a class="admin-link" href="' . adminH($url) . '" target="_blank" rel="noopener noreferrer">Open post <span aria-hidden="true">&#8599;</span><span class="visually-hidden"> (opens in a new tab)</span></a>';
        }
    } elseif ($sync === 'pending') {
        $html .= '<span class="admin-badge admin-badge-info">Pending</span>';
    } elseif ($sync === 'failed') {
        $html .= '<span class="admin-badge admin-badge-danger" title="' . adminH($err) . '">Failed</span>';
        if ($err !== '') {
            $html .= '<span class="updates-status-error">' . adminH(mb_strimwidth($err, 0, 140, '…')) . '</span>';
        }
    } else {
        $html .= '<span class="admin-badge">Not posted</span>';
    }
    return $html . '</dd></div>';
};

$page = 'updates-edit';
$pageTitle = 'Edit Update';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<a href="' . adminH(FULL_BASE_PATH . 'admin/updates') . '" class="admin-btn admin-btn-secondary"><i class="bi bi-arrow-left" aria-hidden="true"></i>Back to Updates</a>'
    . '</div></div>';

include __DIR__ . '/../includes/header.php';
?>

<?php adminRenderFlash(); ?>

<?php if ($error !== '' && !$titleInvalid): ?>
    <div class="admin-alert admin-alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span><?= adminH($error) ?></span></div>
<?php endif; ?>

<form method="POST" class="admin-form updates-form" action="<?= adminH($editUrl) ?>">
    <input type="hidden" name="csrf_token" value="<?= adminH($_SESSION['csrf_token']) ?>">

    <section class="admin-card updates-panel updates-main" aria-labelledby="content-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="content-heading">Content</h2></div>
        <div class="admin-card-body">
            <div class="admin-form-group">
                <label for="title" class="admin-form-label">Title</label>
                <input type="text" class="admin-form-control" id="title" name="title" value="<?= adminH($update['title']) ?>" placeholder="Enter update title" required<?= $titleInvalid ? ' aria-invalid="true" aria-describedby="title-error"' : '' ?>>
                <?php if ($titleInvalid): ?><div class="field-error" id="title-error"><?= adminH($error) ?></div><?php endif; ?>
            </div>

            <div class="admin-form-group">
                <label for="content" class="admin-form-label">Description</label>
                <div class="updates-md-editor">
                    <div class="updates-md-toolbar" role="toolbar" aria-label="Formatting toolbar">
                        <button type="button" data-md="bold" title="Bold" aria-label="Bold"><i class="bi bi-type-bold" aria-hidden="true"></i></button>
                        <button type="button" data-md="italic" title="Italic" aria-label="Italic"><i class="bi bi-type-italic" aria-hidden="true"></i></button>
                        <button type="button" data-md="link" title="Insert link" aria-label="Insert link"><i class="bi bi-link-45deg" aria-hidden="true"></i></button>
                        <span class="updates-md-sep" aria-hidden="true"></span>
                        <button type="button" data-md="heading" title="Heading" aria-label="Heading"><i class="bi bi-heading" aria-hidden="true"></i></button>
                        <button type="button" data-md="bullet" title="Bullet list" aria-label="Bullet list"><i class="bi bi-list-ul" aria-hidden="true"></i></button>
                        <button type="button" data-md="quote" title="Quote" aria-label="Quote"><i class="bi bi-quote" aria-hidden="true"></i></button>
                        <span class="updates-md-sep" aria-hidden="true"></span>
                        <button type="button" data-md="code" title="Inline code" aria-label="Inline code"><i class="bi bi-code-slash" aria-hidden="true"></i></button>
                        <button type="button" data-md="hr" title="Horizontal rule" aria-label="Horizontal rule"><i class="bi bi-hr" aria-hidden="true"></i></button>
                    </div>
                    <textarea class="admin-form-control updates-source" id="content" name="content" rows="12" aria-describedby="content-help" placeholder="Write your update in markdown: **bold**, *italic*, [links](https://…), lists, quotes, headings."><?= adminH($update['description']) ?></textarea>
                    <div class="updates-md-preview" aria-live="polite"></div>
                </div>
                <div class="updates-md-help" id="content-help">
                    Markdown: <code>**bold**</code> <code>*italic*</code> <code>[label](https://…)</code>
                    <code># Heading</code> <code>- list</code> <code>&gt; quote</code> <code>`code`</code>.
                    A line break is a line skip; a blank line starts a new paragraph. Links open in a new tab.
                </div>
            </div>
        </div>
    </section>

    <section class="admin-card updates-panel updates-side" aria-labelledby="publish-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="publish-heading">Publishing</h2></div>
        <div class="admin-card-body">
            <div class="admin-form-group">
                <label for="date" class="admin-form-label">Date</label>
                <input type="date" class="admin-form-control" id="date" name="date" value="<?= adminH($update['update_date']) ?>">
            </div>

            <div class="admin-form-group">
                <label for="category" class="admin-form-label">Category</label>
                <input type="text" class="admin-form-control" id="category" name="category" value="<?= adminH($update['category'] ?? '') ?>" placeholder="e.g. Work, Education, Personal" aria-describedby="category-help">
                <div class="admin-form-text" id="category-help">Optional.</div>
            </div>

            <div class="admin-form-group">
                <label for="importance" class="admin-form-label">Importance</label>
                <select class="admin-form-control" id="importance" name="importance" aria-describedby="importance-help">
                    <option value="low" <?= $update['importance'] === 'low' ? 'selected' : '' ?>>Low</option>
                    <option value="medium" <?= $update['importance'] === 'medium' ? 'selected' : '' ?>>Medium</option>
                    <option value="high" <?= $update['importance'] === 'high' ? 'selected' : '' ?>>High</option>
                </select>
                <div class="admin-form-text" id="importance-help">How prominent this update is.</div>
            </div>
        </div>
    </section>

    <section class="admin-card updates-panel updates-cross" aria-labelledby="cross-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="cross-heading">Cross-posting</h2></div>
        <div class="admin-card-body">
            <dl class="updates-status">
                <?= $statusRow('Mastodon', $mSync, $mUrl, $mErr) ?>
                <?= $statusRow('Bluesky', $bSync, $bUrl, $bErr) ?>
            </dl>
            <div class="admin-alert admin-alert-warning updates-cross-note" role="note">
                <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
                <span>Editing this update does not edit the Mastodon or Bluesky post. To publish again after a failed attempt, use Retry on the Updates list.</span>
            </div>
        </div>
    </section>

    <div class="admin-form-actions updates-actions">
        <button type="submit" class="admin-btn admin-btn-primary"><i class="bi bi-check-circle" aria-hidden="true"></i>Save update</button>
        <a href="<?= adminH(FULL_BASE_PATH . 'admin/updates') ?>" class="admin-btn admin-btn-secondary">Cancel</a>
    </div>
</form>

<section class="admin-card updates-panel updates-danger" aria-labelledby="danger-heading">
    <div class="admin-card-body updates-danger-body">
        <div>
            <h2 class="admin-card-title" id="danger-heading">Delete this update</h2>
            <p class="admin-form-text">The update is removed from the site. This cannot be undone.</p>
        </div>
        <?= adminDeleteForm($editUrl, ['delete' => $id], 'update "' . (string)$update['title'] . '"') ?>
    </div>
</section>

<?php include __DIR__ . '/../includes/footer.php'; ?>
