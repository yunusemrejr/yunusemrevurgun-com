<?php
require_once __DIR__ . '/../../../config/setPath.php';

require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();
verifyAdminAction();
require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Updates.php';
require_once __DIR__ . '/../includes/pagination.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$updates = new Updates();

// Delete from the list: POST with CSRF, then redirect so a reload never resends it.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete']) && is_numeric($_POST['delete'])) {
    $token = (string)($_POST['csrf_token'] ?? '');
    if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        adminFlash('error', 'Invalid security token. Please refresh and try again.');
    } elseif ($updates->deleteUpdate((int)$_POST['delete'])) {
        adminFlash('success', 'Update deleted.');
    } else {
        adminFlash('error', 'Failed to delete update.');
    }
    header('Location: ' . FULL_BASE_PATH . 'admin/updates');
    exit;
}

$itemsPerPage = 10;
$totalUpdates = (int)$updates->getTotalUpdates();
$totalPages = max(1, (int)ceil($totalUpdates / $itemsPerPage));
$currentPage = min($totalPages, max(1, (int)($_GET['page'] ?? 1)));
$allUpdates = $updates->getPaginatedUpdates(($currentPage - 1) * $itemsPerPage, $itemsPerPage);

// One cross-post status cell. $network is the storage prefix (mastodon, bluesky); $label is shown to people.
$syncCell = static function (array $update, string $network, string $label): string {
    $status = (string)($update[$network . '_sync_status'] ?? 'not_requested');
    $url = (string)($update[$network . '_status_url'] ?? '');
    $error = (string)($update[$network . '_last_error'] ?? '');
    $retry = '<button type="button" class="admin-btn admin-btn-secondary admin-btn-sm updates-retry" data-' . $network . '-retry="' . (int)$update['id'] . '"'
        . ' aria-label="Retry ' . adminH($label) . ' posting for this update">Retry</button>';

    if ($status === 'published') {
        $html = '<span class="admin-badge admin-badge-success">Published</span>';
        if ($url !== '') {
            $html .= '<a class="admin-link updates-status-link" href="' . adminH($url) . '" target="_blank" rel="noopener noreferrer">'
                . 'Open on ' . adminH($label) . ' <span aria-hidden="true">&#8599;</span><span class="visually-hidden"> (opens in a new tab)</span></a>';
        }
        return $html;
    }
    if ($status === 'pending') {
        return '<span class="admin-badge admin-badge-info">Pending</span>' . $retry;
    }
    if ($status === 'failed') {
        return '<span class="admin-badge admin-badge-danger" title="' . adminH($error) . '">Failed</span>' . $retry;
    }
    return '<span class="admin-badge">Not posted</span>';
};

$page = 'updates';
$pageTitle = 'Updates';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<a href="' . adminH(FULL_BASE_PATH . 'admin/updates/create') . '" class="admin-btn admin-btn-primary"><i class="bi bi-plus-lg" aria-hidden="true"></i>New update</a>'
    . '</div></div>';

$pageScripts = '';
ob_start();
?>
<script>
(function () {
    "use strict";
    var csrfMeta = document.querySelector('meta[name="csrf-token"]');
    var csrfToken = csrfMeta ? csrfMeta.getAttribute("content") : "";
    var base = window.FULL_BASE_PATH || "/";
    var endpoints = {
        mastodon: base + "api/admin/mastodon/retry.php",
        bluesky: base + "api/admin/bluesky/retry.php"
    };

    function toast(message, type) {
        if (window.AdminPanel && typeof AdminPanel.toast === "function") AdminPanel.toast(message, type);
    }

    function ask(options) {
        if (window.AdminPanel && typeof AdminPanel.confirm === "function") return AdminPanel.confirm(options);
        return Promise.resolve(false);
    }

    function retry(button, network) {
        var id = button.getAttribute("data-" + network + "-retry");
        var label = network === "mastodon" ? "Mastodon" : "Bluesky";
        ask({
            title: "Publish to " + label + "?",
            message: "Publish update #" + id + " to " + label + " now?",
            confirmLabel: "Publish"
        }).then(function (ok) {
            if (!ok) return;
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
            button.textContent = "Posting…";
            var fd = new FormData();
            fd.append("id", id);
            fd.append("csrf_token", csrfToken);
            var xhr = new XMLHttpRequest();
            xhr.open("POST", endpoints[network], true);
            xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
            function finish(success, message) {
                toast(message, success ? "success" : "error");
                setTimeout(function () { location.reload(); }, success ? 800 : 1500);
            }
            xhr.addEventListener("load", function () {
                var resp = null;
                try { resp = JSON.parse(xhr.responseText); } catch (e) { resp = null; }
                if (resp && resp.success) finish(true, label + " post published.");
                else finish(false, label + " posting failed: " + ((resp && resp.message) || "Unknown error"));
            });
            xhr.addEventListener("error", function () {
                finish(false, "Network error while posting to " + label + ".");
            });
            xhr.send(fd);
        });
    }

    document.querySelectorAll("[data-mastodon-retry]").forEach(function (btn) {
        btn.addEventListener("click", function () { retry(btn, "mastodon"); });
    });
    document.querySelectorAll("[data-bluesky-retry]").forEach(function (btn) {
        btn.addEventListener("click", function () { retry(btn, "bluesky"); });
    });
})();
</script>
<?php
$pageScripts = ob_get_clean();

include __DIR__ . '/../includes/header.php';
?>

<?php adminRenderFlash(); ?>

<?php if (count($allUpdates) > 0): ?>
    <div class="admin-list">
        <table class="admin-table admin-table-stack updates-table">
            <caption class="visually-hidden">Site updates, newest first</caption>
            <thead>
                <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Importance</th>
                    <th scope="col">Mastodon</th>
                    <th scope="col">Bluesky</th>
                    <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($allUpdates as $update):
                    $id = (int)$update['id'];
                    $title = (string)$update['title'];
                    $date = !empty($update['update_date']) ? date('M d, Y', strtotime((string)$update['update_date'])) : 'N/A';
                    $category = (string)($update['category'] ?? '') !== '' ? (string)$update['category'] : 'General';
                    $importance = (string)($update['importance'] ?? 'low');
                    ?>
                    <tr>
                        <td class="admin-cell-title" data-label="Title">
                            <strong><?= adminH($title) ?></strong>
                            <small><time datetime="<?= adminH((string)($update['update_date'] ?? '')) ?>"><?= adminH($date) ?></time> &middot; <?= adminH($category) ?></small>
                        </td>
                        <td data-label="Importance">
                            <?php if ($importance === 'high'): ?>
                                <span class="admin-badge admin-badge-danger">High</span>
                            <?php elseif ($importance === 'medium'): ?>
                                <span class="admin-badge admin-badge-warning">Medium</span>
                            <?php else: ?>
                                <span class="admin-badge admin-badge-info">Low</span>
                            <?php endif; ?>
                        </td>
                        <td data-label="Mastodon" class="updates-sync"><?= $syncCell($update, 'mastodon', 'Mastodon') ?></td>
                        <td data-label="Bluesky" class="updates-sync"><?= $syncCell($update, 'bluesky', 'Bluesky') ?></td>
                        <td class="admin-cell-actions" data-label="">
                            <div class="admin-action-buttons">
                                <a href="<?= adminH(FULL_BASE_PATH . 'admin/updates/edit?id=' . $id) ?>" class="admin-btn admin-btn-secondary admin-btn-sm" aria-label="Edit <?= adminH($title) ?>"><i class="bi bi-pencil" aria-hidden="true"></i><span>Edit</span></a>
                                <?= adminDeleteForm(FULL_BASE_PATH . 'admin/updates', ['delete' => $id], 'update "' . $title . '"') ?>
                            </div>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
    <div class="admin-pagination-wrap"><?= renderPagination($currentPage, $totalPages, FULL_BASE_PATH . 'admin/updates') ?></div>
<?php else: ?>
    <?= adminEmptyState('clock-history', 'No updates yet.', FULL_BASE_PATH . 'admin/updates/create', 'Create your first update') ?>
<?php endif; ?>

<?php include __DIR__ . '/../includes/footer.php'; ?>
