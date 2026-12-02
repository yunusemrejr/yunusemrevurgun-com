<?php
/**
 * Admin — Downloads
 * CRUD for the public /downloads page (desktop/offline apps). Files are hosted
 * externally (GitHub); only metadata + thumbnails are stored here.
 */
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Downloads.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$downloads = new Downloads();
$list = $downloads->getAllDownloads();
$thumbBase = FULL_BASE_PATH . Downloads::UPLOAD_DIR . '/';

$page = 'downloads';
$pageTitle = 'Downloads';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<button type="button" class="admin-btn admin-btn-primary" id="addDownloadBtn"><i class="bi bi-plus-lg" aria-hidden="true"></i>Add Download</button>'
    . '</div></div>';
include __DIR__ . '/../includes/header.php';
?>

<p class="admin-list-note">The app files stay on GitHub. This list keeps only the details and thumbnails.</p>

<?php if (count($list) > 0): ?>
<div class="admin-list">
    <table class="admin-table admin-table-stack" aria-label="Downloads">
        <thead>
            <tr>
                <th scope="col">App</th>
                <th scope="col">Platforms</th>
                <th scope="col">Source</th>
                <th scope="col">Added</th>
                <th scope="col">Actions</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($list as $item):
                $title = trim((string)($item['title'] ?? '')) !== '' ? (string)$item['title'] : 'Untitled';
                $description = trim((string)($item['description'] ?? ''));
                $platforms = Downloads::decodeList($item['platforms'] ?? null);
                $dependencies = Downloads::decodeList($item['dependencies'] ?? null);
                $hasThumb = !empty($item['thumbnail']);
                $thumbUrl = $hasThumb ? $thumbBase . rawurlencode((string)$item['thumbnail']) : '';
                $sourceUrl = (string)($item['download_url'] ?? '');
                // Only http(s) links become anchors; anything else is shown as plain text.
                $sourceIsLink = preg_match('#^https?://#i', $sourceUrl) === 1;
                $sourceLabel = mb_strimwidth(preg_replace('#^https?://#i', '', $sourceUrl), 0, 40, '…');
                $created = !empty($item['created_at']) ? strtotime((string)$item['created_at']) : false;
            ?>
                <tr data-id="<?= (int)$item['id'] ?>">
                    <td class="admin-cell-title">
                        <div class="dl-app">
                            <?php if ($hasThumb): ?>
                                <img class="dl-thumb" src="<?= adminH($thumbUrl) ?>" alt="" width="56" height="56" loading="lazy">
                            <?php else: ?>
                                <span class="dl-thumb dl-thumb-empty" aria-hidden="true"><i class="bi bi-box-arrow-down"></i></span>
                            <?php endif; ?>
                            <span class="dl-app-text">
                                <strong class="dl-app-title"><?= adminH($title) ?></strong>
                                <?php if ($description !== ''): ?>
                                    <span class="dl-app-desc"><?= adminH(mb_strimwidth($description, 0, 140, '…')) ?></span>
                                <?php endif; ?>
                                <?php if (!empty($dependencies)): ?>
                                    <span class="dl-app-deps"><i class="bi bi-box-seam" aria-hidden="true"></i><?= adminH(implode(', ', $dependencies)) ?></span>
                                <?php endif; ?>
                            </span>
                        </div>
                    </td>
                    <td data-label="Platforms">
                        <?php if (!empty($platforms)): ?>
                            <div class="dl-platforms">
                                <?php foreach ($platforms as $platform): ?>
                                    <span class="admin-badge admin-badge-secondary"><?= adminH($platform) ?></span>
                                <?php endforeach; ?>
                            </div>
                        <?php else: ?>
                            <span class="admin-text-muted">Not listed</span>
                        <?php endif; ?>
                    </td>
                    <td data-label="Source">
                        <?php if ($sourceIsLink): ?>
                            <a class="dl-source" href="<?= adminH($sourceUrl) ?>" target="_blank" rel="noopener noreferrer">
                                <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i><span><?= adminH($sourceLabel) ?></span>
                            </a>
                        <?php else: ?>
                            <span class="admin-text-muted"><?= adminH($sourceUrl) ?></span>
                        <?php endif; ?>
                    </td>
                    <td data-label="Added" class="admin-nowrap">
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
                                data-url="<?= adminH($sourceUrl) ?>"
                                data-description="<?= adminH($item['description'] ?? '') ?>"
                                data-platforms="<?= adminH(implode(', ', $platforms)) ?>"
                                data-dependencies="<?= adminH(implode(', ', $dependencies)) ?>"
                                data-thumbnail="<?= adminH($thumbUrl) ?>">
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
    <?= adminEmptyState('box-arrow-down', 'No downloads yet. Add the first desktop app you publish.') ?>
<?php endif; ?>

<!-- Add / Edit dialog -->
<div class="admin-upload-modal" id="downloadModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="downloadModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="downloadModalTitle">Add Download</h2>
            <button type="button" class="admin-btn-close" id="closeDownloadModalBtn" aria-label="Close">&times;</button>
        </div>
        <form id="downloadForm">
            <div class="admin-modal-body">
                <input type="hidden" id="dlId" name="id" value="">
                <input type="hidden" id="dlRemoveThumbnail" name="remove_thumbnail" value="0">

                <div class="admin-form-group">
                    <label for="dlTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <input type="text" class="admin-form-control" id="dlTitle" name="title" placeholder="App name" required autocomplete="off">
                </div>

                <div class="admin-form-group">
                    <label for="dlUrl" class="admin-form-label">Download URL <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <input type="url" class="admin-form-control" id="dlUrl" name="download_url" placeholder="https://github.com/user/repo/releases" required autocomplete="off" aria-describedby="dlUrlHelp">
                    <small class="admin-form-help" id="dlUrlHelp">The GitHub release or repository. The files are not hosted here.</small>
                </div>

                <div class="admin-form-group">
                    <label for="dlDescription" class="admin-form-label">Description</label>
                    <textarea class="admin-form-control" id="dlDescription" name="description" rows="3" placeholder="What does this app do?"></textarea>
                </div>

                <div class="admin-form-group">
                    <label for="dlPlatforms" class="admin-form-label">Supported platforms</label>
                    <input type="text" class="admin-form-control" id="dlPlatforms" name="platforms" placeholder="Windows, macOS, Linux" autocomplete="off" aria-describedby="dlPlatformsHelp">
                    <small class="admin-form-help" id="dlPlatformsHelp">Comma-separated.</small>
                </div>

                <div class="admin-form-group">
                    <label for="dlDependencies" class="admin-form-label">Required dependencies</label>
                    <input type="text" class="admin-form-control" id="dlDependencies" name="dependencies" placeholder=".NET 8 Runtime, Visual C++ Redistributable" autocomplete="off" aria-describedby="dlDependenciesHelp">
                    <small class="admin-form-help" id="dlDependenciesHelp">Comma-separated. Anything the user must install first.</small>
                </div>

                <div class="admin-form-group">
                    <label for="dlThumbnail" class="admin-form-label">Thumbnail</label>
                    <div class="admin-upload-dropzone" id="dlDropzone">
                        <i class="bi bi-image admin-upload-dropzone-icon" aria-hidden="true"></i>
                        <p class="admin-upload-dropzone-text">Drop an image here or click to browse</p>
                        <p class="admin-upload-dropzone-hint" id="dlThumbHint">JPG, PNG, WebP or GIF. Up to 5 MB.</p>
                        <input type="file" id="dlThumbnail" name="thumbnail" accept=".jpg,.jpeg,.png,.webp,.gif" class="admin-upload-input" aria-describedby="dlThumbHint">
                    </div>
                    <div class="dl-preview" id="dlPreview" hidden>
                        <img id="dlPreviewImg" alt="Thumbnail preview" width="80" height="80">
                        <button type="button" class="admin-btn admin-btn-warning admin-btn-sm" id="dlRemoveThumbBtn" hidden>
                            <i class="bi bi-x-circle" aria-hidden="true"></i>Remove thumbnail
                        </button>
                    </div>
                </div>
            </div>
            <div class="admin-modal-footer">
                <div class="admin-upload-buttons">
                    <button type="button" class="admin-btn admin-btn-secondary" id="cancelDownloadBtn">Cancel</button>
                    <button type="submit" class="admin-btn admin-btn-primary" id="saveDownloadBtn">Save</button>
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
    var API = <?= json_encode(FULL_BASE_PATH . 'api/admin/downloads/', JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;
    var csrfMeta = document.querySelector("meta[name='csrf-token']");
    var csrfToken = csrfMeta ? csrfMeta.getAttribute("content") : "";

    var modal = document.getElementById("downloadModal");
    var modalTitle = document.getElementById("downloadModalTitle");
    var form = document.getElementById("downloadForm");
    var idInput = document.getElementById("dlId");
    var removeThumbInput = document.getElementById("dlRemoveThumbnail");
    var fileInput = document.getElementById("dlThumbnail");
    var dropzone = document.getElementById("dlDropzone");
    var preview = document.getElementById("dlPreview");
    var previewImg = document.getElementById("dlPreviewImg");
    var removeThumbBtn = document.getElementById("dlRemoveThumbBtn");
    var saveBtn = document.getElementById("saveDownloadBtn");

    var existingThumbUrl = "";   // thumbnail already saved on the server (edit mode)
    var pendingFile = null;      // newly selected file in this session
    var removed = false;         // user asked to remove the existing thumbnail
    var returnFocus = null;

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

    function post(url, formData, onOk, onFail) {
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

    function renderPreview() {
        if (pendingFile) {
            var reader = new FileReader();
            reader.onload = function (e) { previewImg.src = e.target.result; };
            reader.readAsDataURL(pendingFile);
            removeThumbBtn.hidden = true;
            preview.hidden = false;
        } else if (existingThumbUrl && !removed) {
            previewImg.src = existingThumbUrl;
            removeThumbBtn.hidden = false;
            preview.hidden = false;
        } else {
            previewImg.removeAttribute("src");
            removeThumbBtn.hidden = true;
            preview.hidden = true;
        }
    }

    function openModal(data) {
        form.reset();
        pendingFile = null;
        removed = false;
        removeThumbInput.value = "0";
        if (data) {
            modalTitle.textContent = "Edit Download";
            idInput.value = data.id;
            document.getElementById("dlTitle").value = data.title;
            document.getElementById("dlUrl").value = data.url;
            document.getElementById("dlDescription").value = data.description;
            document.getElementById("dlPlatforms").value = data.platforms;
            document.getElementById("dlDependencies").value = data.dependencies;
            existingThumbUrl = data.thumbnail || "";
        } else {
            modalTitle.textContent = "Add Download";
            idInput.value = "";
            existingThumbUrl = "";
        }
        renderPreview();
        returnFocus = document.activeElement;
        modal.style.display = "flex";
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        document.getElementById("dlTitle").focus();
    }

    function closeModal() {
        if (modal.style.display !== "flex") return;
        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
        pendingFile = null;
        existingThumbUrl = "";
        removed = false;
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
    }

    document.getElementById("addDownloadBtn").addEventListener("click", function () { openModal(null); });
    document.getElementById("closeDownloadModalBtn").addEventListener("click", closeModal);
    document.getElementById("cancelDownloadBtn").addEventListener("click", closeModal);
    modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeModal();
    });

    // File selection. The input is visually hidden but keyboard reachable; the dropzone shows its focus.
    fileInput.addEventListener("change", function () {
        pendingFile = fileInput.files[0] || null;
        removed = false;
        removeThumbInput.value = "0";
        renderPreview();
    });
    dropzone.addEventListener("click", function (e) {
        if (e.target === fileInput) return;
        fileInput.click();
    });
    dropzone.addEventListener("dragover", function (e) { e.preventDefault(); dropzone.classList.add("is-dragover"); });
    dropzone.addEventListener("dragleave", function () { dropzone.classList.remove("is-dragover"); });
    dropzone.addEventListener("drop", function (e) {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        if (e.dataTransfer.files.length > 0) {
            fileInput.files = e.dataTransfer.files;
            fileInput.dispatchEvent(new Event("change"));
        }
    });

    removeThumbBtn.addEventListener("click", function () {
        removed = true;
        pendingFile = null;
        fileInput.value = "";
        removeThumbInput.value = "1";
        renderPreview();
    });

    // Edit buttons populate the dialog from their data attributes.
    document.querySelectorAll('[data-action="edit"]').forEach(function (btn) {
        btn.addEventListener("click", function () {
            openModal({
                id: btn.getAttribute("data-id"),
                title: btn.getAttribute("data-title"),
                url: btn.getAttribute("data-url"),
                description: btn.getAttribute("data-description"),
                platforms: btn.getAttribute("data-platforms"),
                dependencies: btn.getAttribute("data-dependencies"),
                thumbnail: btn.getAttribute("data-thumbnail")
            });
        });
    });

    document.querySelectorAll('[data-action="delete"]').forEach(function (btn) {
        btn.addEventListener("click", function () {
            var id = btn.getAttribute("data-id");
            var title = btn.getAttribute("data-title") || "this download";
            confirmAction({
                title: "Delete this download?",
                message: "Delete “" + title + "” permanently? This cannot be undone.",
                confirmLabel: "Delete",
                danger: true
            }).then(function (ok) {
                if (!ok) return;
                var fd = new FormData();
                fd.append("id", id);
                fd.append("csrf_token", csrfToken);
                post(API + "delete.php", fd, function () {
                    window.location.reload();
                });
            });
        });
    });

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(form);
        fd.append("csrf_token", csrfToken);
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving…";
        post(API + "save.php", fd, function () {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save";
            closeModal();
            window.location.reload();
        }, function () {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save";
        });
    });
})();
</script>
<?php
$pageScripts = ob_get_clean();
include __DIR__ . '/../includes/footer.php';
?>
