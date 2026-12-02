<?php
require_once __DIR__ . '/../../../config/setPath.php';

require_once __DIR__ . '/../../../global.php';
verifyAdminAction();
require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../includes/csrf.php';
require_once __DIR__ . '/../../../models/Portfolio.php';
require_once __DIR__ . '/../includes/pagination.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$portfolio = new Portfolio();

// Delete: POST with CSRF, then back to the list with a flash.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['delete']) && is_numeric($_POST['delete'])) {
    if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
        adminFlash('error', 'Your security token expired. Reload the page and try again.');
    } elseif ($portfolio->deleteProject((int)$_POST['delete'])) {
        adminFlash('success', 'Project deleted.');
    } else {
        adminFlash('error', 'The project could not be deleted.');
    }
    header('Location: ' . FULL_BASE_PATH . 'admin/portfolio', true, 303);
    exit;
}

// Pagination settings
$itemsPerPage = 10;
$currentPage = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$offset = ($currentPage - 1) * $itemsPerPage;

// Get paginated projects
$projects = $portfolio->getPaginatedProjects($offset, $itemsPerPage);
$totalProjects = $portfolio->getTotalProjects();
$totalPages = ceil($totalProjects / $itemsPerPage);
$page = 'portfolio';
$pageTitle = 'Portfolio Projects';
$actionButton = '<a href="' . adminH(FULL_BASE_PATH . 'admin/portfolio/create') . '" class="admin-btn admin-btn-primary"><i class="bi bi-plus-lg" aria-hidden="true"></i>New project</a>';
include __DIR__ . '/../includes/header.php';
adminRenderFlash();
?>

<?php if (!$projects): ?>
    <?= adminEmptyState('briefcase', 'No portfolio projects yet.', FULL_BASE_PATH . 'admin/portfolio/create', 'Add the first project') ?>
<?php else: ?>
    <div class="admin-list">
        <table class="admin-table admin-table-stack">
            <thead>
                <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Category</th>
                    <th scope="col">Technologies</th>
                    <th scope="col">Completed</th>
                    <th scope="col">Featured</th>
                    <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($projects as $project):
                    $projectId = (int)$project['id'];
                    $description = (string)($project['description'] ?? '');
                    $techList = array_filter(array_map('trim', explode(',', (string)($project['technologies'] ?? ''))));
                    $completed = !empty($project['completion_date']) ? strtotime((string)$project['completion_date']) : false;
                    ?>
                    <tr>
                        <td class="admin-cell-title">
                            <strong><?= adminH($project['title'] ?? '') ?></strong>
                            <?php if ($description !== ''): ?>
                                <small><?= adminH(mb_strimwidth($description, 0, 120, '…', 'UTF-8')) ?></small>
                            <?php endif; ?>
                        </td>
                        <td data-label="Category">
                            <?php if (!empty($project['category'])): ?>
                                <span class="admin-badge admin-badge-info"><?= adminH($project['category']) ?></span>
                            <?php else: ?>
                                <span class="admin-text-muted">None</span>
                            <?php endif; ?>
                        </td>
                        <td data-label="Technologies">
                            <?php if ($techList): ?>
                                <span class="portfolio-admin-tags"><?php foreach ($techList as $tech): ?><span class="admin-badge"><?= adminH($tech) ?></span><?php endforeach; ?></span>
                            <?php else: ?>
                                <span class="admin-text-muted">None listed</span>
                            <?php endif; ?>
                        </td>
                        <td class="admin-nowrap" data-label="Completed"><?= $completed ? adminH(date('M d, Y', $completed)) : 'No date' ?></td>
                        <td data-label="Featured">
                            <?php if (!empty($project['featured'])): ?>
                                <span class="admin-badge admin-badge-info">Featured</span>
                            <?php else: ?>
                                <span class="admin-text-muted">Regular</span>
                            <?php endif; ?>
                        </td>
                        <td class="admin-cell-actions">
                            <div class="admin-action-buttons">
                                <a href="<?= adminH(FULL_BASE_PATH . 'admin/portfolio/edit?id=' . $projectId) ?>" class="admin-btn admin-btn-sm">
                                    <i class="bi bi-pencil" aria-hidden="true"></i>Edit<span class="visually-hidden">: <?= adminH($project['title'] ?? '') ?></span>
                                </a>
                                <?= adminDeleteForm(FULL_BASE_PATH . 'admin/portfolio', ['delete' => $projectId], '“' . ($project['title'] ?? 'this project') . '”') ?>
                            </div>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>

    <div class="admin-pagination-wrap">
        <?= renderPagination($currentPage, $totalPages, FULL_BASE_PATH . 'admin/portfolio') ?>
    </div>
<?php endif; ?>

<?php include __DIR__ . '/../includes/footer.php'; ?>
