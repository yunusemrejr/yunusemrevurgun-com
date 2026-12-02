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
require_once dirname(__DIR__, 3) . '/services/MastodonService.php';
require_once dirname(__DIR__, 3) . '/services/BlueskyService.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$updates = new Updates();
$error = '';
$titleInvalid = false;

// Process form submission
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)($_POST['csrf_token'] ?? ''))) {
        adminFlash('error', 'Invalid security token. Please refresh and try again.');
        header('Location: ' . FULL_BASE_PATH . 'admin/updates/create');
        exit;
    }
    if (isset($_POST['auto_save']) && $_POST['auto_save'] === '1') {
        header('Content-Type: application/json');
        echo json_encode(['status' => 'success', 'message' => 'Draft cached locally']);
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
        'importance' => $importance,
        'post_to_mastodon' => isset($_POST['post_to_mastodon']),
        'post_to_bluesky' => isset($_POST['post_to_bluesky']),
    ];

    if (!$error) {
        try {
            $result = $updates->createUpdate($data);
            if ($result) {
                $flashSuccess = [];
                $flashError = [];

                // Mastodon cross-posting — the update is already saved locally;
                // a failure never rolls back or deletes the update.
                if (!empty($data['post_to_mastodon'])) {
                    $mastodon = new MastodonService();
                    $updates->incrementMastodonAttempt($result);
                    if ($mastodon->isConfigured()) {
                        $visibility = in_array(($_POST['mastodon_visibility'] ?? ''), ['public', 'unlisted', 'private'], true)
                            ? $_POST['mastodon_visibility'] : null;
                        $pub = $mastodon->publish(
                            $title,
                            $content,
                            Updates::canonicalUpdateUrl($result),
                            MastodonService::idempotencyKeyForUpdate($result),
                            $visibility
                        );
                        if ($pub['success']) {
                            $updates->updateMastodonSync($result, [
                                'mastodon_status_id' => $pub['status_id'],
                                'mastodon_status_url' => $pub['status_url'],
                                'mastodon_sync_status' => 'published',
                                'mastodon_last_error' => null,
                                'mastodon_published_at' => date('Y-m-d H:i:s'),
                            ]);
                            $flashSuccess[] = 'Mastodon';
                        } else {
                            $updates->updateMastodonSync($result, [
                                'mastodon_sync_status' => 'failed',
                                'mastodon_last_error' => $pub['error'],
                            ]);
                            $flashError[] = 'Mastodon: ' . $pub['error'];
                        }
                    } else {
                        $updates->updateMastodonSync($result, [
                            'mastodon_sync_status' => 'failed',
                            'mastodon_last_error' => 'Mastodon is not configured (MASTODON_BASE_URL / MASTODON_ACCESS_TOKEN missing).',
                        ]);
                        $flashError[] = 'Mastodon is not configured (MASTODON_BASE_URL / MASTODON_ACCESS_TOKEN).';
                    }
                }

                // Bluesky cross-posting — independent of the Mastodon result.
                if (!empty($data['post_to_bluesky'])) {
                    $bluesky = new BlueskyService();
                    $updates->incrementBlueskyAttempt($result);
                    if ($bluesky->isConfigured()) {
                        $pub = $bluesky->publish(
                            $title,
                            $content,
                            Updates::canonicalUpdateUrl($result),
                            BlueskyService::rkeyForUpdate($result)
                        );
                        if ($pub['success']) {
                            $updates->updateBlueskySync($result, [
                                'bluesky_status_uri' => $pub['status_uri'],
                                'bluesky_status_url' => $pub['status_url'],
                                'bluesky_sync_status' => 'published',
                                'bluesky_last_error' => null,
                                'bluesky_published_at' => date('Y-m-d H:i:s'),
                            ]);
                            $flashSuccess[] = 'Bluesky';
                        } else {
                            $updates->updateBlueskySync($result, [
                                'bluesky_sync_status' => 'failed',
                                'bluesky_last_error' => $pub['error'],
                            ]);
                            $flashError[] = 'Bluesky: ' . $pub['error'];
                        }
                    } else {
                        $updates->updateBlueskySync($result, [
                            'bluesky_sync_status' => 'failed',
                            'bluesky_last_error' => 'Bluesky is not configured (BLUESKY_HANDLE / BLUESKY_APP_PASSWORD missing).',
                        ]);
                        $flashError[] = 'Bluesky is not configured (BLUESKY_HANDLE / BLUESKY_APP_PASSWORD).';
                    }
                }

                if ($flashSuccess) {
                    adminFlash('success', 'Update created and published to ' . implode(' and ', $flashSuccess) . '.');
                }
                if ($flashError) {
                    adminFlash('error', 'Update saved, but cross-posting failed: ' . implode(' | ', $flashError));
                }
                if (!$flashSuccess && !$flashError) {
                    adminFlash('success', 'Update created successfully.');
                }
                header('Location: ' . FULL_BASE_PATH . 'admin/updates');
                exit;
            }
            $error = 'Failed to create update.';
        } catch (Exception $e) {
            if (getenv('MODE') === 'development') {
                error_log("Updates create error: " . $e->getMessage());
            }
            $error = 'An error occurred while creating the update.';
        }
    }
}

$page = 'updates-create';
$pageTitle = 'Create Update';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<a href="' . adminH(FULL_BASE_PATH . 'admin/updates') . '" class="admin-btn admin-btn-secondary"><i class="bi bi-arrow-left" aria-hidden="true"></i>Back to Updates</a>'
    . '</div></div>';

$pageScripts = '';
ob_start();
?>
<script>
(function () {
    "use strict";
    var titleEl = document.getElementById("title");
    var contentEl = document.getElementById("content");
    var postMastodon = document.getElementById("post_to_mastodon");
    var mastodonOptions = document.getElementById("mastodonOptions");
    var postBluesky = document.getElementById("post_to_bluesky");
    var blueskyOptions = document.getElementById("blueskyOptions");
    // Canonical base matches Updates::canonicalUpdateUrl() (production domain).
    var CANONICAL_BASE = "https://yunusemrevurgun.com/updates/";

    function mdToPlain(md) {
        var t = String(md || "");
        t = t.replace(/```[a-z]*\n?/gi, "");
        t = t.replace(/`([^`]+)`/g, "$1");
        t = t.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
        t = t.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
        t = t.replace(/^#{1,6}\s+/gm, "");
        t = t.replace(/^>\s?/gm, "");
        t = t.replace(/^\s*[-*+]\s+/gm, "• ");
        t = t.replace(/\*\*([^*]+)\*\*/g, "$1");
        t = t.replace(/__([^_]+)__/g, "$1");
        t = t.replace(/\*([^*]+)\*/g, "$1");
        t = t.replace(/_([^_]+)_/g, "$1");
        t = t.replace(/\n{3,}/g, "\n\n");
        return t.trim();
    }

    function renderPreview(previewEl, countEl, checked, limit) {
        if (!previewEl || !countEl) return;
        if (!checked) {
            previewEl.textContent = "—";
            countEl.textContent = "";
            return;
        }
        var title = (titleEl.value || "").trim();
        var body = mdToPlain(contentEl.value);
        var text = title + (title && body ? "\n\n" : "") + body;
        var hasUrl = body.indexOf(CANONICAL_BASE) !== -1;
        var link = hasUrl ? "" : "Read more:\n" + CANONICAL_BASE + "{id}";
        var full = text + (text && link ? "\n\n" : "") + link;
        if (!full.trim()) full = "—";
        previewEl.textContent = full;
        var len = full.length;
        countEl.textContent = "≈ " + len + " / " + limit + " characters" + (len > limit ? " — will be truncated to fit" : "");
        previewEl.classList.toggle("is-over", len > limit);
    }

    function renderAll() {
        var mPreview = document.getElementById("mastodonPreview");
        var bPreview = document.getElementById("blueskyPreview");
        renderPreview(mPreview, document.getElementById("mastodonCharCount"),
            postMastodon ? postMastodon.checked : false,
            parseInt(mPreview ? mPreview.getAttribute("data-limit") : "500", 10) || 500);
        renderPreview(bPreview, document.getElementById("blueskyCharCount"),
            postBluesky ? postBluesky.checked : false,
            parseInt(bPreview ? bPreview.getAttribute("data-limit") : "300", 10) || 300);
    }

    if (postMastodon && mastodonOptions) {
        postMastodon.addEventListener("change", function () {
            mastodonOptions.hidden = !postMastodon.checked;
            renderAll();
        });
        mastodonOptions.hidden = !postMastodon.checked;
    }
    if (postBluesky && blueskyOptions) {
        postBluesky.addEventListener("change", function () {
            blueskyOptions.hidden = !postBluesky.checked;
            renderAll();
        });
        blueskyOptions.hidden = !postBluesky.checked;
    }
    if (titleEl) titleEl.addEventListener("input", renderAll);
    if (contentEl) contentEl.addEventListener("input", renderAll);
    renderAll();
})();
</script>
<?php
$pageScripts = ob_get_clean();

include __DIR__ . '/../includes/header.php';
?>

<?php if ($error !== '' && !$titleInvalid): ?>
    <div class="admin-alert admin-alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span><?= adminH($error) ?></span></div>
<?php endif; ?>

<form method="POST" class="admin-form updates-form" action="<?= adminH(FULL_BASE_PATH . 'admin/updates/create') ?>">
    <input type="hidden" name="csrf_token" value="<?= adminH($_SESSION['csrf_token']) ?>">

    <section class="admin-card updates-panel updates-main" aria-labelledby="content-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="content-heading">Content</h2></div>
        <div class="admin-card-body">
            <div class="admin-form-group">
                <label for="title" class="admin-form-label">Title</label>
                <input type="text" class="admin-form-control" id="title" name="title" placeholder="Enter update title" required<?= $titleInvalid ? ' aria-invalid="true" aria-describedby="title-error"' : '' ?>>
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
                    <textarea class="admin-form-control updates-source" id="content" name="content" rows="12" aria-describedby="content-help" placeholder="Write your update in markdown: **bold**, *italic*, [links](https://…), lists, quotes, headings."></textarea>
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
                <input type="date" class="admin-form-control" id="date" name="date" value="<?= adminH(date('Y-m-d')) ?>">
            </div>

            <div class="admin-form-group">
                <label for="category" class="admin-form-label">Category</label>
                <input type="text" class="admin-form-control" id="category" name="category" placeholder="e.g. Work, Education, Personal" aria-describedby="category-help">
                <div class="admin-form-text" id="category-help">Optional.</div>
            </div>

            <div class="admin-form-group">
                <label for="importance" class="admin-form-label">Importance</label>
                <select class="admin-form-control" id="importance" name="importance" aria-describedby="importance-help">
                    <option value="low">Low</option>
                    <option value="medium" selected>Medium</option>
                    <option value="high">High</option>
                </select>
                <div class="admin-form-text" id="importance-help">How prominent this update is.</div>
            </div>
        </div>
    </section>

    <section class="admin-card updates-panel updates-cross" aria-labelledby="cross-heading">
        <div class="admin-card-header"><h2 class="admin-card-title" id="cross-heading">Cross-posting</h2></div>
        <div class="admin-card-body updates-cross-grid">
            <div class="updates-network">
                <div class="admin-form-check">
                    <input type="checkbox" id="post_to_mastodon" name="post_to_mastodon" value="1" checked class="admin-form-check-input">
                    <label for="post_to_mastodon" class="admin-form-check-label">Post to Mastodon</label>
                </div>
                <div id="mastodonOptions">
                    <div class="admin-form-group">
                        <label for="mastodon_visibility" class="admin-form-label">Visibility</label>
                        <select class="admin-form-control" id="mastodon_visibility" name="mastodon_visibility">
                            <option value="public">Public</option>
                            <option value="unlisted">Unlisted</option>
                            <option value="private">Private (followers only)</option>
                        </select>
                    </div>
                    <div class="admin-form-group">
                        <span class="admin-form-label" id="mastodonPreviewLabel">Mastodon preview</span>
                        <div class="updates-preview" id="mastodonPreview" data-limit="500" aria-labelledby="mastodonPreviewLabel">—</div>
                        <div class="admin-form-text" id="mastodonCharCount"></div>
                    </div>
                </div>
            </div>

            <div class="updates-network">
                <div class="admin-form-check">
                    <input type="checkbox" id="post_to_bluesky" name="post_to_bluesky" value="1" checked class="admin-form-check-input">
                    <label for="post_to_bluesky" class="admin-form-check-label">Post to Bluesky</label>
                </div>
                <div id="blueskyOptions">
                    <div class="admin-form-group">
                        <span class="admin-form-label" id="blueskyPreviewLabel">Bluesky preview</span>
                        <div class="updates-preview" id="blueskyPreview" data-limit="300" aria-labelledby="blueskyPreviewLabel">—</div>
                        <div class="admin-form-text" id="blueskyCharCount"></div>
                    </div>
                </div>
            </div>

            <p class="admin-form-text updates-cross-note">The update is always saved on the website first. A failed post can be retried later from the Updates list.</p>
        </div>
    </section>

    <div class="admin-form-actions updates-actions">
        <button type="submit" class="admin-btn admin-btn-primary"><i class="bi bi-check-circle" aria-hidden="true"></i>Create update</button>
        <a href="<?= adminH(FULL_BASE_PATH . 'admin/updates') ?>" class="admin-btn admin-btn-secondary">Cancel</a>
    </div>
</form>

<?php include __DIR__ . '/../includes/footer.php'; ?>
