<?php
/**
 * Admin — Edit a Random Memory (RMRP).
 */
require_once dirname(__DIR__, 3) . '/config/setPath.php';

if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

require_once dirname(__DIR__, 3) . '/global.php';
restrictDirectAccess();
verifyAdminAction();
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Rmrp.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

// Get memory ID from URL
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

$rmrp = new Rmrp();
$memory = $id > 0 ? $rmrp->getMemoryById($id) : null;
if (!$memory) {
    adminFlash('error', 'That memory no longer exists.');
    header('Location: ' . FULL_BASE_PATH . 'admin/rmrp');
    exit;
}

$error = '';
$titleInvalid = false;
$editUrl = FULL_BASE_PATH . 'admin/rmrp/edit?id=' . $id;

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
        if ($rmrp->deleteMemory($id)) {
            adminFlash('success', 'Memory deleted.');
            header('Location: ' . FULL_BASE_PATH . 'admin/rmrp');
            exit;
        }
        adminFlash('error', 'Failed to delete memory.');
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
            if ($rmrp->updateMemory($id, $data)) {
                adminFlash('success', 'Memory saved.');
                header('Location: ' . $editUrl);
                exit;
            }
            $error = 'Failed to update memory.';
        } catch (Exception $e) {
            if (getenv('MODE') === 'development') {
                error_log("Rmrp edit error: " . $e->getMessage());
            }
            $error = 'An error occurred while updating the memory.';
        }
    }
    // Keep what was typed visible when validation or saving failed.
    $memory = array_merge($memory, [
        'title' => $title,
        'description' => $content,
        'memory_date' => $date,
        'category' => $category,
        'importance' => $importance,
    ]);
}

$page = 'rmrp-edit';
$pageTitle = 'Edit Memory';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<a href="' . adminH(FULL_BASE_PATH . 'admin/rmrp') . '" class="admin-btn admin-btn-secondary"><i class="bi bi-arrow-left" aria-hidden="true"></i>Back to Memories</a>'
    . '</div></div>';
include __DIR__ . '/../includes/header.php';
?>

<?php adminRenderFlash(); ?>

<?php if ($error !== '' && !$titleInvalid): ?>
    <div class="admin-alert admin-alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span><?= adminH($error) ?></span></div>
<?php endif; ?>

<form method="POST" class="admin-form rmrp-form" action="<?= adminH($editUrl) ?>">
    <input type="hidden" name="csrf_token" value="<?= adminH($_SESSION['csrf_token']) ?>">

    <section class="admin-card rmrp-panel rmrp-main" aria-labelledby="memory-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="memory-heading">Memory</h2></div>
        <div class="admin-card-body">
            <div class="admin-form-group">
                <label for="title" class="admin-form-label">Title</label>
                <input type="text" class="admin-form-control" id="title" name="title" value="<?= adminH($memory['title']) ?>" placeholder="Enter memory title" required<?= $titleInvalid ? ' aria-invalid="true" aria-describedby="title-error"' : '' ?>>
                <?php if ($titleInvalid): ?><div class="field-error" id="title-error"><?= adminH($error) ?></div><?php endif; ?>
            </div>

            <div class="admin-form-group">
                <label for="content" class="admin-form-label">Text</label>
                <div class="rmrp-md-editor">
                    <div class="rmrp-md-toolbar" role="toolbar" aria-label="Formatting toolbar">
                        <button type="button" data-md="bold" title="Bold" aria-label="Bold"><i class="bi bi-type-bold" aria-hidden="true"></i></button>
                        <button type="button" data-md="italic" title="Italic" aria-label="Italic"><i class="bi bi-type-italic" aria-hidden="true"></i></button>
                        <button type="button" data-md="link" title="Insert link" aria-label="Insert link"><i class="bi bi-link-45deg" aria-hidden="true"></i></button>
                        <span class="rmrp-md-sep" aria-hidden="true"></span>
                        <button type="button" data-md="heading" title="Heading" aria-label="Heading"><i class="bi bi-type-h2" aria-hidden="true"></i></button>
                        <button type="button" data-md="bullet" title="Bullet list" aria-label="Bullet list"><i class="bi bi-list-ul" aria-hidden="true"></i></button>
                        <button type="button" data-md="quote" title="Quote" aria-label="Quote"><i class="bi bi-quote" aria-hidden="true"></i></button>
                        <span class="rmrp-md-sep" aria-hidden="true"></span>
                        <button type="button" data-md="code" title="Inline code" aria-label="Inline code"><i class="bi bi-code-slash" aria-hidden="true"></i></button>
                        <button type="button" data-md="hr" title="Horizontal rule" aria-label="Horizontal rule"><i class="bi bi-hr" aria-hidden="true"></i></button>
                    </div>
                    <textarea class="admin-form-control rmrp-source" id="content" name="content" rows="12" aria-describedby="content-help" placeholder="Write the memory in markdown: **bold**, *italic*, [links](https://…), lists, quotes, headings."><?= adminH($memory['description']) ?></textarea>
                    <div class="rmrp-md-preview" aria-live="polite"></div>
                </div>
                <div class="rmrp-md-help" id="content-help">
                    Markdown: <code>**bold**</code> <code>*italic*</code> <code>[label](https://…)</code>
                    <code># Heading</code> <code>- list</code> <code>&gt; quote</code> <code>`code`</code>.
                    A line break is a line skip; a blank line starts a new paragraph. Links open in a new tab.
                </div>
            </div>
        </div>
    </section>

    <section class="admin-card rmrp-panel rmrp-side" aria-labelledby="details-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="details-heading">Details</h2></div>
        <div class="admin-card-body">
            <div class="admin-form-group">
                <label for="date" class="admin-form-label">Date</label>
                <input type="date" class="admin-form-control" id="date" name="date" value="<?= adminH($memory['memory_date']) ?>">
            </div>

            <div class="admin-form-group">
                <label for="category" class="admin-form-label">Category</label>
                <input type="text" class="admin-form-control" id="category" name="category" value="<?= adminH($memory['category'] ?? '') ?>" placeholder="e.g. Childhood, Travel, Work, Family" aria-describedby="category-help">
                <div class="admin-form-text" id="category-help">Optional.</div>
            </div>

            <div class="admin-form-group">
                <label for="importance" class="admin-form-label">Importance</label>
                <select class="admin-form-control" id="importance" name="importance" aria-describedby="importance-help">
                    <option value="low" <?= $memory['importance'] === 'low' ? 'selected' : '' ?>>Low</option>
                    <option value="medium" <?= $memory['importance'] === 'medium' ? 'selected' : '' ?>>Medium</option>
                    <option value="high" <?= $memory['importance'] === 'high' ? 'selected' : '' ?>>High</option>
                </select>
                <div class="admin-form-text" id="importance-help">How prominent this memory is.</div>
            </div>
        </div>
    </section>

    <div class="admin-form-actions rmrp-actions">
        <button type="submit" class="admin-btn admin-btn-primary"><i class="bi bi-check-circle" aria-hidden="true"></i>Save memory</button>
        <a href="<?= adminH(FULL_BASE_PATH . 'admin/rmrp') ?>" class="admin-btn admin-btn-secondary">Cancel</a>
    </div>
</form>

<section class="admin-card rmrp-panel rmrp-danger" aria-labelledby="danger-heading">
    <div class="admin-card-body rmrp-danger-body">
        <div>
            <h2 class="admin-card-title" id="danger-heading">Delete this memory</h2>
            <p class="admin-form-text">The memory is removed from the site. This cannot be undone.</p>
        </div>
        <?= adminDeleteForm($editUrl, ['delete' => $id], 'memory "' . (string)$memory['title'] . '"') ?>
    </div>
</section>

<?php
include __DIR__ . '/../includes/footer.php';
?>
