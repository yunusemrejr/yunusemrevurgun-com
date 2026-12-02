<?php
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Music.php';
require_once __DIR__ . '/../includes/pagination.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$music = new Music();

$tab = isset($_GET['tab']) && $_GET['tab'] === 'archived' ? 'archived' : 'active';
$isArchived = $tab === 'archived';

$itemsPerPage = 20;
$currentPage = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$offset = ($currentPage - 1) * $itemsPerPage;

if ($isArchived) {
    $tracks = $music->getArchivedTracks($offset, $itemsPerPage);
    $totalTracks = $music->getTotalArchivedTracks();
} else {
    $tracks = $music->getActiveTracks($offset, $itemsPerPage);
    $totalTracks = $music->getTotalActiveTracks();
}
$totalPages = ceil($totalTracks / $itemsPerPage);

$baseUrl = FULL_BASE_PATH . 'admin/music';
if ($isArchived) $baseUrl .= '?tab=archived';

$platformNames = [
    'spotify' => 'Spotify',
    'apple-music' => 'Apple Music',
    'youtube-music' => 'YouTube Music',
    'soundcloud' => 'SoundCloud',
    'bandcamp' => 'Bandcamp',
    'amazon-music' => 'Amazon Music',
    'deezer' => 'Deezer',
    'tidal' => 'Tidal',
    'other' => 'Other',
];
$platformIcons = [
    'spotify' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="#1DB954" aria-hidden="true" focusable="false"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>',
    'apple-music' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FA243B" aria-hidden="true" focusable="false"><path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zm4.26 17.323c-.234.383-.7.508-1.083.274-2.958-1.804-6.664-2.748-10.866-1.94-.475.09-.943-.23-1.032-.705-.09-.476.23-.943.706-1.033 4.648-.894 8.77.158 12.104 2.198.382.234.508.7.274 1.082zm1.169-3.654c-.292.478-.874.63-1.353.338-3.388-2.08-8.533-2.726-12.543-1.49-.586.18-1.218-.156-1.398-.742-.18-.586.155-1.218.742-1.398 4.526-1.391 10.166-.66 14.004 1.687.478.292.63.874.338 1.353zm.115-3.857c-4.072-2.416-10.788-2.637-14.663-1.466-.708.214-1.454-.18-1.668-.888-.214-.708.18-1.454.888-1.668 4.442-1.345 11.844-1.092 16.475 1.635.635.377.842 1.187.465 1.822-.377.634-1.187.841-1.822.464z"/></svg>',
    'youtube-music' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FF0000" aria-hidden="true" focusable="false"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm6.56 16.087c-.224.652-.864 1.06-1.565 1.06-2.11-.018-4.467-.018-6.828-.018-2.36 0-4.718 0-6.828.018-.7 0-1.34-.407-1.564-1.06-.262-.785-.262-2.09-.262-4.087s0-3.302.262-4.087c.224-.652.864-1.06 1.565-1.06 2.11.018 4.467.018 6.828.018 2.36 0 4.718 0 6.828-.018.7 0 1.34.407 1.565 1.06.261.785.261 2.09.261 4.087s0 3.302-.262 4.087zM10.5 8.75v6.5l6-3.25-6-3.25z"/></svg>',
    'soundcloud' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FF5500" aria-hidden="true" focusable="false"><path d="M1.175 12.225c-.194 0-.353.16-.353.353v4.412c0 .194.16.353.353.353.194 0 .353-.16.353-.353v-4.412c0-.194-.16-.353-.353-.353zm2.382 2.647c-.194 0-.353.16-.353.353v1.765c0 .194.16.353.353.353.194 0 .353-.16.353-.353v-1.765c0-.194-.16-.353-.353-.353zm2.647 0c-.194 0-.353.16-.353.353v1.765c0 .194.16.353.353.353.194 0 .353-.16.353-.353v-1.765c0-.194-.16-.353-.353-.353zm2.647 0c-.194 0-.353.16-.353.353v1.765c0 .194.16.353.353.353.194 0 .353-.16.353-.353v-1.765c0-.194-.16-.353-.353-.353zm2.647 0c-.194 0-.353.16-.353.353v1.765c0 .194.16.353.353.353.194 0 .353-.16.353-.353v-1.765c0-.194-.16-.353-.353-.353zm2.117-2.647c-.194 0-.353.16-.353.353v4.412c0 .194.16.353.353.353.194 0 .353-.16.353-.353v-4.412c0-.194-.16-.353-.353-.353zM21.58 10.18c-1.23 0-2.36.437-3.232 1.153-.14-2.828-2.457-5.098-5.343-5.098-.275 0-.544.028-.808.074-.16.028-.334.039-.497.039-.883 0-1.675.338-2.28.885-.083.075-.18.135-.248.22-.078.098-.105.214-.105.337v7.268c0 .194.16.353.353.353h11.16c1.554 0 2.823-1.269 2.823-2.823 0-1.554-1.27-2.823-2.823-2.823z"/></svg>',
    'bandcamp' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="#629AA9" aria-hidden="true" focusable="false"><path d="M0 18.75l7.437-13.5H24l-7.438 13.5H0z"/></svg>',
    'deezer' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FEAA2D" aria-hidden="true" focusable="false"><path d="M18.81 4.19v3.38H24V4.19h-5.19zM0 20.62h5.19v-3.38H0v3.38zm6.23 0h5.19v-3.38H6.23v3.38zm6.24 0h5.19v-3.38h-5.19v3.38zm6.34 0H24v-3.38h-5.19v3.38zM0 16.43h5.19v-3.38H0v3.38zm6.23 0h5.19v-3.38H6.23v3.38zm6.24 0h5.19v-3.38h-5.19v3.38zm6.34 0H24v-3.38h-5.19v3.38zM0 12.24h5.19V8.86H0v3.38zm6.23 0h5.19V8.86H6.23v3.38zm12.58 0H24V8.86h-5.19v3.38z"/></svg>',
    'tidal' => '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12.012 3.992L8.008 7.996 4.004 3.992 0 7.996 4.004 12 8.008 7.996l4.004 4.004 4.004-4.004-4.004-4.004zm0 8.008l-4.004 4.004 4.004 4.004 4.004-4.004-4.004-4.004z"/></svg>',
];
$links = $music->getAllLinks();

$page = "music";
$pageTitle = "Music";
ob_start();
?>
<div class="admin-page-header">
    <div class="admin-page-actions">
        <button type="button" class="admin-btn admin-btn-primary" id="uploadBtn">
            <i class="bi bi-cloud-upload" aria-hidden="true"></i><span>Upload track</span>
        </button>
    </div>
</div>
<?php
$pageHeader = ob_get_clean();
include __DIR__ . '/../includes/header.php';
?>

<nav class="admin-tabs" aria-label="Track status">
    <a href="<?= adminH(FULL_BASE_PATH) ?>admin/music?tab=active" class="admin-tab<?= !$isArchived ? ' active' : '' ?>"<?= !$isArchived ? ' aria-current="page"' : '' ?>>Active</a>
    <a href="<?= adminH(FULL_BASE_PATH) ?>admin/music?tab=archived" class="admin-tab<?= $isArchived ? ' active' : '' ?>"<?= $isArchived ? ' aria-current="page"' : '' ?>>Archived</a>
</nav>

<?php if (count($tracks) > 0): ?>
    <div class="admin-list admin-music-table">
        <table class="admin-table admin-table-stack">
            <thead>
                <tr>
                    <th scope="col">No.</th>
                    <th scope="col">Title</th>
                    <th scope="col">Description</th>
                    <th scope="col">Recorded</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Size</th>
                    <th scope="col">Uploaded</th>
                    <th scope="col">Actions</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($tracks as $i => $track):
                    $duration = $track['duration'] > 0 ? gmdate('i:s', round($track['duration'])) : '--:--';
                    $size = $track['file_size'] > 0 ? round($track['file_size'] / 1024 / 1024, 1) . ' MB' : '--';
                    $recordedDate = !empty($track['recorded_at']) ? date('M d, Y', strtotime($track['recorded_at'])) : '--';
                    $uploadedDate = !empty($track['uploaded_at']) ? date('M d, Y', strtotime($track['uploaded_at'])) : '--';
                    $trackId = (int)$track['id'];
                ?>
                    <tr data-track-id="<?= $trackId ?>">
                        <td data-label="No."><?= $offset + $i + 1 ?></td>
                        <td class="admin-cell-title">
                            <strong data-field="title"><?= adminH($track['title'] ?? 'Untitled') ?></strong>
                        </td>
                        <td data-label="Description">
                            <span data-field="description"><?= adminH(mb_substr($track['description'] ?? '', 0, 80)) ?></span>
                        </td>
                        <td class="admin-nowrap" data-label="Recorded"><?= adminH($recordedDate) ?></td>
                        <td class="admin-nowrap" data-label="Duration"><?= adminH($duration) ?></td>
                        <td class="admin-nowrap" data-label="Size"><?= adminH($size) ?></td>
                        <td class="admin-nowrap" data-label="Uploaded"><?= adminH($uploadedDate) ?></td>
                        <td class="admin-cell-actions">
                            <div class="admin-action-buttons">
                                <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="edit" aria-label="Edit <?= adminH($track['title'] ?? 'track') ?>" title="Edit" data-id="<?= $trackId ?>" data-title="<?= adminH($track['title'] ?? '') ?>" data-description="<?= adminH($track['description'] ?? '') ?>" data-recorded-at="<?= adminH($track['recorded_at'] ?? '') ?>">
                                    <i class="bi bi-pencil" aria-hidden="true"></i>
                                </button>
                                <?php if ($isArchived): ?>
                                    <button type="button" class="admin-btn admin-btn-warning admin-btn-icon" data-action="restore" aria-label="Restore <?= adminH($track['title'] ?? 'track') ?>" title="Restore" data-id="<?= $trackId ?>">
                                        <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i>
                                    </button>
                                <?php else: ?>
                                    <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="archive" aria-label="Archive <?= adminH($track['title'] ?? 'track') ?>" title="Archive" data-id="<?= $trackId ?>">
                                        <i class="bi bi-archive" aria-hidden="true"></i>
                                    </button>
                                <?php endif; ?>
                                <button type="button" class="admin-btn admin-btn-danger admin-btn-icon" data-action="delete" aria-label="Delete <?= adminH($track['title'] ?? 'track') ?>" title="Delete" data-id="<?= $trackId ?>">
                                    <i class="bi bi-trash" aria-hidden="true"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>

    <?php $pagination = renderPagination($currentPage, $totalPages, $baseUrl); ?>
    <?php if ($pagination !== ''): ?>
        <div class="admin-pagination-wrap"><?= $pagination ?></div>
    <?php endif; ?>
<?php elseif ($isArchived): ?>
    <?= adminEmptyState('archive', 'No archived tracks.') ?>
<?php else: ?>
    <?= adminEmptyState('music-note-beamed', 'No tracks yet. Upload an MP3, WAV or MP4 to start the list.', '#uploadBtn', 'Upload your first track') ?>
<?php endif; ?>

<section class="admin-section admin-music-links" aria-labelledby="linksHeading">
    <div class="admin-section-header">
        <h2 class="admin-section-title" id="linksHeading">Platform links</h2>
        <button type="button" class="admin-btn admin-btn-primary admin-btn-sm" id="addLinkBtn">
            <i class="bi bi-plus-lg" aria-hidden="true"></i><span>Add link</span>
        </button>
    </div>
    <p class="admin-list-note">Links to external platforms such as Spotify or Apple Music.</p>

    <?php if (count($links) > 0): ?>
        <div class="admin-gallery-grid" id="adminMusicLinksGrid">
            <?php foreach ($links as $link):
                $pf = (string)($link['platform'] ?? 'other');
                $pname = $platformNames[$pf] ?? 'Other';
                $picon = $platformIcons[$pf] ?? '';
                $linkId = (int)$link['id'];
            ?>
                <div class="admin-gallery-item" data-link-id="<?= $linkId ?>">
                    <div class="admin-card">
                        <div class="admin-link-card-body">
                            <div class="admin-link-platform-icon"><?= $picon ?></div>
                            <div class="admin-link-info">
                                <h3 class="admin-card-title"><?= adminH($link['title']) ?></h3>
                                <p class="admin-card-text admin-card-text-sm"><?= adminH($pname) ?></p>
                                <?php if (!empty($link['description'])): ?>
                                    <p class="admin-card-text admin-link-card-desc"><?= adminH(mb_substr($link['description'], 0, 100)) ?></p>
                                <?php endif; ?>
                            </div>
                        </div>
                        <div class="admin-link-card-foot">
                            <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm" data-action="edit-link" data-id="<?= $linkId ?>" data-title="<?= adminH($link['title']) ?>" data-url="<?= adminH($link['url']) ?>" data-platform="<?= adminH($pf) ?>" data-description="<?= adminH($link['description'] ?? '') ?>">
                                <i class="bi bi-pencil" aria-hidden="true"></i><span>Edit</span>
                            </button>
                            <button type="button" class="admin-btn admin-btn-danger admin-btn-sm" data-action="delete-link" data-id="<?= $linkId ?>" aria-label="Delete link <?= adminH($link['title']) ?>">
                                <i class="bi bi-trash" aria-hidden="true"></i><span>Delete</span>
                            </button>
                        </div>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    <?php else: ?>
        <?= adminEmptyState('link-45deg', 'No links yet. Add the pages where people can listen.', '#addLinkBtn', 'Add your first link') ?>
    <?php endif; ?>
</section>

<div class="admin-upload-modal" id="uploadModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="uploadModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="uploadModalTitle">Upload audio track</h2>
            <button type="button" class="admin-btn-close" id="closeUploadModalBtn" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <form id="uploadForm">
        <div class="admin-modal-body">
            <div class="admin-form-group">
                <label for="trackTitle" class="admin-form-label">Title</label>
                <input type="text" class="admin-form-control" id="trackTitle" name="title" placeholder="Track title" autocomplete="off">
            </div>
            <div class="admin-form-group">
                <label for="trackDescription" class="admin-form-label">Description (optional)</label>
                <textarea class="admin-form-control" id="trackDescription" name="description" rows="2" placeholder="Brief description"></textarea>
            </div>
            <div class="admin-form-group">
                <label for="trackRecordedAt" class="admin-form-label">Recorded date (optional)</label>
                <input type="date" class="admin-form-control" id="trackRecordedAt" name="recorded_at">
            </div>
            <div class="admin-form-group">
                <label for="audioFile" class="admin-visually-hidden">Audio file</label>
                <div class="admin-upload-dropzone" id="dropzone" role="button" tabindex="0" aria-describedby="audioHint">
                    <i class="bi bi-cloud-upload admin-upload-dropzone-icon" aria-hidden="true"></i>
                    <p class="admin-upload-dropzone-text">Drop an MP3, WAV or MP4 file here, or click to choose one</p>
                    <p class="admin-upload-dropzone-hint" id="audioHint">Converted to MP3. Max 50 MB.</p>
                    <input type="file" id="audioFile" name="audio" accept=".mp3,.wav,.mp4,.aac,.ogg" class="admin-upload-input">
                </div>
            </div>
            <div class="admin-upload-preview" id="uploadPreview" aria-live="polite"></div>
            <div class="admin-upload-progress" id="uploadProgress" hidden>
                <div class="admin-upload-progress-bar" role="progressbar" aria-label="Upload progress" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelUploadBtn">Cancel</button>
                <button type="button" class="admin-btn admin-btn-primary" id="startUpload">Upload and convert</button>
            </div>
        </div>
        </form>
    </div>
</div>

<div class="admin-upload-modal" id="editModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="editModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="editModalTitle">Edit track</h2>
            <button type="button" class="admin-btn-close" id="closeEditModalBtn" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <form id="editForm">
        <div class="admin-modal-body">
            <input type="hidden" id="editTrackId" name="id" value="">
            <div class="admin-form-group">
                <label for="editTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                <input type="text" class="admin-form-control" id="editTitle" name="title" required autocomplete="off">
            </div>
            <div class="admin-form-group">
                <label for="editDescription" class="admin-form-label">Description</label>
                <textarea class="admin-form-control" id="editDescription" name="description" rows="3"></textarea>
            </div>
            <div class="admin-form-group">
                <label for="editRecordedAt" class="admin-form-label">Recorded date</label>
                <input type="date" class="admin-form-control" id="editRecordedAt" name="recorded_at">
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelEditBtn">Cancel</button>
                <button type="submit" class="admin-btn admin-btn-primary">Save changes</button>
            </div>
        </div>
        </form>
    </div>
</div>

<div class="admin-upload-modal" id="linkModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="linkModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="linkModalTitle">Add link</h2>
            <button type="button" class="admin-btn-close" id="closeLinkModalBtn" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <form id="linkForm">
        <div class="admin-modal-body">
            <input type="hidden" id="linkId" name="id" value="">
            <input type="hidden" id="linkAction" name="action" value="create">
            <div class="admin-form-group">
                <label for="linkTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                <input type="text" class="admin-form-control" id="linkTitle" name="title" placeholder="e.g. Listen on Spotify" autocomplete="off" required>
            </div>
            <div class="admin-form-group">
                <label for="linkUrl" class="admin-form-label">URL <span class="admin-form-required" aria-hidden="true">*</span></label>
                <input type="url" class="admin-form-control" id="linkUrl" name="url" placeholder="https://open.spotify.com/track/..." autocomplete="off" required>
            </div>
            <div class="admin-form-group">
                <label for="linkPlatform" class="admin-form-label">Platform</label>
                <select class="admin-form-select" id="linkPlatform" name="platform">
                    <?php foreach ($platformNames as $value => $label): ?>
                        <option value="<?= adminH($value) ?>"><?= adminH($label) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="admin-form-group">
                <label for="linkDescription" class="admin-form-label">Description (optional)</label>
                <textarea class="admin-form-control" id="linkDescription" name="description" rows="2" placeholder="Brief description"></textarea>
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelLinkBtn">Cancel</button>
                <button type="submit" class="admin-btn admin-btn-primary" id="saveLinkBtn">Save link</button>
            </div>
        </div>
        </form>
    </div>
</div>

<?php
$pageScripts = '
<script>
(function() {
    var csrf = document.querySelector("meta[name=csrf-token]");
    var csrfToken = csrf ? csrf.getAttribute("content") : "";
    var base = window.FULL_BASE_PATH || "/";

    function notify(message, tone) {
        if (window.AdminPanel) {
            AdminPanel.toast(message, tone);
        } else {
            console.error(message);
        }
    }

    function ask(options) {
        if (!window.AdminPanel) return Promise.resolve(false);
        return AdminPanel.confirm(options);
    }

    function postForm(url, formData, onSuccess, onFail, onProgress) {
        var xhr = new XMLHttpRequest();
        xhr.open("POST", base + url, true);
        xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
        xhr.addEventListener("load", function() {
            var resp = null;
            try { resp = JSON.parse(xhr.responseText); } catch (e) { resp = null; }
            if (resp && resp.success) { onSuccess(resp); } else { onFail(resp && resp.message ? resp.message : "Unknown error"); }
        });
        xhr.addEventListener("error", function() { onFail("Network error."); });
        if (onProgress) {
            xhr.upload.addEventListener("progress", function(e) {
                if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
            });
        }
        xhr.send(formData);
    }

    // Modal helpers: one open/close pair, Escape closes the open one.
    var modals = [];
    function openModal(modal) {
        modal.style.display = "flex";
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        var first = modal.querySelector("input:not([type=hidden]), textarea, select, button.admin-btn-primary");
        if (first) first.focus();
    }
    function closeModal(modal) {
        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
    }
    function isOpen(modal) { return modal.style.display === "flex"; }
    document.addEventListener("keydown", function(e) {
        if (e.key !== "Escape") return;
        modals.forEach(function(m) { if (isOpen(m.el)) m.close(); });
    });

    // ==================== UPLOAD ====================
    var uploadModal = document.getElementById("uploadModal");
    var uploadForm = document.getElementById("uploadForm");
    var startUploadBtn = document.getElementById("startUpload");
    var audioInput = document.getElementById("audioFile");
    var dropzone = document.getElementById("dropzone");
    var uploadPreview = document.getElementById("uploadPreview");
    var uploadProgress = document.getElementById("uploadProgress");
    var progressBar = uploadProgress.querySelector(".admin-upload-progress-bar");

    function openUploadModal() { openModal(uploadModal); }
    function closeUploadModal() {
        closeModal(uploadModal);
        uploadForm.reset();
        uploadPreview.innerHTML = "";
        uploadProgress.hidden = true;
        progressBar.style.width = "0%";
        progressBar.setAttribute("aria-valuenow", "0");
    }
    modals.push({ el: uploadModal, close: closeUploadModal });

    document.getElementById("uploadBtn").addEventListener("click", openUploadModal);
    document.getElementById("closeUploadModalBtn").addEventListener("click", closeUploadModal);
    document.getElementById("cancelUploadBtn").addEventListener("click", closeUploadModal);
    uploadModal.addEventListener("click", function(e) {
        if (e.target === uploadModal) closeUploadModal();
    });

    function showPreview(file) {
        uploadPreview.innerHTML = "";
        if (!file) return;
        var div = document.createElement("div");
        div.className = "admin-upload-preview-item";
        var icon = document.createElement("i");
        icon.className = "bi bi-file-earmark-music";
        icon.setAttribute("aria-hidden", "true");
        div.appendChild(icon);
        div.appendChild(document.createTextNode(" " + file.name + " (" + (file.size / 1024 / 1024).toFixed(1) + " MB)"));
        uploadPreview.appendChild(div);
    }
    audioInput.addEventListener("change", function() { showPreview(this.files[0]); });

    dropzone.addEventListener("dragover", function(e) {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", function() {
        dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", function(e) {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        if (e.dataTransfer.files.length > 0) {
            audioInput.files = e.dataTransfer.files;
            audioInput.dispatchEvent(new Event("change"));
        }
    });
    dropzone.addEventListener("click", function() { audioInput.click(); });
    dropzone.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            audioInput.click();
        }
    });

    startUploadBtn.addEventListener("click", function() {
        var file = audioInput.files[0];
        if (!file) { notify("Choose a file first.", "warning"); return; }

        var formData = new FormData(uploadForm);
        formData.append("csrf_token", csrfToken);

        startUploadBtn.disabled = true;
        startUploadBtn.textContent = "Converting...";
        uploadProgress.hidden = false;

        postForm("api/admin/music/upload.php", formData, function() {
            closeUploadModal();
            notify("Track uploaded.", "success");
            location.reload();
        }, function(message) {
            notify("Upload failed: " + message, "error");
            uploadProgress.hidden = true;
            startUploadBtn.disabled = false;
            startUploadBtn.textContent = "Upload and convert";
        }, function(pct) {
            progressBar.style.width = pct + "%";
            progressBar.setAttribute("aria-valuenow", pct);
        });
    });

    // ==================== EDIT TRACK ====================
    var editModal = document.getElementById("editModal");
    var editForm = document.getElementById("editForm");

    function openEditModal(id, title, desc, recordedAt) {
        document.getElementById("editTrackId").value = id;
        document.getElementById("editTitle").value = title;
        document.getElementById("editDescription").value = desc;
        document.getElementById("editRecordedAt").value = recordedAt || "";
        openModal(editModal);
    }
    function closeEditModal() { closeModal(editModal); }
    modals.push({ el: editModal, close: closeEditModal });

    document.getElementById("closeEditModalBtn").addEventListener("click", closeEditModal);
    document.getElementById("cancelEditBtn").addEventListener("click", closeEditModal);
    editModal.addEventListener("click", function(e) {
        if (e.target === editModal) closeEditModal();
    });

    document.querySelectorAll("[data-action=edit]").forEach(function(btn) {
        btn.addEventListener("click", function() {
            openEditModal(
                this.getAttribute("data-id"),
                this.getAttribute("data-title"),
                this.getAttribute("data-description"),
                this.getAttribute("data-recorded-at")
            );
        });
    });

    editForm.addEventListener("submit", function(e) {
        e.preventDefault();
        var formData = new FormData(this);
        formData.append("csrf_token", csrfToken);

        var submitBtn = this.querySelector("[type=submit]");
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";

        postForm("api/admin/music/update.php", formData, function() {
            closeEditModal();
            location.reload();
        }, function(message) {
            notify("Update failed: " + message, "error");
            submitBtn.disabled = false;
            submitBtn.textContent = "Save changes";
        });
    });

    // ==================== ARCHIVE / RESTORE / DELETE ====================
    document.querySelectorAll("[data-action=archive], [data-action=restore], [data-action=delete]").forEach(function(btn) {
        btn.addEventListener("click", function() {
            var action = this.getAttribute("data-action");
            var id = this.getAttribute("data-id");
            var verb = action === "delete" ? "delete" : (action === "archive" ? "archive" : "restore");

            var send = function() {
                var formData = new FormData();
                formData.append("id", id);
                formData.append("action", action);
                formData.append("csrf_token", csrfToken);
                postForm("api/admin/music/delete.php", formData, function() {
                    location.reload();
                }, function(message) {
                    notify("Could not " + verb + " the track: " + message, "error");
                });
            };

            if (action === "delete") {
                ask({ title: "Delete track", message: "Delete this track permanently? This cannot be undone.", confirmLabel: "Delete", danger: true })
                    .then(function(ok) { if (ok) send(); });
            } else {
                send();
            }
        });
    });

    // ==================== PLATFORM LINKS ====================
    var linkModal = document.getElementById("linkModal");
    var linkForm = document.getElementById("linkForm");

    function openLinkModal(id, title, url, platform, desc) {
        document.getElementById("linkModalTitle").textContent = id ? "Edit link" : "Add link";
        document.getElementById("linkId").value = id || "";
        document.getElementById("linkAction").value = id ? "update" : "create";
        document.getElementById("linkTitle").value = title || "";
        document.getElementById("linkUrl").value = url || "";
        document.getElementById("linkPlatform").value = platform || "spotify";
        document.getElementById("linkDescription").value = desc || "";
        openModal(linkModal);
    }
    function closeLinkModal() {
        closeModal(linkModal);
        linkForm.reset();
    }
    modals.push({ el: linkModal, close: closeLinkModal });

    function saveLink() {
        var id = document.getElementById("linkId").value;
        var action = document.getElementById("linkAction").value;
        var title = document.getElementById("linkTitle").value.trim();
        var url = document.getElementById("linkUrl").value.trim();
        var platform = document.getElementById("linkPlatform").value;
        var desc = document.getElementById("linkDescription").value.trim();

        if (!title || !url) {
            notify("Title and URL are required.", "warning");
            return;
        }

        var formData = new FormData();
        formData.append("csrf_token", csrfToken);
        formData.append("action", action);
        formData.append("title", title);
        formData.append("url", url);
        formData.append("platform", platform);
        formData.append("description", desc);
        if (id) formData.append("id", id);

        var saveBtn = document.getElementById("saveLinkBtn");
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";

        postForm("api/admin/music/links.php", formData, function() {
            closeLinkModal();
            location.reload();
        }, function(message) {
            notify("Could not save the link: " + message, "error");
            saveBtn.disabled = false;
            saveBtn.textContent = "Save link";
        });
    }

    function deleteLink(id, title) {
        ask({ title: "Delete link", message: "Delete the link " + title + "?", confirmLabel: "Delete", danger: true })
            .then(function(ok) {
                if (!ok) return;
                var formData = new FormData();
                formData.append("csrf_token", csrfToken);
                formData.append("action", "delete");
                formData.append("id", id);
                postForm("api/admin/music/links.php", formData, function() {
                    location.reload();
                }, function(message) {
                    notify("Could not delete the link: " + message, "error");
                });
            });
    }

    document.getElementById("addLinkBtn").addEventListener("click", function() { openLinkModal(null); });
    document.getElementById("closeLinkModalBtn").addEventListener("click", closeLinkModal);
    document.getElementById("cancelLinkBtn").addEventListener("click", closeLinkModal);
    document.getElementById("saveLinkBtn").addEventListener("click", saveLink);
    linkModal.addEventListener("click", function(e) {
        if (e.target === linkModal) closeLinkModal();
    });
    linkForm.addEventListener("submit", function(e) {
        e.preventDefault();
        saveLink();
    });

    document.querySelectorAll("[data-action=edit-link]").forEach(function(btn) {
        btn.addEventListener("click", function() {
            openLinkModal(
                this.getAttribute("data-id"),
                this.getAttribute("data-title"),
                this.getAttribute("data-url"),
                this.getAttribute("data-platform"),
                this.getAttribute("data-description")
            );
        });
    });

    document.querySelectorAll("[data-action=delete-link]").forEach(function(btn) {
        btn.addEventListener("click", function() {
            deleteLink(this.getAttribute("data-id"), this.closest(".admin-gallery-item").querySelector(".admin-card-title").textContent);
        });
    });

    // Empty-state actions link to the buttons above; they open the same dialogs.
    document.querySelectorAll(".admin-empty-state a[href=\"#uploadBtn\"]").forEach(function(a) {
        a.addEventListener("click", function(e) { e.preventDefault(); openUploadModal(); });
    });
    document.querySelectorAll(".admin-empty-state a[href=\"#addLinkBtn\"]").forEach(function(a) {
        a.addEventListener("click", function(e) { e.preventDefault(); openLinkModal(null); });
    });
})();
</script>';

include __DIR__ . '/../includes/footer.php';
?>
