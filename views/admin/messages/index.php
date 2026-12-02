<?php
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../includes/csrf.php';
require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Contact.php';
require_once __DIR__ . '/../includes/pagination.php';
Auth::checkLogin();

$contact = new Contact();
$statusLabels = ['new' => 'New', 'read' => 'Read', 'replied' => 'Replied'];
$notices = ['read' => 'Marked as read.', 'replied' => 'Marked as replied.'];
$perPage = 20;

$filter = (($_GET['filter'] ?? 'new') === 'all') ? 'all' : 'new';

// Mark read / mark replied. The router checks the CSRF token on every admin POST; this checks it again
// so the page stays safe if it is ever served another way. Redirect afterwards so a reload never resends.
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
        http_response_code(403);
        exit('Security token expired. Reload the page before trying again.');
    }
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    $action = $_POST['action'] ?? '';
    $returnFilter = (($_POST['filter'] ?? 'new') === 'all') ? 'all' : 'new';
    $done = '';
    if ($id !== false && $id > 0) {
        if ($action === 'mark_read' && $contact->markAsRead($id)) {
            $done = 'read';
        } elseif ($action === 'mark_replied' && $contact->markAsReplied($id)) {
            $done = 'replied';
        }
    }
    header('Location: ' . FULL_BASE_PATH . 'admin/messages?filter=' . $returnFilter . ($done !== '' ? '&done=' . $done : ''), true, 303);
    exit;
}

$all = $contact->getAllMessages();
$newTotal = 0;
foreach ($all as $row) {
    if (($row['status'] ?? 'new') === 'new') {
        $newTotal++;
    }
}
$shown = $filter === 'all' ? $all : array_values(array_filter($all, static fn($row) => ($row['status'] ?? 'new') === 'new'));
$totalPages = max(1, (int)ceil(count($shown) / $perPage));
$currentPage = min($totalPages, max(1, (int)($_GET['page'] ?? 1)));
$shown = array_slice($shown, ($currentPage - 1) * $perPage, $perPage);

$notice = $notices[$_GET['done'] ?? ''] ?? '';
$h = static fn($v): string => htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8');
$formatDate = static function ($value, string $format): string {
    $ts = strtotime((string)$value);
    return $ts ? date($format, $ts) : '';
};

$page = 'messages';
$pageTitle = 'Messages';

include __DIR__ . '/../includes/header.php';
?>

<?php if ($notice !== ''): ?>
    <div class="admin-alert admin-alert-success" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i><?= $h($notice) ?></div>
<?php endif; ?>

<div class="msg-bar">
    <nav class="msg-filter" aria-label="Show">
        <a class="msg-filter-link" href="<?= FULL_BASE_PATH ?>admin/messages?filter=new"<?= $filter === 'new' ? ' aria-current="true"' : '' ?>>New <span class="msg-n"><?= $newTotal ?></span></a>
        <a class="msg-filter-link" href="<?= FULL_BASE_PATH ?>admin/messages?filter=all"<?= $filter === 'all' ? ' aria-current="true"' : '' ?>>All <span class="msg-n"><?= count($all) ?></span></a>
    </nav>
</div>

<?php if (!$shown): ?>
    <div class="admin-card">
        <div class="admin-empty-state">
            <i class="bi bi-inbox" aria-hidden="true"></i>
            <p><?= $filter === 'new' && count($all) > 0 ? 'No new messages.' : 'No messages yet.' ?></p>
            <?php if ($filter === 'new' && count($all) > 0): ?>
                <p><a href="<?= FULL_BASE_PATH ?>admin/messages?filter=all">Show all messages</a></p>
            <?php endif; ?>
        </div>
    </div>
<?php else: ?>
    <ul class="msg-list">
        <?php foreach ($shown as $row):
            $status = isset($statusLabels[$row['status'] ?? '']) ? $row['status'] : 'new';
            $email = (filter_var($row['email'] ?? '', FILTER_VALIDATE_EMAIL) && preg_match('/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/', $row['email'])) ? $row['email'] : '';
            $subject = (string)($row['subject'] ?? '');
            $replyHref = $email !== '' ? 'mailto:' . $email . '?subject=' . rawurlencode('Re: ' . $subject) : '';
            $rowId = (int)$row['id'];
            ?>
            <li class="msg<?= $status === 'new' ? ' is-new' : '' ?>" id="message-<?= $rowId ?>">
                <details>
                    <summary>
                        <span class="msg-from"><span><?= $h($row['name'] ?? '') ?></span><small><?= $h($row['email'] ?? '') ?></small></span>
                        <span class="msg-subject"><?= $h($subject) ?></span>
                        <time class="msg-date" datetime="<?= $h($formatDate($row['created_at'] ?? '', 'Y-m-d\TH:i')) ?>"><?= $h($formatDate($row['created_at'] ?? '', 'M j, Y')) ?></time>
                        <span class="msg-state is-<?= $status ?>"><?= $statusLabels[$status] ?></span>
                        <i class="bi bi-chevron-down msg-chev" aria-hidden="true"></i>
                    </summary>
                    <div class="msg-body">
                        <p class="msg-meta"><strong><?= $h($row['name'] ?? '') ?></strong> &middot; <?= $h($row['email'] ?? '') ?> &middot; <?= $h($formatDate($row['created_at'] ?? '', 'M j, Y, H:i')) ?></p>
                        <p class="msg-text"><?= $h($row['message'] ?? '') ?></p>
                        <div class="msg-actions">
                            <?php if ($replyHref !== ''): ?>
                                <a class="admin-btn admin-btn-primary admin-btn-sm" href="<?= $h($replyHref) ?>"><i class="bi bi-reply" aria-hidden="true"></i>Reply</a>
                            <?php endif; ?>
                            <?php foreach (['read' => ['mark_read', 'Mark read', 'check2'], 'replied' => ['mark_replied', 'Mark replied', 'check2-all']] as $target => [$action, $label, $icon]):
                                if ($status === $target || ($status === 'replied' && $target === 'read')) { continue; } ?>
                                <form method="post" action="<?= FULL_BASE_PATH ?>admin/messages">
                                    <input type="hidden" name="csrf_token" value="<?= $h($_SESSION['csrf_token'] ?? '') ?>">
                                    <input type="hidden" name="id" value="<?= $rowId ?>">
                                    <input type="hidden" name="action" value="<?= $action ?>">
                                    <input type="hidden" name="filter" value="<?= $filter ?>">
                                    <button type="submit" class="admin-btn admin-btn-secondary admin-btn-sm"><i class="bi bi-<?= $icon ?>" aria-hidden="true"></i><?= $label ?></button>
                                </form>
                            <?php endforeach; ?>
                        </div>
                    </div>
                </details>
            </li>
        <?php endforeach; ?>
    </ul>
    <?= renderPagination($currentPage, $totalPages, FULL_BASE_PATH . 'admin/messages?filter=' . $filter) ?>
<?php endif; ?>

<?php include __DIR__ . '/../includes/footer.php'; ?>
