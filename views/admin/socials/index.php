<?php
/**
 * Admin — Socials
 * CRUD for the site-wide social profile links (site footer, contact page,
 * /more listing, home JSON-LD).
 */
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Socials.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$socials = new Socials();
$list = $socials->getAll();

$visibilityLabels = [
    Socials::VIS_BOTH => 'Footer and contact',
    Socials::VIS_FOOTER => 'Footer only',
    Socials::VIS_CONTACT => 'Contact page only',
];

$page = 'socials';
$pageTitle = 'Socials';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<button type="button" class="admin-btn admin-btn-primary" id="addSocialBtn"><i class="bi bi-plus-lg" aria-hidden="true"></i>Add Social</button>'
    . '</div></div>';
include __DIR__ . '/../includes/header.php';
?>

<p class="admin-list-note">Shown in the site footer, on the contact page and in the /more Socials list. Inactive entries are hidden everywhere. Popup entries (the X joke button) appear only in the footer and have no URL.</p>

<?php if (count($list) > 0): ?>
<div class="admin-list">
    <table class="admin-table admin-table-stack" aria-label="Social profiles">
        <thead>
            <tr>
                <th scope="col">Social</th>
                <th scope="col">URL</th>
                <th scope="col">Type</th>
                <th scope="col">Shown in</th>
                <th scope="col">Status</th>
                <th scope="col">Sort</th>
                <th scope="col">Actions</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($list as $item):
                $name = trim((string)($item['name'] ?? '')) !== '' ? (string)$item['name'] : 'Untitled';
                $handle = trim((string)($item['handle'] ?? ''));
                $url = (string)($item['url'] ?? '');
                $isPopup = $item['kind'] === Socials::KIND_POPUP;
                $isActive = (bool)$item['active'];
                $showsLink = !$isPopup && preg_match('#^https?://#i', $url) === 1;
                $visibility = $visibilityLabels[$item['visibility']] ?? (string)$item['visibility'];
            ?>
                <tr data-id="<?= (int)$item['id'] ?>"<?= $isActive ? '' : ' class="is-inactive"' ?>>
                    <td class="admin-cell-title">
                        <div class="soc-entry">
                            <span class="soc-icon"><?= Socials::iconSvg($item['icon'] ?? 'link') ?></span>
                            <span class="soc-text">
                                <strong class="soc-name"><?= adminH($name) ?></strong>
                                <?php if ($handle !== ''): ?>
                                    <span class="soc-handle"><?= adminH($handle) ?></span>
                                <?php endif; ?>
                            </span>
                        </div>
                    </td>
                    <td data-label="URL">
                        <?php if ($showsLink): ?>
                            <a class="soc-url" href="<?= adminH($url) ?>" target="_blank" rel="noopener noreferrer"><?= adminH(mb_strimwidth(preg_replace('#^https?://#i', '', $url), 0, 40, '…')) ?></a>
                        <?php else: ?>
                            <span class="admin-text-muted">No URL</span>
                        <?php endif; ?>
                    </td>
                    <td data-label="Type"><span class="admin-badge admin-badge-secondary"><?= $isPopup ? 'Popup' : 'Link' ?></span></td>
                    <td data-label="Shown in"><?= adminH($visibility) ?></td>
                    <td data-label="Status"><span class="admin-badge<?= $isActive ? ' admin-badge-success' : ' admin-badge-secondary' ?>"><?= $isActive ? 'Active' : 'Inactive' ?></span></td>
                    <td data-label="Sort" class="soc-sort"><?= (int)$item['sort_order'] ?></td>
                    <td class="admin-cell-actions">
                        <div class="admin-action-buttons">
                            <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="edit" title="Edit"
                                aria-label="<?= adminH('Edit ' . $name) ?>"
                                data-id="<?= (int)$item['id'] ?>"
                                data-name="<?= adminH($item['name'] ?? '') ?>"
                                data-url="<?= adminH($url) ?>"
                                data-handle="<?= adminH($item['handle'] ?? '') ?>"
                                data-icon="<?= adminH($item['icon'] ?? 'link') ?>"
                                data-kind="<?= adminH($item['kind'] ?? 'link') ?>"
                                data-visibility="<?= adminH($item['visibility'] ?? 'both') ?>"
                                data-active="<?= $isActive ? '1' : '0' ?>"
                                data-sort="<?= (int)$item['sort_order'] ?>">
                                <i class="bi bi-pencil" aria-hidden="true"></i>
                            </button>
                            <button type="button" class="admin-btn admin-btn-danger admin-btn-icon" data-action="delete" title="Delete"
                                aria-label="<?= adminH('Delete ' . $name) ?>"
                                data-id="<?= (int)$item['id'] ?>"
                                data-name="<?= adminH($name) ?>">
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
    <?= adminEmptyState('share', 'No socials yet. Add the first profile you want visitors to find.') ?>
<?php endif; ?>

<!-- Add / Edit dialog -->
<div class="admin-upload-modal" id="socialModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="socialModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="socialModalTitle">Add Social</h2>
            <button type="button" class="admin-btn-close" id="closeSocialModalBtn" aria-label="Close">&times;</button>
        </div>
        <form id="socialForm">
            <div class="admin-modal-body">
                <input type="hidden" id="socId" name="id" value="">

                <div class="admin-form-group">
                    <label for="socName" class="admin-form-label">Name <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <input type="text" class="admin-form-control" id="socName" name="name" placeholder="GitHub" required autocomplete="off">
                </div>

                <div class="admin-form-group">
                    <label for="socKind" class="admin-form-label">Type</label>
                    <select class="admin-form-control" id="socKind" name="kind" aria-describedby="socKindHelp">
                        <option value="link">Link (opens a profile)</option>
                        <option value="popup">Popup (footer joke button, such as X)</option>
                    </select>
                    <small class="admin-form-help" id="socKindHelp">Popup entries appear only in the footer and ignore the URL.</small>
                </div>

                <div class="admin-form-group">
                    <label for="socUrl" class="admin-form-label">URL</label>
                    <input type="url" class="admin-form-control" id="socUrl" name="url" placeholder="https://github.com/username" autocomplete="off" aria-describedby="socUrlHelp">
                    <small class="admin-form-help" id="socUrlHelp">Required for link-type socials.</small>
                </div>

                <div class="admin-form-group">
                    <label for="socHandle" class="admin-form-label">Handle or display text</label>
                    <input type="text" class="admin-form-control" id="socHandle" name="handle" placeholder="@username" autocomplete="off" aria-describedby="socHandleHelp">
                    <small class="admin-form-help" id="socHandleHelp">Shown on the contact page and the /more list, for example @yunusemrejr or "Profile".</small>
                </div>

                <div class="admin-form-group">
                    <label for="socIcon" class="admin-form-label">Icon</label>
                    <div class="soc-icon-picker">
                        <select class="admin-form-control" id="socIcon" name="icon" aria-describedby="socIconHelp"></select>
                        <span class="soc-icon-preview" id="socIconPreview" aria-hidden="true"></span>
                    </div>
                    <small class="admin-form-help" id="socIconHelp">The brand icon in the footer and the /more list. Link is the generic fallback.</small>
                </div>

                <div class="admin-form-group">
                    <label for="socVisibility" class="admin-form-label">Shown in</label>
                    <select class="admin-form-control" id="socVisibility" name="visibility" aria-describedby="socVisibilityHelp">
                        <option value="<?= adminH(Socials::VIS_BOTH) ?>"><?= adminH($visibilityLabels[Socials::VIS_BOTH]) ?></option>
                        <option value="<?= adminH(Socials::VIS_FOOTER) ?>"><?= adminH($visibilityLabels[Socials::VIS_FOOTER]) ?></option>
                        <option value="<?= adminH(Socials::VIS_CONTACT) ?>"><?= adminH($visibilityLabels[Socials::VIS_CONTACT]) ?></option>
                    </select>
                    <small class="admin-form-help" id="socVisibilityHelp">Active entries always appear in the /more Socials list too.</small>
                </div>

                <div class="admin-form-group">
                    <label for="socSort" class="admin-form-label">Sort order</label>
                    <input type="number" class="admin-form-control" id="socSort" name="sort_order" value="0" min="0" max="9999" autocomplete="off" aria-describedby="socSortHelp">
                    <small class="admin-form-help" id="socSortHelp">Lower numbers come first.</small>
                </div>

                <div class="admin-form-check">
                    <input type="checkbox" class="admin-form-check-input" id="socActive" name="active" value="1" checked>
                    <label class="admin-form-check-label" for="socActive">Active (shown on the site)</label>
                </div>
            </div>
            <div class="admin-modal-footer">
                <div class="admin-upload-buttons">
                    <button type="button" class="admin-btn admin-btn-secondary" id="cancelSocialBtn">Cancel</button>
                    <button type="submit" class="admin-btn admin-btn-primary" id="saveSocialBtn">Save</button>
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
    var API = <?= json_encode(FULL_BASE_PATH . 'api/admin/socials/', JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;
    var ICONS = <?= json_encode(Socials::icons(), JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;
    var csrfMeta = document.querySelector("meta[name='csrf-token']");
    var csrfToken = csrfMeta ? csrfMeta.getAttribute("content") : "";

    var modal = document.getElementById("socialModal");
    var modalTitle = document.getElementById("socialModalTitle");
    var form = document.getElementById("socialForm");
    var idInput = document.getElementById("socId");
    var kindSelect = document.getElementById("socKind");
    var urlInput = document.getElementById("socUrl");
    var urlHelp = document.getElementById("socUrlHelp");
    var iconSelect = document.getElementById("socIcon");
    var iconPreview = document.getElementById("socIconPreview");
    var visibilitySelect = document.getElementById("socVisibility");
    var saveBtn = document.getElementById("saveSocialBtn");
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

    function post(url, fd, onOk, onFail) {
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
        xhr.send(fd);
    }

    // Icon options come from the server's own icon catalogue.
    Object.keys(ICONS).forEach(function (key) {
        var opt = document.createElement("option");
        opt.value = key;
        opt.textContent = key.charAt(0).toUpperCase() + key.slice(1);
        iconSelect.appendChild(opt);
    });

    function renderIconPreview(key) {
        var data = ICONS[key] || ICONS.link;
        // The paths are the server's own icon catalogue, never user input.
        iconPreview.innerHTML = "<svg viewBox=\"" + data[0] + "\" fill=\"currentColor\" aria-hidden=\"true\">" + data[1] + "</svg>";
    }

    function syncKindFields() {
        var popup = kindSelect.value === "popup";
        urlInput.disabled = popup;
        urlInput.required = !popup;
        urlHelp.textContent = popup ? "Popup entries have no URL." : "Required for link-type socials.";
        if (popup) urlInput.value = "";
    }

    function openModal(data) {
        form.reset();
        if (data) {
            modalTitle.textContent = "Edit Social";
            idInput.value = data.id;
            document.getElementById("socName").value = data.name;
            kindSelect.value = data.kind;
            syncKindFields();
            if (data.kind !== "popup") urlInput.value = data.url;
            document.getElementById("socHandle").value = data.handle;
            iconSelect.value = data.icon;
            visibilitySelect.value = data.visibility;
            document.getElementById("socSort").value = data.sort;
            document.getElementById("socActive").checked = data.active === "1";
        } else {
            modalTitle.textContent = "Add Social";
            idInput.value = "";
            kindSelect.value = "link";
            syncKindFields();
            iconSelect.value = "github";
            visibilitySelect.value = "both";
            document.getElementById("socSort").value = "0";
            document.getElementById("socActive").checked = true;
        }
        renderIconPreview(iconSelect.value);
        returnFocus = document.activeElement;
        modal.style.display = "flex";
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        document.getElementById("socName").focus();
    }

    function closeModal() {
        if (modal.style.display !== "flex") return;
        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
    }

    document.getElementById("addSocialBtn").addEventListener("click", function () { openModal(null); });
    document.getElementById("closeSocialModalBtn").addEventListener("click", closeModal);
    document.getElementById("cancelSocialBtn").addEventListener("click", closeModal);
    modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeModal();
    });
    kindSelect.addEventListener("change", syncKindFields);
    iconSelect.addEventListener("change", function () { renderIconPreview(this.value); });

    document.querySelectorAll('[data-action="edit"]').forEach(function (btn) {
        btn.addEventListener("click", function () {
            openModal({
                id: btn.getAttribute("data-id"),
                name: btn.getAttribute("data-name"),
                url: btn.getAttribute("data-url"),
                handle: btn.getAttribute("data-handle"),
                icon: btn.getAttribute("data-icon"),
                kind: btn.getAttribute("data-kind"),
                visibility: btn.getAttribute("data-visibility"),
                active: btn.getAttribute("data-active"),
                sort: btn.getAttribute("data-sort")
            });
        });
    });

    document.querySelectorAll('[data-action="delete"]').forEach(function (btn) {
        btn.addEventListener("click", function () {
            var id = btn.getAttribute("data-id");
            var name = btn.getAttribute("data-name") || "this social";
            confirmAction({
                title: "Delete this social?",
                message: "Delete “" + name + "” permanently? This cannot be undone.",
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
