<?php
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Videos.php';
require_once __DIR__ . '/../includes/pagination.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$videos = new Videos();

$tab = isset($_GET['tab']) && $_GET['tab'] === 'archived' ? 'archived' : 'active';
$isArchived = $tab === 'archived';

$itemsPerPage = 20;
$currentPage = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
$offset = ($currentPage - 1) * $itemsPerPage;

if ($isArchived) {
    $videoList = $videos->getArchivedVideos($offset, $itemsPerPage);
    $totalVideos = $videos->getTotalArchivedVideos();
} else {
    $videoList = $videos->getActiveVideos($offset, $itemsPerPage);
    $totalVideos = $videos->getTotalActiveVideos();
}
$totalPages = ceil($totalVideos / $itemsPerPage);

$baseUrl = FULL_BASE_PATH . 'admin/videos';
if ($isArchived) $baseUrl .= '?tab=archived';

$page = "videos";
$pageTitle = "Videos";
ob_start();
?>
<div class="admin-page-header">
    <div class="admin-page-actions">
        <button type="button" class="admin-btn admin-btn-secondary" id="addUrlBtn">
            <i class="bi bi-link-45deg" aria-hidden="true"></i><span>Add URL</span>
        </button>
        <button type="button" class="admin-btn admin-btn-primary" id="uploadBtn">
            <i class="bi bi-cloud-upload" aria-hidden="true"></i><span>Upload video</span>
        </button>
    </div>
</div>
<?php
$pageHeader = ob_get_clean();
include __DIR__ . '/../includes/header.php';
?>

<nav class="admin-tabs" aria-label="Video status">
    <a href="<?= adminH(FULL_BASE_PATH) ?>admin/videos?tab=active" class="admin-tab<?= !$isArchived ? ' active' : '' ?>"<?= !$isArchived ? ' aria-current="page"' : '' ?>>Active</a>
    <a href="<?= adminH(FULL_BASE_PATH) ?>admin/videos?tab=archived" class="admin-tab<?= $isArchived ? ' active' : '' ?>"<?= $isArchived ? ' aria-current="page"' : '' ?>>Archived</a>
</nav>

<?php if (count($videoList) > 0): ?>
    <div class="admin-list admin-videos-table">
        <table class="admin-table admin-table-stack">
            <thead>
                <tr>
                    <th scope="col">No.</th>
                    <th scope="col">Title</th>
                    <th scope="col">Type</th>
                    <th scope="col">Platform</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Size</th>
                    <th scope="col">Uploaded</th>
                    <th scope="col">Actions</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($videoList as $i => $video):
                    $duration = $video['duration'] > 0 ? gmdate('i:s', intval($video['duration'])) : '--:--';
                    $size = $video['file_size'] > 0 ? round($video['file_size'] / 1024 / 1024, 1) . ' MB' : '--';
                    $typeLabel = $video['type'] === 'url' ? 'URL' : 'File';
                    $platformLabel = !empty($video['platform']) ? ucfirst($video['platform']) : '--';
                    $thumbnail = (string)($video['thumbnail_url'] ?? '');
                    $videoId = (int)$video['id'];
                    $uploadedDate = !empty($video['uploaded_at']) ? date('M d, Y', strtotime($video['uploaded_at'])) : '--';
                ?>
                    <tr data-video-id="<?= $videoId ?>">
                        <td data-label="No."><?= $offset + $i + 1 ?></td>
                        <td class="admin-cell-title">
                            <div class="admin-video-title-cell">
                                <?php if ($thumbnail !== ''): ?>
                                    <img src="<?= adminH($thumbnail) ?>" alt="" class="admin-video-thumb" loading="lazy" width="80" height="45">
                                <?php endif; ?>
                                <strong data-field="title"><?= adminH($video['title'] ?? 'Untitled') ?></strong>
                            </div>
                        </td>
                        <td data-label="Type"><span class="admin-badge admin-badge-<?= $video['type'] === 'url' ? 'info' : 'secondary' ?>"><?= adminH($typeLabel) ?></span></td>
                        <td data-label="Platform"><?= adminH($platformLabel) ?></td>
                        <td class="admin-nowrap" data-label="Duration"><?= adminH($duration) ?></td>
                        <td class="admin-nowrap" data-label="Size"><?= adminH($size) ?></td>
                        <td class="admin-nowrap" data-label="Uploaded"><?= adminH($uploadedDate) ?></td>
                        <td class="admin-cell-actions">
                            <div class="admin-action-buttons">
                                <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="edit" aria-label="Edit <?= adminH($video['title'] ?? 'video') ?>" title="Edit" data-id="<?= $videoId ?>" data-title="<?= adminH($video['title'] ?? '') ?>" data-description="<?= adminH($video['description'] ?? '') ?>" data-type="<?= adminH($video['type'] ?? '') ?>" data-url="<?= adminH($video['url'] ?? '') ?>">
                                    <i class="bi bi-pencil" aria-hidden="true"></i>
                                </button>
                                <?php if ($isArchived): ?>
                                    <button type="button" class="admin-btn admin-btn-warning admin-btn-icon" data-action="restore" aria-label="Restore <?= adminH($video['title'] ?? 'video') ?>" title="Restore" data-id="<?= $videoId ?>">
                                        <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i>
                                    </button>
                                <?php else: ?>
                                    <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="archive" aria-label="Archive <?= adminH($video['title'] ?? 'video') ?>" title="Archive" data-id="<?= $videoId ?>">
                                        <i class="bi bi-archive" aria-hidden="true"></i>
                                    </button>
                                <?php endif; ?>
                                <button type="button" class="admin-btn admin-btn-danger admin-btn-icon" data-action="delete" aria-label="Delete <?= adminH($video['title'] ?? 'video') ?>" title="Delete" data-id="<?= $videoId ?>">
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
    <?= adminEmptyState('archive', 'No archived videos.') ?>
<?php else: ?>
    <?= adminEmptyState('camera-reels', 'No videos yet. Add a YouTube or Odysee link, or upload a file.', '#addUrlBtn', 'Add your first video') ?>
<?php endif; ?>

<div class="admin-upload-modal" id="uploadModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="uploadModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="uploadModalTitle">Upload video</h2>
            <button type="button" class="admin-btn-close" id="closeUploadModalBtn" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <form id="uploadForm">
        <div class="admin-modal-body">
            <div class="admin-form-group">
                <label for="videoTitle" class="admin-form-label">Title</label>
                <input type="text" class="admin-form-control" id="videoTitle" name="title" placeholder="Video title" autocomplete="off">
            </div>
            <div class="admin-form-group">
                <label for="videoDescription" class="admin-form-label">Description (optional)</label>
                <textarea class="admin-form-control" id="videoDescription" name="description" rows="2" placeholder="Brief description"></textarea>
            </div>
            <div class="admin-form-group">
                <label for="videoFile" class="admin-visually-hidden">Video file</label>
                <div class="admin-upload-dropzone" id="dropzone" role="button" tabindex="0" aria-describedby="videoHint">
                    <i class="bi bi-camera-reel admin-upload-dropzone-icon" aria-hidden="true"></i>
                    <p class="admin-upload-dropzone-text">Drop an MP4, WebM, OGG, MOV or AVI file here, or click to choose one</p>
                    <p class="admin-upload-dropzone-hint" id="videoHint">Converted to MP4 (H.264 and AAC). Max 200 MB.</p>
                    <input type="file" id="videoFile" name="video" accept=".mp4,.webm,.ogg,.mov,.avi,.wmv" class="admin-upload-input">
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

<div class="admin-upload-modal" id="addUrlModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="addUrlModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="addUrlModalTitle">Add video URL</h2>
            <button type="button" class="admin-btn-close" id="closeAddUrlModalBtn" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <form id="addUrlForm">
        <div class="admin-modal-body">
            <div class="admin-form-group">
                <label for="urlTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                <input type="text" class="admin-form-control" id="urlTitle" name="title" placeholder="Video title" required autocomplete="off">
            </div>
            <div class="admin-form-group">
                <label for="urlDescription" class="admin-form-label">Description (optional)</label>
                <textarea class="admin-form-control" id="urlDescription" name="description" rows="2" placeholder="Brief description"></textarea>
            </div>
            <div class="admin-form-group">
                <label for="videoUrl" class="admin-form-label">Video URL <span class="admin-form-required" aria-hidden="true">*</span></label>
                <input type="url" class="admin-form-control" id="videoUrl" name="url" placeholder="https://www.youtube.com/watch?v=... or https://odysee.com/..." required autocomplete="off" aria-describedby="videoUrlHelp">
                <small class="admin-form-help" id="videoUrlHelp">Supports YouTube and Odysee. The video is embedded with an iframe.</small>
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelAddUrlBtn">Cancel</button>
                <button type="submit" class="admin-btn admin-btn-primary">Add video</button>
            </div>
        </div>
        </form>
    </div>
</div>

<div class="admin-upload-modal" id="editModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="editModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="editModalTitle">Edit video</h2>
            <button type="button" class="admin-btn-close" id="closeEditModalBtn" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <form id="editForm">
        <div class="admin-modal-body">
            <input type="hidden" id="editVideoId" name="id" value="">
            <div class="admin-form-group">
                <label for="editTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                <input type="text" class="admin-form-control" id="editTitle" name="title" required autocomplete="off">
            </div>
            <div class="admin-form-group">
                <label for="editDescription" class="admin-form-label">Description</label>
                <textarea class="admin-form-control" id="editDescription" name="description" rows="3"></textarea>
            </div>
            <div class="admin-form-group" id="editUrlGroup" hidden>
                <label for="editUrl" class="admin-form-label">Video URL</label>
                <input type="url" class="admin-form-control" id="editUrl" name="url" placeholder="https://www.youtube.com/watch?v=..." aria-describedby="editUrlHelp">
                <small class="admin-form-help" id="editUrlHelp">Update the URL of an embedded video.</small>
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
    var videoInput = document.getElementById("videoFile");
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
        icon.className = "bi bi-camera-reel";
        icon.setAttribute("aria-hidden", "true");
        div.appendChild(icon);
        div.appendChild(document.createTextNode(" " + file.name + " (" + (file.size / 1024 / 1024).toFixed(1) + " MB)"));
        uploadPreview.appendChild(div);
    }
    videoInput.addEventListener("change", function() { showPreview(this.files[0]); });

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
            videoInput.files = e.dataTransfer.files;
            videoInput.dispatchEvent(new Event("change"));
        }
    });
    dropzone.addEventListener("click", function() { videoInput.click(); });
    dropzone.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            videoInput.click();
        }
    });

    startUploadBtn.addEventListener("click", function() {
        var file = videoInput.files[0];
        if (!file) { notify("Choose a file first.", "warning"); return; }

        var formData = new FormData(uploadForm);
        formData.append("csrf_token", csrfToken);

        startUploadBtn.disabled = true;
        startUploadBtn.textContent = "Converting...";
        uploadProgress.hidden = false;

        postForm("api/admin/videos/upload.php", formData, function() {
            closeUploadModal();
            notify("Video uploaded.", "success");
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

    // ==================== ADD URL ====================
    var addUrlModal = document.getElementById("addUrlModal");
    var addUrlForm = document.getElementById("addUrlForm");

    function openAddUrlModal() { openModal(addUrlModal); }
    function closeAddUrlModal() {
        closeModal(addUrlModal);
        addUrlForm.reset();
    }
    modals.push({ el: addUrlModal, close: closeAddUrlModal });

    document.getElementById("addUrlBtn").addEventListener("click", openAddUrlModal);
    document.getElementById("closeAddUrlModalBtn").addEventListener("click", closeAddUrlModal);
    document.getElementById("cancelAddUrlBtn").addEventListener("click", closeAddUrlModal);
    addUrlModal.addEventListener("click", function(e) {
        if (e.target === addUrlModal) closeAddUrlModal();
    });

    addUrlForm.addEventListener("submit", function(e) {
        e.preventDefault();
        var formData = new FormData(this);
        formData.append("action", "add_url");
        formData.append("csrf_token", csrfToken);

        var submitBtn = this.querySelector("[type=submit]");
        submitBtn.disabled = true;
        submitBtn.textContent = "Adding...";

        postForm("api/admin/videos/update.php", formData, function() {
            closeAddUrlModal();
            notify("Video added.", "success");
            location.reload();
        }, function(message) {
            notify("Could not add the video: " + message, "error");
            submitBtn.disabled = false;
            submitBtn.textContent = "Add video";
        });
    });

    // ==================== EDIT ====================
    var editModal = document.getElementById("editModal");
    var editForm = document.getElementById("editForm");
    var editUrlGroup = document.getElementById("editUrlGroup");

    function openEditModal(id, title, desc, type, url) {
        document.getElementById("editVideoId").value = id;
        document.getElementById("editTitle").value = title;
        document.getElementById("editDescription").value = desc;
        editUrlGroup.hidden = type !== "url";
        document.getElementById("editUrl").value = type === "url" ? (url || "") : "";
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
                this.getAttribute("data-type"),
                this.getAttribute("data-url")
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

        postForm("api/admin/videos/update.php", formData, function() {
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
                postForm("api/admin/videos/delete.php", formData, function() {
                    location.reload();
                }, function(message) {
                    notify("Could not " + verb + " the video: " + message, "error");
                });
            };

            if (action === "delete") {
                ask({ title: "Delete video", message: "Delete this video permanently? This cannot be undone.", confirmLabel: "Delete", danger: true })
                    .then(function(ok) { if (ok) send(); });
            } else {
                send();
            }
        });
    });

    // Empty-state actions link to the buttons above; they open the same dialogs.
    document.querySelectorAll(".admin-empty-state a[href=\"#addUrlBtn\"]").forEach(function(a) {
        a.addEventListener("click", function(e) { e.preventDefault(); openAddUrlModal(); });
    });
})();
</script>';

include __DIR__ . '/../includes/footer.php';
?>
