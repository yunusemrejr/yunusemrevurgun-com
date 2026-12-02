<?php
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Slop.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$slop = new Slop();
$slopList = $slop->getAllSlops();

$page = 'slop';
$pageTitle = 'Quality 3D AI Slop';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<button type="button" class="admin-btn admin-btn-primary" id="uploadBtn"><i class="bi bi-cloud-upload" aria-hidden="true"></i>Upload Slop</button>'
    . '</div></div>';
include __DIR__ . '/../includes/header.php';
?>

<?php if (count($slopList) > 0): ?>
<div class="admin-list">
    <table class="admin-table admin-table-stack" aria-label="Slop pages">
        <thead>
            <tr>
                <th scope="col">Title</th>
                <th scope="col">Public URL</th>
                <th scope="col">Size</th>
                <th scope="col">Uploaded</th>
                <th scope="col">Actions</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($slopList as $item):
                $title = trim((string)($item['title'] ?? '')) !== '' ? (string)$item['title'] : 'Untitled';
                $slug = (string)($item['slug'] ?? '');
                $publicUrl = FULL_BASE_PATH . 'slop/' . rawurlencode($slug);
                $description = trim((string)($item['description'] ?? ''));
                $fileSize = (int)($item['file_size'] ?? 0);
                $sizeLabel = $fileSize > 0 ? number_format($fileSize / 1024, 1) . ' KB' : '—';
                $created = !empty($item['created_at']) ? strtotime((string)$item['created_at']) : false;
            ?>
                <tr data-slop-id="<?= (int)$item['id'] ?>">
                    <td class="admin-cell-title">
                        <strong data-field="title"><?= adminH($title) ?></strong>
                        <?php if ($description !== ''): ?>
                            <small><?= adminH(mb_strimwidth($description, 0, 120, '…')) ?></small>
                        <?php endif; ?>
                        <?php if (!empty($item['original_filename'])): ?>
                            <small><?= adminH($item['original_filename']) ?></small>
                        <?php endif; ?>
                    </td>
                    <td data-label="Public URL">
                        <a class="admin-link" href="<?= adminH($publicUrl) ?>" target="_blank" rel="noopener noreferrer">/slop/<?= adminH($slug) ?> <span aria-hidden="true">↗</span></a>
                    </td>
                    <td data-label="Size" class="admin-nowrap"><?= adminH($sizeLabel) ?></td>
                    <td data-label="Uploaded" class="admin-nowrap">
                        <?php if ($created): ?>
                            <time datetime="<?= adminH(date('c', $created)) ?>"><?= adminH(date('M j, Y', $created)) ?></time>
                        <?php else: ?>
                            —
                        <?php endif; ?>
                    </td>
                    <td class="admin-cell-actions">
                        <div class="admin-action-buttons">
                            <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="edit" title="Edit"
                                aria-label="<?= adminH('Edit ' . $title) ?>"
                                data-id="<?= (int)$item['id'] ?>"
                                data-title="<?= adminH($item['title'] ?? '') ?>"
                                data-description="<?= adminH($item['description'] ?? '') ?>"
                                data-slug="<?= adminH($slug) ?>">
                                <i class="bi bi-pencil" aria-hidden="true"></i>
                            </button>
                            <button type="button" class="admin-btn admin-btn-danger admin-btn-icon" data-action="delete" title="Delete"
                                aria-label="<?= adminH('Delete ' . $title) ?>"
                                data-id="<?= (int)$item['id'] ?>"
                                data-title="<?= adminH($title) ?>">
                                <i class="bi bi-trash" aria-hidden="true"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>
<?php else: ?>
    <?= adminEmptyState('box', 'No slop yet. Upload a single .html file to publish the first page.') ?>
<?php endif; ?>

<!-- Upload dialog -->
<div class="admin-upload-modal" id="uploadModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="uploadModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="uploadModalTitle">Upload Slop</h2>
            <button type="button" class="admin-btn-close" id="closeUploadModalBtn" aria-label="Close">&times;</button>
        </div>
        <form id="uploadForm">
            <div class="admin-modal-body">
                <div class="admin-form-group">
                    <label for="slopTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <input type="text" class="admin-form-control" id="slopTitle" name="title" placeholder="Slop title" required autocomplete="off" maxlength="255" aria-describedby="slopTitleHelp">
                    <small class="admin-form-help" id="slopTitleHelp">The public URL is made from the title. A taken slug gets -1, -2, and so on.</small>
                </div>
                <div class="admin-form-group">
                    <label for="slopDescription" class="admin-form-label">Description (optional)</label>
                    <textarea class="admin-form-control" id="slopDescription" name="description" rows="2" placeholder="A short line, used for search results when the file has none"></textarea>
                </div>
                <div class="admin-form-group">
                    <label for="slopFile" class="admin-form-label">HTML file <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <div class="admin-upload-dropzone" id="dropzone">
                        <i class="bi bi-filetype-html admin-upload-dropzone-icon" aria-hidden="true"></i>
                        <p class="admin-upload-dropzone-text">Drop an .html file here or click to browse</p>
                        <p class="admin-upload-dropzone-hint" id="slopFileHint">One self-contained file, up to 5 MB. Libraries must come from jsDelivr, unpkg, cdnjs, or be inline.</p>
                        <input type="file" id="slopFile" name="slop" accept=".html,.htm,text/html" class="admin-upload-input" aria-describedby="slopFileHint">
                    </div>
                    <div class="admin-upload-preview" id="uploadPreview" aria-live="polite"></div>
                </div>
                <div class="admin-upload-progress" id="uploadProgress" hidden>
                    <div class="admin-upload-progress-bar" id="uploadProgressBar" role="progressbar" aria-label="Upload progress" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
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

<!-- Edit dialog -->
<div class="admin-upload-modal" id="editModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="editModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="editModalTitle">Edit Slop</h2>
            <button type="button" class="admin-btn-close" id="closeEditModalBtn" aria-label="Close">&times;</button>
        </div>
        <form id="editForm">
            <div class="admin-modal-body">
                <input type="hidden" id="editSlopId" name="id" value="">
                <div class="admin-form-group">
                    <label for="editTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <input type="text" class="admin-form-control" id="editTitle" name="title" required autocomplete="off" maxlength="255">
                </div>
                <div class="admin-form-group">
                    <label for="editDescription" class="admin-form-label">Description</label>
                    <textarea class="admin-form-control" id="editDescription" name="description" rows="3"></textarea>
                </div>
                <div class="admin-form-group">
                    <label for="editSlug" class="admin-form-label">Public URL slug</label>
                    <input type="text" class="admin-form-control" id="editSlug" disabled aria-describedby="editSlugHelp">
                    <small class="admin-form-help" id="editSlugHelp">Slugs never change after publishing, so links that search engines have indexed keep working.</small>
                </div>
            </div>
            <div class="admin-modal-footer">
                <div class="admin-upload-buttons">
                    <button type="button" class="admin-btn admin-btn-secondary" id="cancelEditBtn">Cancel</button>
                    <button type="submit" class="admin-btn admin-btn-primary" id="saveEditBtn">Save changes</button>
                </div>
            </div>
        </form>
    </div>
</div>

<?php
ob_start();
?>
<script>
(function () {
    "use strict";
    var API = <?= json_encode(FULL_BASE_PATH . 'api/admin/slop/', JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;
    var csrfMeta = document.querySelector("meta[name='csrf-token']");
    var csrfToken = csrfMeta ? csrfMeta.getAttribute("content") : "";

    var uploadModal = document.getElementById("uploadModal");
    var editModal = document.getElementById("editModal");
    var uploadForm = document.getElementById("uploadForm");
    var titleInput = document.getElementById("slopTitle");
    var slopInput = document.getElementById("slopFile");
    var dropzone = document.getElementById("dropzone");
    var uploadPreview = document.getElementById("uploadPreview");
    var uploadProgress = document.getElementById("uploadProgress");
    var progressBar = document.getElementById("uploadProgressBar");
    var startUploadBtn = document.getElementById("startUpload");
    var editForm = document.getElementById("editForm");
    var saveEditBtn = document.getElementById("saveEditBtn");

    function notify(message, tone) {
        if (window.AdminPanel) {
            window.AdminPanel.toast(message, tone);
        } else {
            console.error(message);
        }
    }

    // Without the dialog component nothing is deleted: the confirmation is the safeguard.
    function confirmAction(options) {
        if (!window.AdminPanel) {
            notify("The confirmation dialog did not load. Reload the page and try again.", "error");
            return Promise.resolve(false);
        }
        return window.AdminPanel.confirm(options);
    }

    function postForm(url, formData, onOk, onFail) {
        var xhr = new XMLHttpRequest();
        xhr.open("POST", url, true);
        xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
        function fail(message) {
            notify(message, "error");
            if (typeof onFail === "function") onFail();
        }
        xhr.addEventListener("load", function () {
            var resp;
            try {
                resp = JSON.parse(xhr.responseText);
            } catch (err) {
                fail("The server sent an unexpected response.");
                return;
            }
            if (resp.success) {
                onOk(resp);
            } else {
                fail("Failed: " + (resp.message || "Unknown error"));
            }
        });
        xhr.addEventListener("error", function () { fail("Request failed due to a network error."); });
        xhr.send(formData);
    }

    // One dialog open at a time; Escape, the close buttons and a backdrop click all close it.
    var openDialog = null;
    var returnFocus = null;

    function resetUpload() {
        uploadForm.reset();
        uploadPreview.innerHTML = "";
        uploadProgress.hidden = true;
        progressBar.style.width = "0%";
        progressBar.setAttribute("aria-valuenow", "0");
    }

    function showDialog(dialog, focusTarget) {
        openDialog = dialog;
        returnFocus = document.activeElement;
        dialog.style.display = "flex";
        dialog.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        if (focusTarget) focusTarget.focus();
    }

    function hideDialog() {
        if (!openDialog) return;
        openDialog.style.display = "none";
        openDialog.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
        if (openDialog === uploadModal) resetUpload();
        openDialog = null;
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
    }

    document.getElementById("uploadBtn").addEventListener("click", function () {
        showDialog(uploadModal, titleInput);
    });
    ["closeUploadModalBtn", "cancelUploadBtn", "closeEditModalBtn", "cancelEditBtn"].forEach(function (id) {
        document.getElementById(id).addEventListener("click", hideDialog);
    });
    [uploadModal, editModal].forEach(function (dialog) {
        dialog.addEventListener("click", function (e) { if (e.target === dialog) hideDialog(); });
    });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") hideDialog();
    });

    // Upload: pick or drop one .html file, then send it with progress.
    slopInput.addEventListener("change", function () {
        uploadPreview.innerHTML = "";
        var file = slopInput.files[0];
        if (!file) return;
        var item = document.createElement("div");
        item.className = "admin-upload-preview-item";
        var icon = document.createElement("i");
        icon.className = "bi bi-filetype-html";
        icon.setAttribute("aria-hidden", "true");
        item.appendChild(icon);
        item.appendChild(document.createTextNode(file.name + " (" + (file.size / 1024).toFixed(1) + " KB)"));
        uploadPreview.appendChild(item);
        if (!titleInput.value) {
            titleInput.value = file.name.replace(/\.html?$/i, "").replace(/[-_]+/g, " ").trim();
        }
    });

    dropzone.addEventListener("dragover", function (e) {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", function () {
        dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", function (e) {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        if (e.dataTransfer.files.length > 0) {
            slopInput.files = e.dataTransfer.files;
            slopInput.dispatchEvent(new Event("change"));
        }
    });
    dropzone.addEventListener("click", function (e) {
        if (e.target === slopInput) return;
        slopInput.click();
    });

    function uploadFailed(message) {
        notify(message, "error");
        uploadProgress.hidden = true;
    }

    startUploadBtn.addEventListener("click", function () {
        var file = slopInput.files[0];
        if (!file) {
            notify("Choose an .html file first.", "warning");
            return;
        }
        if (!titleInput.value.trim()) {
            notify("Enter a title first.", "warning");
            titleInput.focus();
            return;
        }

        var formData = new FormData(uploadForm);
        formData.append("csrf_token", csrfToken);

        startUploadBtn.disabled = true;
        startUploadBtn.textContent = "Uploading…";
        uploadProgress.hidden = false;

        var xhr = new XMLHttpRequest();
        xhr.open("POST", API + "upload.php", true);
        xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");

        xhr.upload.addEventListener("progress", function (e) {
            if (!e.lengthComputable) return;
            var pct = Math.round((e.loaded / e.total) * 100);
            progressBar.style.width = pct + "%";
            progressBar.setAttribute("aria-valuenow", String(pct));
        });

        xhr.addEventListener("load", function () {
            startUploadBtn.disabled = false;
            startUploadBtn.textContent = "Upload";
            var resp;
            try {
                resp = JSON.parse(xhr.responseText);
            } catch (err) {
                uploadFailed("The upload response was not readable. Check the server log.");
                return;
            }
            if (resp.success) {
                hideDialog();
                window.location.reload();
            } else {
                uploadFailed("Upload failed: " + (resp.message || "Unknown error"));
            }
        });

        xhr.addEventListener("error", function () {
            startUploadBtn.disabled = false;
            startUploadBtn.textContent = "Upload";
            uploadFailed("Upload failed due to a network error.");
        });

        xhr.send(formData);
    });

    // Edit title and description; the slug is fixed after publishing.
    document.querySelectorAll('[data-action="edit"]').forEach(function (button) {
        button.addEventListener("click", function () {
            document.getElementById("editSlopId").value = button.getAttribute("data-id");
            document.getElementById("editTitle").value = button.getAttribute("data-title");
            document.getElementById("editDescription").value = button.getAttribute("data-description");
            document.getElementById("editSlug").value = button.getAttribute("data-slug");
            showDialog(editModal, document.getElementById("editTitle"));
        });
    });

    editForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var formData = new FormData(editForm);
        formData.append("csrf_token", csrfToken);
        saveEditBtn.disabled = true;
        saveEditBtn.textContent = "Saving…";
        postForm(API + "update.php", formData, function () {
            hideDialog();
            window.location.reload();
        }, function () {
            saveEditBtn.disabled = false;
            saveEditBtn.textContent = "Save changes";
        });
    });

    document.querySelectorAll('[data-action="delete"]').forEach(function (button) {
        button.addEventListener("click", function () {
            var id = button.getAttribute("data-id");
            var title = button.getAttribute("data-title") || "this slop";
            confirmAction({
                title: "Delete this slop?",
                message: "Delete “" + title + "”? Its HTML file is removed too. This cannot be undone.",
                confirmLabel: "Delete",
                danger: true
            }).then(function (ok) {
                if (!ok) return;
                var formData = new FormData();
                formData.append("action", "delete");
                formData.append("id", id);
                formData.append("csrf_token", csrfToken);
                postForm(API + "delete.php", formData, function () {
                    window.location.reload();
                });
            });
        });
    });
})();
</script>
<?php
$pageScripts = ob_get_clean();
include __DIR__ . '/../includes/footer.php';
?>
