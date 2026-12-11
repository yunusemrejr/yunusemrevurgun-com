<?php

require_once dirname(__DIR__, 2) . '/config/setPath.php';

if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

require_once __DIR__ . '/../../models/Auth.php';
require_once __DIR__ . '/../../models/Database.php';
require_once __DIR__ . '/../../models/Blog.php';
require_once __DIR__ . '/../../models/Updates.php';
require_once __DIR__ . '/../../models/Rmrp.php';
require_once __DIR__ . '/../../models/Gallery.php';
require_once __DIR__ . '/../../models/Portfolio.php';
require_once __DIR__ . '/../../models/Music.php';
require_once __DIR__ . '/../../models/Videos.php';
require_once __DIR__ . '/../../models/Downloads.php';
require_once __DIR__ . '/../../models/Slop.php';
require_once __DIR__ . '/../../models/Papers.php';
require_once __DIR__ . '/../../models/Socials.php';
require_once __DIR__ . '/../../models/Travel.php';
require_once __DIR__ . '/../../models/Tracker.php';
require_once __DIR__ . '/../../models/Settings.php';
require_once __DIR__ . '/../../models/Contact.php';
Auth::checkLogin();

$h = static fn($v): string => htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8');
$n = static fn($v): string => number_format((int)$v);
$plural = static fn(int $count, string $one, string $many): string => $count === 1 ? $one : $many;
// A model that cannot answer (a missing table, say) must not take the whole dashboard down.
$safe = static function (callable $fn, $fallback = 0) {
    try {
        return $fn();
    } catch (Throwable $e) {
        error_log('Admin dashboard: ' . $e->getMessage());
        return $fallback;
    }
};

$blog = new Blog();
$updates = new Updates();
$gallery = new Gallery();
$portfolio = new Portfolio();
$music = new Music();
$videos = new Videos();

// ---- 1. Needs attention
$newMessages = $safe(function () {
    $count = 0;
    foreach ((new Contact())->getAllMessages() as $message) {
        if (($message['status'] ?? 'new') === 'new') {
            $count++;
        }
    }
    return $count;
});
$totalPosts = (int)$blog->getTotalPosts();
$draftPosts = max(0, $totalPosts - (int)$blog->getTotalPublishedPosts());

// Updates whose post to Mastodon or Bluesky failed. Counted from the full list until the model has a counting method.
$failedMastodon = 0;
$failedBluesky = 0;
$failedUpdates = 0;
$safe(function () use ($updates, &$failedMastodon, &$failedBluesky, &$failedUpdates) {
    $total = (int)$updates->getTotalUpdates();
    for ($offset = 0; $offset < $total && $offset < 2000; $offset += 100) {
        foreach ($updates->getPaginatedUpdates($offset, 100) as $row) {
            $m = ($row['mastodon_sync_status'] ?? '') === 'failed';
            $b = ($row['bluesky_sync_status'] ?? '') === 'failed';
            $failedMastodon += $m ? 1 : 0;
            $failedBluesky += $b ? 1 : 0;
            $failedUpdates += ($m || $b) ? 1 : 0;
        }
    }
    return null;
}, null);
$lockdown = (bool)$safe(fn() => (new Settings())->isLockdownModeEnabled(), false);

$attention = [];
if ($newMessages > 0) {
    $attention[] = ['num' => $n($newMessages), 'icon' => null, 'what' => $plural($newMessages, 'New message', 'New messages'), 'detail' => '', 'href' => 'admin/messages', 'link' => 'Open inbox'];
}
if ($draftPosts > 0) {
    $attention[] = ['num' => $n($draftPosts), 'icon' => null, 'what' => $plural($draftPosts, 'Blog draft', 'Blog drafts'), 'detail' => 'Not published yet', 'href' => 'admin/blog', 'link' => 'Open blog'];
}
if ($failedUpdates > 0) {
    $parts = [];
    if ($failedMastodon > 0) { $parts[] = 'Mastodon ' . $failedMastodon; }
    if ($failedBluesky > 0) { $parts[] = 'Bluesky ' . $failedBluesky; }
    $attention[] = ['num' => $n($failedUpdates), 'icon' => null, 'what' => $plural($failedUpdates, 'Update failed to post', 'Updates failed to post'), 'detail' => implode(', ', $parts), 'href' => 'admin/updates', 'link' => 'Open updates'];
}
if ($lockdown) {
    $attention[] = ['num' => '', 'icon' => 'lock', 'what' => 'Lockdown mode is on', 'detail' => 'Visitors see the lockdown page', 'href' => 'admin/settings', 'link' => 'Open settings'];
}

// ---- 2. Content, grouped like the sidebar
$countGroups = [
    'Writing' => [
        ['Blog posts', $totalPosts, $draftPosts > 0 ? $n($draftPosts) . ' ' . $plural($draftPosts, 'draft', 'drafts') : '', 'admin/blog'],
        ['Updates', (int)$updates->getTotalUpdates(), '', 'admin/updates'],
        ['Memories', (int)(new Rmrp())->getTotalMemories(), '', 'admin/rmrp'],
    ],
    'Work' => [
        ['Projects', (int)$portfolio->getTotalProjects(), '', 'admin/portfolio'],
        ['Downloads', (int)(new Downloads())->getTotalDownloads(), '', 'admin/downloads'],
        ['Slop', (int)(new Slop())->getTotalSlops(), '', 'admin/slop'],
        ['Papers', (int)(new Papers())->getTotalPapers(), '', 'admin/papers'],
    ],
    'Media' => [
        ['Gallery images', (int)$gallery->getTotalActiveImages(), ($a = (int)$gallery->getTotalArchivedImages()) > 0 ? $n($a) . ' archived' : '', 'admin/gallery'],
        ['Travel locations', (int)$safe(fn() => (new Travel())->getTotalLocations()), '', 'admin/travel'],
        ['Music tracks', (int)$music->getTotalActiveTracks(), ($a = (int)$music->getTotalArchivedTracks()) > 0 ? $n($a) . ' archived' : '', 'admin/music'],
        ['Videos', (int)$videos->getTotalActiveVideos(), ($a = (int)$videos->getTotalArchivedVideos()) > 0 ? $n($a) . ' archived' : '', 'admin/videos'],
    ],
    'Site' => [
        ['Socials', (int)(new Socials())->getTotal(), '', 'admin/socials'],
        ['Tracker codes', (int)$safe(fn() => count((new Tracker())->getAllTrackerCodes())), '', 'admin/tracker-codes'],
    ],
];

// ---- 3. Latest eight across blog, updates, gallery and projects
$recent = [];
foreach ($blog->getRecentPosts(8) as $row) {
    $recent[] = ['kind' => 'Blog', 'title' => $row['title'] ?? '', 'at' => $row['created_at'] ?? '', 'draft' => ($row['status'] ?? '') !== 'published', 'href' => 'admin/blog/edit?id=' . (int)$row['id']];
}
foreach ($updates->getUpdates(8) as $row) {
    $recent[] = ['kind' => 'Update', 'title' => $row['title'] ?? '', 'at' => $row['update_date'] ?? '', 'draft' => false, 'href' => 'admin/updates/edit?id=' . (int)$row['id']];
}
foreach ($gallery->getRecentImages(8) as $row) {
    $recent[] = ['kind' => 'Gallery', 'title' => $row['title'] ?? '', 'at' => $row['uploaded_at'] ?? '', 'draft' => false, 'href' => 'admin/gallery'];
}
foreach ($portfolio->getRecentProjects(8) as $row) {
    $recent[] = ['kind' => 'Project', 'title' => $row['title'] ?? '', 'at' => $row['created_at'] ?? '', 'draft' => false, 'href' => 'admin/portfolio/edit?id=' . (int)$row['id']];
}
foreach ($recent as &$item) {
    $item['ts'] = $item['at'] !== '' ? (int)strtotime((string)$item['at']) : 0;
}
unset($item);
usort($recent, static fn($a, $b) => $b['ts'] <=> $a['ts']);
$recent = array_slice($recent, 0, 8);

// ---- 4. System
$dbDriver = (string)$safe(fn() => Database::getInstance()->getConnection()->getAttribute(PDO::ATTR_DRIVER_NAME), '');
$dbLabel = ['sqlite' => 'SQLite', 'mysql' => 'MySQL'][$dbDriver] ?? ($dbDriver !== '' ? $dbDriver : 'unknown');
$systemRows = [
    ['id' => 'sitemap', 'name' => 'Sitemap', 'button' => 'Regenerate sitemap', 'post' => 'api/admin/regenerate-sitemap.php', 'confirm' => ''],
    ['id' => 'mastodon', 'name' => 'Mastodon', 'button' => 'Test Mastodon', 'post' => 'api/admin/mastodon/test.php', 'confirm' => 'This publishes a test post on your Mastodon account.'],
    ['id' => 'bluesky', 'name' => 'Bluesky', 'button' => 'Test Bluesky', 'post' => 'api/admin/bluesky/test.php', 'confirm' => 'This publishes a test post on your Bluesky account.'],
];

$page = 'dashboard';
$pageTitle = 'Dashboard';

include __DIR__ . '/includes/header.php';
?>

<div class="dash">

    <section class="dash-block" data-sk="box" aria-labelledby="dash-attention">
        <div class="dash-head"><h2 class="dash-title" id="dash-attention">Needs attention</h2></div>
        <?php if ($attention): ?>
            <ul class="attn-list">
                <?php foreach ($attention as $row): ?>
                    <li class="attn-row">
                        <span class="attn-num" aria-hidden="<?= $row['icon'] ? 'true' : 'false' ?>"><?php if ($row['icon']): ?><i class="bi bi-<?= $h($row['icon']) ?>"></i><?php else: ?><?= $h($row['num']) ?><?php endif; ?></span>
                        <p class="attn-what"><?php if ($row['icon'] === null): ?><span class="visually-hidden"><?= $h($row['num']) ?> </span><?php endif; ?><?= $h($row['what']) ?><?php if ($row['detail'] !== ''): ?><span class="attn-detail"><?= $h($row['detail']) ?></span><?php endif; ?></p>
                        <a class="admin-btn admin-btn-secondary admin-btn-sm" href="<?= FULL_BASE_PATH . $h($row['href']) ?>"><?= $h($row['link']) ?></a>
                    </li>
                <?php endforeach; ?>
            </ul>
        <?php else: ?>
            <p class="attn-clear"><i class="bi bi-check2-circle" aria-hidden="true"></i>Nothing is waiting.</p>
        <?php endif; ?>
    </section>

    <div class="dash-split">
        <section class="dash-block" data-sk="box" aria-labelledby="dash-content">
            <div class="dash-head"><h2 class="dash-title" id="dash-content">Content</h2></div>
            <div class="count-groups">
                <?php foreach ($countGroups as $groupLabel => $rows): ?>
                    <div class="count-group">
                        <p class="count-label"><?= $h($groupLabel) ?></p>
                        <ul class="count-list">
                            <?php foreach ($rows as [$label, $total, $sub, $href]): ?>
                                <li>
                                    <a class="count-row" href="<?= FULL_BASE_PATH . $h($href) ?>">
                                        <span><?= $h($label) ?></span>
                                        <span class="count-value"><?php if ($sub !== ''): ?><span class="count-sub"><?= $h($sub) ?></span><?php endif; ?><span class="count-num"><?= $n($total) ?></span></span>
                                    </a>
                                </li>
                            <?php endforeach; ?>
                        </ul>
                    </div>
                <?php endforeach; ?>
            </div>
        </section>

        <section class="dash-block" data-sk="box" aria-labelledby="dash-recent">
            <div class="dash-head"><h2 class="dash-title" id="dash-recent">Recent</h2></div>
            <?php if ($recent): ?>
                <ul class="rec-list">
                    <?php foreach ($recent as $item): ?>
                        <li class="rec-row">
                            <span class="rec-kind"><?= $h($item['kind']) ?></span>
                            <span class="rec-title"><?= $h($item['title'] !== '' ? $item['title'] : 'Untitled') ?><?php if ($item['draft']): ?><span class="rec-draft">Draft</span><?php endif; ?></span>
                            <time class="rec-date"<?= $item['ts'] ? ' datetime="' . $h(date('Y-m-d', $item['ts'])) . '"' : '' ?>><?= $item['ts'] ? $h(date('M j, Y', $item['ts'])) : '' ?></time>
                            <a class="rec-edit" href="<?= FULL_BASE_PATH . $h($item['href']) ?>" aria-label="Edit <?= $h($item['title'] !== '' ? $item['title'] : 'untitled ' . strtolower($item['kind'])) ?>">Edit</a>
                        </li>
                    <?php endforeach; ?>
                </ul>
            <?php else: ?>
                <div class="admin-empty-state"><p>Nothing has been published yet.</p></div>
            <?php endif; ?>
        </section>
    </div>

    <section class="dash-block" data-sk="box" aria-labelledby="dash-system">
        <div class="dash-head"><h2 class="dash-title" id="dash-system">System</h2></div>
        <ul class="sys-list">
            <?php foreach ($systemRows as $row): ?>
                <li class="sys-row">
                    <p class="sys-name"><?= $h($row['name']) ?></p>
                    <p class="sys-result" id="sys-result-<?= $h($row['id']) ?>" role="status" aria-live="polite"></p>
                    <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm"
                            data-admin-post="<?= $h($row['post']) ?>" data-admin-result="#sys-result-<?= $h($row['id']) ?>"<?php if ($row['confirm'] !== ''): ?>
                            data-admin-confirm="<?= $h($row['confirm']) ?>" data-admin-confirm-title="<?= $h($row['button']) ?>" data-admin-confirm-label="Post test"<?php endif; ?>><?= $h($row['button']) ?></button>
                </li>
            <?php endforeach; ?>
            <li class="sys-row">
                <p class="sys-name">Export</p>
                <p class="sys-result">Zip of content, images and settings.</p>
                <a class="admin-btn admin-btn-secondary admin-btn-sm" href="<?= FULL_BASE_PATH ?>api/admin/export.php" download><i class="bi bi-download" aria-hidden="true"></i>Download export</a>
            </li>
        </ul>
        <p class="sys-foot">PHP <?= $h(PHP_VERSION) ?> &middot; <?= $h($dbLabel) ?></p>
    </section>

</div>

<?php
include __DIR__ . '/includes/footer.php';
?>
