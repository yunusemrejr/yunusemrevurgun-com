<?php
require_once __DIR__ . '/../../../config/setPath.php';

require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Gallery.php';
require_once __DIR__ . '/../includes/pagination.php';
Auth::checkLogin();
require_once __DIR__ . '/../partials/helpers.php';

$gallery = new Gallery();

$tab = isset($_GET['tab']) && $_GET['tab'] === 'archived' ? 'archived' : 'active';
$isArchived = $tab === 'archived';

// Pagination settings
$itemsPerPage = 12;
$currentPage = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$offset = ($currentPage - 1) * $itemsPerPage;

// Get images based on tab
if ($isArchived) {
    $images = $gallery->getArchivedImages($offset, $itemsPerPage);
    $totalImages = $gallery->getTotalArchivedImages();
} else {
    $images = $gallery->getActiveImages($offset, $itemsPerPage);
    $totalImages = $gallery->getTotalActiveImages();
}
$totalPages = ceil($totalImages / $itemsPerPage);

// Build base URL for pagination preserving tab
$baseUrl = FULL_BASE_PATH . 'admin/gallery';
if ($isArchived) {
    $baseUrl .= '?tab=archived';
}

// Get all albums for dropdowns
$albums = $gallery->getAllAlbums();
?>
<?php
$page = "gallery";
$pageTitle = "Gallery";
$actionButton = '<button type="button" class="admin-btn admin-btn-primary" id="uploadBtn"><i class="bi bi-cloud-upload" aria-hidden="true"></i>Upload images</button>';
include __DIR__ . '/../includes/header.php';
?>




        <!-- Tabs -->
        <nav class="admin-tabs" aria-label="Image state">
            <a href="<?= FULL_BASE_PATH ?>admin/gallery?tab=active" class="admin-tab <?= !$isArchived ? 'active' : '' ?>"<?= !$isArchived ? ' aria-current="page"' : '' ?>>
                Active
            </a>
            <a href="<?= FULL_BASE_PATH ?>admin/gallery?tab=archived" class="admin-tab <?= $isArchived ? 'active' : '' ?>"<?= $isArchived ? ' aria-current="page"' : '' ?>>
                Archived
            </a>
        </nav>

        <!-- Albums Section (only on active tab) -->
        <?php if (!$isArchived): ?>
        <div class="admin-section">
            <div class="admin-section-header">
                <h2 class="admin-section-title">Albums</h2>
                <button type="button" class="admin-btn admin-btn-primary admin-btn-sm" id="createAlbumBtn">
                    <i class="bi bi-plus-lg" aria-hidden="true"></i>New album
                </button>
            </div>

            <?php if (!empty($albums)): ?>
            <div class="admin-albums-grid">
                <?php foreach ($albums as $album): ?>
                <div class="admin-album-card" data-album-id="<?= (int)$album['id'] ?>">
                    <div class="admin-album-info">
                        <h4 class="admin-album-name"><?= adminH($album['name']) ?></h4>
                        <?php if (!empty($album['description'])): ?>
                        <p class="admin-album-desc"><?= adminH($album['description']) ?></p>
                        <?php endif; ?>
                        <p class="admin-album-meta"><?php $albumCount = (int)$gallery->getTotalImagesInAlbum($album['id']); ?><?= $albumCount ?> <?= $albumCount === 1 ? 'image' : 'images' ?></p>
                    </div>
                    <div class="admin-album-actions">
                        <button class="admin-btn admin-btn-secondary admin-btn-sm" data-action="edit-album" data-id="<?= (int)$album['id'] ?>" data-name="<?= adminH($album['name']) ?>" data-description="<?= adminH($album['description'] ?? '') ?>">
                            <i class="bi bi-pencil" aria-hidden="true"></i>Edit<span class="visually-hidden"> album <?= adminH($album['name']) ?></span>
                        </button>
                        <button class="admin-btn admin-btn-danger admin-btn-sm" data-action="delete-album" data-id="<?= (int)$album['id'] ?>">
                            <i class="bi bi-trash" aria-hidden="true"></i>Delete<span class="visually-hidden"> album <?= adminH($album['name']) ?></span>
                        </button>
                    </div>
                </div>
                <?php endforeach; ?>
            </div>
            <?php else: ?>
            <div class="admin-card"><div class="admin-empty-state">
                <i class="bi bi-folder" aria-hidden="true"></i>
                <p>No albums yet.</p>
                <button type="button" class="admin-btn admin-btn-primary" id="emptyCreateAlbumBtn"><i class="bi bi-plus-lg" aria-hidden="true"></i>Create the first album</button>
            </div></div>
            <?php endif; ?>
        </div>
        <?php endif; ?>

        <!-- Images Section -->
        <div class="admin-section">
            <div class="admin-section-header">
                <h2 class="admin-section-title"><?= $isArchived ? 'Archived Images' : 'All Images' ?></h2>
            </div>

        <?php if (count($images) > 0): ?>
            <div class="admin-gallery-grid">
                <?php foreach ($images as $image): ?>
                    <div class="admin-gallery-item" data-image-id="<?= (int)$image['id'] ?>">
                        <div class="admin-card">
                            <div class="admin-gallery-image-container">
                                <img class="admin-gallery-image" src="<?= adminH(FULL_BASE_PATH . 'uploads/gallery/' . rawurlencode((string)$image['filename'])) ?>" alt="<?= adminH($image['title'] ?? '') ?>" loading="lazy">
                                <div class="admin-gallery-overlay">
                                    <button class="admin-btn <?= $isArchived ? 'admin-btn-warning' : 'admin-btn-secondary' ?>" data-action="<?= $isArchived ? 'restore' : 'archive' ?>" data-id="<?= (int)$image['id'] ?>" aria-label="<?= $isArchived ? 'Restore' : 'Archive' ?> <?= adminH($image['title'] ?? 'image') ?>">
                                        <i class="bi bi-<?= $isArchived ? 'arrow-counterclockwise' : 'archive' ?>" aria-hidden="true"></i>
                                    </button>
                                    <button class="admin-btn admin-btn-danger" data-action="delete" data-id="<?= (int)$image['id'] ?>" aria-label="Delete <?= adminH($image['title'] ?? 'image') ?>">
                                        <i class="bi bi-trash" aria-hidden="true"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="admin-card-body">
                                <h5 class="admin-card-title" data-field="title" data-id="<?= (int)$image['id'] ?>"><?= adminH($image['title'] ?? 'Untitled') ?></h5>
                                <p class="admin-card-text">
                                    <?= adminH(date('M d, Y', strtotime($image['uploaded_at'] ?? 'now'))) ?>
                                </p>
                                <?php if (!$isArchived): ?>
                                <div class="admin-album-select-wrapper">
                                    <label class="admin-form-label admin-form-label-sm" for="albumFor<?= (int)$image['id'] ?>">Album</label>
                                    <select class="admin-form-select admin-album-select" id="albumFor<?= (int)$image['id'] ?>" data-image-id="<?= (int)$image['id'] ?>">
                                        <option value="0" <?= empty($image['album_id']) ? 'selected' : '' ?>>Unassigned</option>
                                        <?php foreach ($albums as $album): ?>
                                        <option value="<?= (int)$album['id'] ?>" <?= ($image['album_id'] == $album['id']) ? 'selected' : '' ?>><?= adminH($album['name']) ?></option>
                                        <?php endforeach; ?>
                                    </select>
                                </div>
                                <?php endif; ?>
                                <div class="admin-gallery-actions">
                                    <button class="admin-btn admin-btn-secondary" data-action="edit" data-id="<?= (int)$image['id'] ?>" data-title="<?= adminH($image['title'] ?? 'Untitled') ?>">
                                        <i class="bi bi-pencil" aria-hidden="true"></i>Edit
                                    </button>
                                    <?php if ($isArchived): ?>
                                        <button class="admin-btn admin-btn-warning" data-action="restore" data-id="<?= (int)$image['id'] ?>">
                                            <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i>Restore
                                        </button>
                                    <?php else: ?>
                                        <button class="admin-btn admin-btn-secondary" data-action="archive" data-id="<?= (int)$image['id'] ?>">
                                            <i class="bi bi-archive" aria-hidden="true"></i>Archive
                                        </button>
                                    <?php endif; ?>
                                    <button class="admin-btn admin-btn-danger" data-action="delete" data-id="<?= (int)$image['id'] ?>">
                                        <i class="bi bi-trash" aria-hidden="true"></i>Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                <?php endforeach; ?>
            </div>

            <div class="admin-pagination-wrap">
                <?php echo renderPagination($currentPage, $totalPages, $baseUrl); ?>
            </div>
        <?php else: ?>
            <div class="admin-card"><div class="admin-empty-state">
                <i class="bi bi-images" aria-hidden="true"></i>
                <?php if ($isArchived): ?>
                <p>No archived images.</p>
                <?php else: ?>
                <p>No active images.</p>
                <button type="button" class="admin-btn admin-btn-primary" id="emptyUploadBtn"><i class="bi bi-cloud-upload" aria-hidden="true"></i>Upload the first image</button>
                <?php endif; ?>
            </div></div>
        <?php endif; ?>
        </div>


<!-- Upload Modal -->
<div class="admin-upload-modal" id="uploadModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="uploadModalTitle">
    <div class="admin-upload-modal-content">
        <div class="admin-modal-header">
            <h5 class="admin-modal-title" id="uploadModalTitle">Upload Images</h5>
            <button type="button" class="admin-btn-close" id="closeUploadModalBtn" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        </div>
        <form id="uploadForm">
        <div class="admin-modal-body">
            <div class="admin-form-group">
                <label for="imageTitle" class="admin-form-label">Image Title (optional)</label>
                <input type="text" class="admin-form-control" id="imageTitle" name="imageTitle" placeholder="Default title" autocomplete="off">
            </div>
            <div class="admin-form-group">
                <label for="albumSelect" class="admin-form-label">Album (optional)</label>
                <select class="admin-form-select" id="albumSelect" name="album_id">
                    <option value="0">Unassigned</option>
                    <?php foreach ($albums as $album): ?>
                    <option value="<?= (int)$album['id'] ?>"><?= adminH($album['name']) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="admin-upload-dropzone" id="dropzone">
                <i class="bi bi-cloud-upload admin-upload-dropzone-icon" aria-hidden="true"></i>
                <p class="admin-upload-dropzone-text">Drag and drop images here or click to browse</p>
                <label for="images" class="visually-hidden">Choose images to upload</label>
                <input type="file" id="images" name="images" multiple accept="image/*" class="admin-upload-input">
            </div>
            <div class="admin-upload-preview" id="uploadPreview"></div>
            <div class="admin-upload-progress" id="uploadProgress">
                <div class="admin-upload-progress-bar" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
                <div class="admin-upload-progress-text" id="uploadProgressText" aria-live="polite"></div>
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelUploadBtn">Cancel</button>
                <button type="button" class="admin-btn admin-btn-primary" id="startUpload">Upload</button>
            </div>
        </div>
        </form>
    </div>
</div>

<!-- Album Modal (Create/Edit) -->
<div class="admin-upload-modal" id="albumModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="albumModalTitle">
    <div class="admin-upload-modal-content">
        <div class="admin-modal-header">
            <h5 class="admin-modal-title" id="albumModalTitle">Create Album</h5>
            <button type="button" class="admin-btn-close" id="closeAlbumModalBtn" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        </div>
        <form id="albumForm">
        <div class="admin-modal-body">
            <input type="hidden" id="albumId" name="albumId" value="">
            <div class="admin-form-group">
                <label for="albumName" class="admin-form-label">Album Name *</label>
                <input type="text" class="admin-form-control" id="albumName" name="albumName" placeholder="Enter album name" autocomplete="off" required>
            </div>
            <div class="admin-form-group">
                <label for="albumDescription" class="admin-form-label">Description (optional)</label>
                <textarea class="admin-form-control" id="albumDescription" name="albumDescription" placeholder="Describe this album" rows="3"></textarea>
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelAlbumBtn">Cancel</button>
                <button type="button" class="admin-btn admin-btn-primary" id="saveAlbumBtn">Save Album</button>
            </div>
        </div>
        </form>
    </div>
</div>

<?php include __DIR__ . '/../includes/footer.php'; ?>
