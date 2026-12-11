<?php
require_once dirname(__DIR__, 3) . '/config/setPath.php';

if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (!isset($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

$page = $page ?? '';
$pageTitle = $pageTitle ?? 'Dashboard';

// The shell prints the one <h1> (the page title) in the top bar. A page header
// that still carries its own <h1> keeps its other parts and loses that heading.
if (isset($pageHeader)) {
    $pageHeader = preg_replace('#<h1\b[^>]*>.*?</h1>#is', '', (string)$pageHeader);
}

// New messages for the sidebar count. The inbox is optional: a failure here must never block a page.
$adminNewMessages = 0;
try {
    require_once dirname(__DIR__, 3) . '/models/Contact.php';
    foreach ((new Contact())->getAllMessages() as $adminMessage) {
        if (($adminMessage['status'] ?? 'new') === 'new') {
            $adminNewMessages++;
        }
    }
} catch (Throwable $e) {
    $adminNewMessages = 0;
}

$adminBase = FULL_BASE_PATH;
$adminNavGroups = [
    ['label' => null, 'items' => [
        ['id' => 'dashboard', 'label' => 'Dashboard', 'icon' => 'speedometer2', 'href' => $adminBase . 'admin/dashboard'],
        ['id' => 'messages', 'label' => 'Messages', 'icon' => 'inbox', 'href' => $adminBase . 'admin/messages', 'count' => $adminNewMessages],
    ]],
    ['label' => 'Writing', 'items' => [
        ['id' => 'blog', 'label' => 'Blog', 'icon' => 'journal-text', 'href' => $adminBase . 'admin/blog'],
        ['id' => 'updates', 'label' => 'Updates', 'icon' => 'clock-history', 'href' => $adminBase . 'admin/updates'],
        ['id' => 'rmrp', 'label' => 'RMRP', 'icon' => 'dice-5', 'href' => $adminBase . 'admin/rmrp'],
    ]],
    ['label' => 'Work', 'items' => [
        ['id' => 'portfolio', 'label' => 'Portfolio', 'icon' => 'briefcase', 'href' => $adminBase . 'admin/portfolio'],
        ['id' => 'downloads', 'label' => 'Downloads', 'icon' => 'box-arrow-down', 'href' => $adminBase . 'admin/downloads'],
        ['id' => 'slop', 'label' => 'Slop', 'icon' => 'box', 'href' => $adminBase . 'admin/slop'],
        ['id' => 'papers', 'label' => 'Papers', 'icon' => 'file-earmark-pdf', 'href' => $adminBase . 'admin/papers'],
    ]],
    ['label' => 'Media', 'items' => [
        ['id' => 'gallery', 'label' => 'Gallery', 'icon' => 'images', 'href' => $adminBase . 'admin/gallery'],
        ['id' => 'travel', 'label' => 'Travel', 'icon' => 'geo-alt', 'href' => $adminBase . 'admin/travel'],
        ['id' => 'music', 'label' => 'Music', 'icon' => 'music-note-beamed', 'href' => $adminBase . 'admin/music'],
        ['id' => 'videos', 'label' => 'Videos', 'icon' => 'camera-reels', 'href' => $adminBase . 'admin/videos'],
    ]],
    ['label' => 'Site', 'items' => [
        ['id' => 'socials', 'label' => 'Socials', 'icon' => 'share', 'href' => $adminBase . 'admin/socials'],
        ['id' => 'tracker-codes', 'label' => 'Tracker codes', 'icon' => 'code-slash', 'href' => $adminBase . 'admin/tracker-codes'],
        ['id' => 'settings', 'label' => 'Settings', 'icon' => 'sliders', 'href' => $adminBase . 'admin/settings'],
    ]],
];
$adminNewMenu = [
    ['label' => 'Blog post', 'icon' => 'journal-text', 'href' => $adminBase . 'admin/blog/create'],
    ['label' => 'Update', 'icon' => 'clock-history', 'href' => $adminBase . 'admin/updates/create'],
    ['label' => 'Memory', 'icon' => 'dice-5', 'href' => $adminBase . 'admin/rmrp/create'],
    ['label' => 'Project', 'icon' => 'briefcase', 'href' => $adminBase . 'admin/portfolio/create'],
];

$adminAsset = static fn(string $rel): string => $adminBase . $rel . '?v=' . (@filemtime(dirname(__DIR__, 3) . '/' . $rel) ?: '1');
$adminCss = static function (string $file) use ($adminAsset): string {
    return '<link rel="stylesheet" href="' . $adminAsset('assets/css/' . $file) . '">' . "\n    ";
};
$adminSectionCss = [
    'admin-blog.css' => ['blog', 'blog-create', 'blog-edit'],
    'admin-gallery.css' => ['gallery', 'music', 'videos', 'slop', 'papers'],
    'admin-portfolio.css' => ['portfolio', 'portfolio-create', 'portfolio-edit'],
    'admin-settings.css' => ['settings'],
    'admin-updates.css' => ['updates', 'updates-create', 'updates-edit'],
    'admin-rmrp.css' => ['rmrp', 'rmrp-create', 'rmrp-edit'],
    'admin-tracker-codes.css' => ['tracker-codes', 'tracker-codes-create', 'tracker-codes-edit'],
    'admin-travel.css' => ['travel'],
    'admin-downloads.css' => ['downloads'],
    'admin-socials.css' => ['socials'],
    'admin-papers.css' => ['papers'],
];
$faviconUrl = $adminAsset('assets/images/favicon.svg');
$touchIconUrl = $adminAsset('assets/images/apple-touch-icon.png');
$adminHeading = htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="en" data-light="day">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#142019">
    <meta name="csrf-token" content="<?php echo htmlspecialchars($_SESSION['csrf_token']); ?>">
    <meta name="robots" content="noindex, nofollow">
    <title><?php echo $adminHeading; ?> | Admin | Yunus Emre Vurgun</title>

    <link rel="icon" type="image/svg+xml" href="<?php echo $faviconUrl; ?>">
    <link rel="icon" type="image/png" sizes="32x32" href="<?php echo $adminAsset('assets/images/favicon-32.png'); ?>">
    <link rel="shortcut icon" href="<?php echo $adminAsset('assets/images/favicon.ico'); ?>">
    <link rel="apple-touch-icon" href="<?php echo $touchIconUrl; ?>">

    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-T3c6CoIi6uLrA9TneNEoa7RxnatzjcDSCmG1MXxSR1GAsXEV/Dwwykc2MPK8M2HN" crossorigin="anonymous">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" integrity="sha384-tViUnnbYAV00FLIhhi3v/dWt3Jxw4gZQcNoSCxCIFNJVCx7/D55/wXsrNIRANwdD" crossorigin="anonymous">

    <link rel="stylesheet" href="<?php echo $adminAsset('assets/css/variables.css'); ?>">
    <link rel="stylesheet" href="<?php echo $adminAsset('assets/css/base.css'); ?>">
    <?php
    echo $adminCss('admin.css');
    echo $adminCss('admin-search.css');
    foreach ($adminSectionCss as $sectionFile => $sectionPages) {
        if (in_array($page, $sectionPages, true)) {
            echo $adminCss($sectionFile);
        }
    }
    echo $adminCss('admin-space.css');
    echo $adminCss('admin-lists.css');
    ?>
    <script>
        window.FULL_BASE_PATH = <?php echo json_encode(FULL_BASE_PATH); ?>;
    </script>
</head>
<body class="admin-container">
<?php include __DIR__ . '/../../includes/sketch-defs.svg.php'; ?>
    <a class="admin-skip-link" href="#main-content">Skip to content</a>

    <aside class="admin-side" id="adminSide" aria-label="Admin">
        <div class="admin-side-head">
            <a class="admin-side-brand" href="<?php echo $adminBase; ?>admin/dashboard">
                <img src="<?php echo $adminBase; ?>assets/images/brand/logo-mark.svg" width="30" height="30" alt="">
                <span>Yunus Emre</span>
            </a>
            <button class="admin-side-close" type="button" data-admin-drawer-close aria-label="Close menu"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <nav class="admin-side-nav" aria-label="Admin sections">
            <?php foreach ($adminNavGroups as $groupIndex => $group): ?>
                <div class="admin-side-group">
                    <?php if ($group['label'] !== null): ?>
                        <p class="admin-side-label" id="adminNavGroup<?php echo $groupIndex; ?>"><?php echo htmlspecialchars($group['label']); ?></p>
                    <?php endif; ?>
                    <ul<?php echo $group['label'] !== null ? ' aria-labelledby="adminNavGroup' . $groupIndex . '"' : ''; ?>>
                        <?php foreach ($group['items'] as $item):
                            $isCurrent = $page === $item['id'] || str_starts_with($page, $item['id'] . '-');
                            $count = (int)($item['count'] ?? 0);
                            ?>
                            <li>
                                <a class="admin-side-link" href="<?php echo htmlspecialchars($item['href']); ?>"<?php echo $isCurrent ? ' aria-current="page"' : ''; ?>>
                                    <i class="bi bi-<?php echo $item['icon']; ?>" aria-hidden="true"></i>
                                    <span><?php echo htmlspecialchars($item['label']); ?></span>
                                    <?php if ($count > 0): ?>
                                        <span class="admin-side-count"><?php echo $count; ?><span class="visually-hidden"> new</span></span>
                                    <?php endif; ?>
                                </a>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                </div>
            <?php endforeach; ?>
        </nav>
        <div class="admin-side-foot">
            <ul>
                <li><a class="admin-side-link" href="<?php echo $adminBase; ?>" target="_blank" rel="noopener noreferrer"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i><span>View site</span></a></li>
                <li><a class="admin-side-link" href="<?php echo $adminBase; ?>api/admin/export.php" download><i class="bi bi-download" aria-hidden="true"></i><span>Export</span></a></li>
                <li>
                    <form method="post" action="<?php echo $adminBase; ?>admin/logout">
                        <input type="hidden" name="csrf_token" value="<?php echo htmlspecialchars($_SESSION['csrf_token']); ?>">
                        <button class="admin-side-link" type="submit"><i class="bi bi-box-arrow-right" aria-hidden="true"></i><span>Sign out</span></button>
                    </form>
                </li>
            </ul>
        </div>
    </aside>
    <div class="admin-scrim" data-admin-drawer-close></div>

    <div class="admin-shell">
        <header class="admin-top" id="adminTop">
            <button class="admin-top-menu" type="button" data-admin-drawer-open aria-controls="adminSide" aria-expanded="false" aria-label="Open menu"><i class="bi bi-list" aria-hidden="true"></i></button>
            <h1 class="admin-top-title"><?php echo $adminHeading; ?></h1>
            <?php require __DIR__ . '/header-search.php'; ?>
            <div class="dropdown admin-top-new">
                <button class="admin-btn admin-btn-primary" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="New"><i class="bi bi-plus-lg" aria-hidden="true"></i><span>New</span></button>
                <ul class="dropdown-menu dropdown-menu-end admin-new-menu">
                    <?php foreach ($adminNewMenu as $newItem): ?>
                        <li><a class="dropdown-item" href="<?php echo htmlspecialchars($newItem['href']); ?>"><i class="bi bi-<?php echo $newItem['icon']; ?>" aria-hidden="true"></i><?php echo htmlspecialchars($newItem['label']); ?></a></li>
                    <?php endforeach; ?>
                </ul>
            </div>
        </header>

        <main class="admin-main" id="main-content" tabindex="-1">
            <div class="admin-content">
                <?php if (isset($pageHeader)): echo $pageHeader; elseif (isset($actionButton)): ?>
                <div class="admin-page-header">
                    <div class="admin-page-actions"><?php echo $actionButton; ?></div>
                </div>
                <?php endif; ?>
