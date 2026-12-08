<?php
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Papers.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$papersModel = new Papers();
$paperList = $papersModel->getAllPapers();
$maxLabel = Papers::sizeLabel(Papers::MAX_FILE_SIZE);

$page = 'papers';
$pageTitle = 'Papers';
$pageHeader = '<div class="admin-page-header"><div class="admin-page-actions">'
    . '<button type="button" class="admin-btn admin-btn-primary" id="uploadBtn"><i class="bi bi-cloud-upload" aria-hidden="true"></i>Upload PDFs</button>'
    . '</div></div>';
include __DIR__ . '/../includes/header.php';
?>

<?php if (count($paperList) > 0): ?>
<div class="admin-list">
    <table class="admin-table admin-table-stack" aria-label="Papers">
        <thead>
            <tr>
                <th scope="col"><span class="visually-hidden">Page 1</span></th>
                <th scope="col">Title</th>
                <th scope="col">Public page</th>
                <th scope="col">Pages</th>
                <th scope="col">Size</th>
                <th scope="col">Uploaded</th>
                <th scope="col">Actions</th>
            </tr>
        </thead>
        <tbody>
            <?php foreach ($paperList as $item):
                $title = (string)$item['title'];
                $abstract = (string)($item['abstract'] ?? '');
                $cover = Papers::coverUrl($item);
                $created = !empty($item['created_at']) ? strtotime((string)$item['created_at']) : false;
            ?>
                <tr>
                    <td data-label="Page 1">
                        <?php if ($cover): ?>
                            <img class="papers-thumb" src="<?= adminH($cover) ?>" alt="" loading="lazy" width="48" height="64">
                        <?php else: ?>
                            <span class="papers-thumb papers-thumb-empty" aria-hidden="true"><i class="bi bi-file-earmark-pdf"></i></span>
                        <?php endif; ?>
                    </td>
                    <td class="admin-cell-title">
                        <strong><?= adminH($title) ?></strong>
                        <small><?= adminH($item['identifier']) ?><?= $abstract === '' ? ' · no summary yet' : '' ?></small>
                        <?php if ($abstract !== ''): ?>
                            <small><?= adminH(mb_strimwidth($abstract, 0, 140, '…')) ?></small>
                        <?php endif; ?>
                    </td>
                    <td data-label="Public page">
                        <a class="admin-link papers-public-link" href="<?= adminH(Papers::pageUrl($item)) ?>" target="_blank" rel="noopener noreferrer" title="<?= adminH(Papers::pageUrl($item)) ?>">/papers/<?= adminH($item['slug']) ?> <span aria-hidden="true">↗</span></a>
                    </td>
                    <td data-label="Pages" class="admin-nowrap"><?= (int)$item['page_count'] > 0 ? (int)$item['page_count'] : '—' ?></td>
                    <td data-label="Size" class="admin-nowrap"><?= adminH(Papers::sizeLabel((int)$item['file_size'])) ?></td>
                    <td data-label="Uploaded" class="admin-nowrap">
                        <?php if ($created): ?><time datetime="<?= adminH(date('c', $created)) ?>"><?= adminH(date('M j, Y', $created)) ?></time><?php else: ?>—<?php endif; ?>
                    </td>
                    <td class="admin-cell-actions">
                        <div class="admin-action-buttons">
                            <a class="admin-btn admin-btn-secondary admin-btn-icon" href="<?= adminH(Papers::fileUrl($item)) ?>" target="_blank" rel="noopener" title="Open PDF" aria-label="<?= adminH('Open the PDF of ' . $title) ?>"><i class="bi bi-file-earmark-pdf" aria-hidden="true"></i></a>
                            <button type="button" class="admin-btn admin-btn-secondary admin-btn-icon" data-action="edit" title="Edit"
                                aria-label="<?= adminH('Edit ' . $title) ?>"
                                data-id="<?= (int)$item['id'] ?>" data-title="<?= adminH($title) ?>"
                                data-abstract="<?= adminH($abstract) ?>" data-slug="<?= adminH($item['slug']) ?>">
                                <i class="bi bi-pencil" aria-hidden="true"></i>
                            </button>
                            <button type="button" class="admin-btn admin-btn-danger admin-btn-icon" data-action="delete" title="Delete"
                                aria-label="<?= adminH('Delete ' . $title) ?>"
                                data-id="<?= (int)$item['id'] ?>" data-title="<?= adminH($title) ?>">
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
    <?= adminEmptyState('file-earmark-pdf', 'No papers yet. Upload a PDF and its title and abstract are read for you.') ?>
<?php endif; ?>

<!-- Upload dialog -->
<div class="admin-upload-modal" id="uploadModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="uploadModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="uploadModalTitle">Upload papers</h2>
            <button type="button" class="admin-btn-close" id="closeUploadModalBtn" aria-label="Close">&times;</button>
        </div>
        <div class="admin-modal-body">
            <div class="admin-upload-dropzone" id="dropzone" tabindex="0" role="button" aria-describedby="paperFileHint">
                <i class="bi bi-filetype-pdf admin-upload-dropzone-icon" aria-hidden="true"></i>
                <p class="admin-upload-dropzone-text">Drop PDFs here or click to browse</p>
                <p class="admin-upload-dropzone-hint" id="paperFileHint">Up to <?= adminH($maxLabel) ?> each. The title, abstract, page count and a picture of page 1 are read from each PDF; check them before publishing.</p>
                <input type="file" id="paperFiles" accept=".pdf,application/pdf" multiple class="admin-upload-input" tabindex="-1">
            </div>
            <div class="papers-queue" id="queue"></div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelUploadBtn">Cancel</button>
                <button type="button" class="admin-btn admin-btn-primary" id="publishBtn" disabled>Publish</button>
            </div>
        </div>
    </div>
</div>

<!-- Edit dialog -->
<div class="admin-upload-modal" id="editModal" tabindex="-1" aria-hidden="true">
    <div class="admin-upload-modal-content" role="dialog" aria-modal="true" aria-labelledby="editModalTitle">
        <div class="admin-modal-header">
            <h2 class="admin-modal-title" id="editModalTitle">Edit paper</h2>
            <button type="button" class="admin-btn-close" id="closeEditModalBtn" aria-label="Close">&times;</button>
        </div>
        <form id="editForm">
            <div class="admin-modal-body">
                <input type="hidden" id="editId" name="id" value="">
                <div class="admin-form-group">
                    <label for="editTitle" class="admin-form-label">Title <span class="admin-form-required" aria-hidden="true">*</span></label>
                    <input type="text" class="admin-form-control" id="editTitle" name="title" required autocomplete="off" maxlength="255">
                </div>
                <div class="admin-form-group">
                    <label for="editAbstract" class="admin-form-label">Abstract</label>
                    <textarea class="admin-form-control" id="editAbstract" name="abstract" rows="8" maxlength="5000" aria-describedby="editAbstractHelp"></textarea>
                    <small class="admin-form-help" id="editAbstractHelp">Shown on the paper's page; its first sentence or two become the search result description.</small>
                </div>
                <div class="admin-form-group">
                    <label for="editSlug" class="admin-form-label">Public URL slug</label>
                    <input type="text" class="admin-form-control" id="editSlug" disabled aria-describedby="editSlugHelp">
                    <small class="admin-form-help" id="editSlugHelp">The slug stays fixed so links and search results keep working.</small>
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
$extractorUrl = FULL_BASE_PATH . 'assets/js/admin/papers-extract.js?v=' . filemtime(dirname(__DIR__, 3) . '/assets/js/admin/papers-extract.js');
ob_start();
?>
<script type="module">
import { extractPaper } from <?= json_encode($extractorUrl, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?>;

const API = <?= json_encode(FULL_BASE_PATH . 'api/admin/papers/', JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?>;
const MAX_BYTES = <?= (int)Papers::MAX_FILE_SIZE ?>;
const MAX_LABEL = <?= json_encode($maxLabel) ?>;
const csrfToken = document.querySelector("meta[name='csrf-token']")?.getAttribute('content') || '';

const $ = (id) => document.getElementById(id);
const uploadModal = $('uploadModal');
const editModal = $('editModal');
const queueEl = $('queue');
const fileInput = $('paperFiles');
const dropzone = $('dropzone');
const publishBtn = $('publishBtn');
const queue = [];
let publishing = false;

const notify = (message, tone) => (window.AdminPanel ? window.AdminPanel.toast(message, tone) : console.error(message));

function post(url, formData, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        if (onProgress) xhr.upload.addEventListener('progress', (e) => e.lengthComputable && onProgress(e.loaded / e.total));
        xhr.addEventListener('load', () => {
            let resp = null;
            try { resp = JSON.parse(xhr.responseText); } catch (e) { /* reported below */ }
            if (resp && resp.success) resolve(resp);
            else reject(new Error(resp?.message || (xhr.status === 413 ? 'The file is larger than the server accepts.' : 'The server sent an unexpected response (' + xhr.status + ').')));
        });
        xhr.addEventListener('error', () => reject(new Error('Network error.')));
        formData.append('csrf_token', csrfToken);
        xhr.send(formData);
    });
}

// Dialogs: one open at a time; Escape, the close buttons and the backdrop close it.
let openDialog = null;
let returnFocus = null;
function showDialog(dialog, focusTarget) {
    openDialog = dialog;
    returnFocus = document.activeElement;
    dialog.style.display = 'flex';
    dialog.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    focusTarget?.focus();
}
function hideDialog() {
    if (!openDialog || publishing) return;
    openDialog.style.display = 'none';
    openDialog.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (openDialog === uploadModal) { queue.length = 0; queueEl.innerHTML = ''; fileInput.value = ''; refreshPublish(); }
    openDialog = null;
    returnFocus?.focus?.();
}
$('uploadBtn').addEventListener('click', () => showDialog(uploadModal, dropzone));
['closeUploadModalBtn', 'cancelUploadBtn', 'closeEditModalBtn', 'cancelEditBtn'].forEach((id) => $(id).addEventListener('click', hideDialog));
[uploadModal, editModal].forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) hideDialog(); }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideDialog(); });

function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'text') node.textContent = v;
        else node.setAttribute(k, v);
    }
    children.forEach((c) => c && node.appendChild(c));
    return node;
}
const sizeLabel = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const baseName = (file) => file.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim();
// Same cut as Papers::metaDescription(): a word boundary near 155 characters.
const snippet = (text) => {
    const t = text.replace(/\s+/g, ' ').trim();
    if (t.length <= 158) return t;
    const cut = t.slice(0, 155);
    const space = cut.lastIndexOf(' ');
    return (space > 100 ? cut.slice(0, space) : cut).replace(/[ ,;:.\-—]+$/, '') + '…';
};

function setStatus(entry, text, tone) {
    entry.status.textContent = text;
    entry.status.dataset.tone = tone || '';
}
function refreshPublish() {
    const ready = queue.filter((q) => q.state === 'ready');
    publishBtn.disabled = publishing || ready.length === 0 || queue.some((q) => q.state === 'reading');
    publishBtn.textContent = ready.length > 1 ? 'Publish ' + ready.length + ' papers' : 'Publish';
}
// Same rule as seo_title(): the name suffix goes when the whole title would pass 60 characters.
const pageTitle = (name) => {
    const t = (name.replace(/\s+/g, ' ').trim() || 'Untitled');
    if ((t + ' | Yunus Emre Vurgun').length <= 60) return t + ' | Yunus Emre Vurgun';
    if (t.length <= 60) return t;
    return t.slice(0, 59).replace(/\s+\S*$/, '').replace(/[ \t,;:—\-.]+$/, '') + '…';
};
function updateSerp(entry) {
    entry.serpTitle.textContent = pageTitle(entry.title.value);
    entry.serpText.textContent = snippet(entry.abstract.value) || 'No summary: search results will show a generic line.';
}

let counter = 0;
function addFile(file) {
    const n = counter++;
    const entry = { file, state: 'reading', pages: 0, cover: null };
    entry.title = el('input', { type: 'text', class: 'admin-form-control', id: 'qTitle' + n, maxlength: '255', autocomplete: 'off' });
    entry.abstract = el('textarea', { class: 'admin-form-control', id: 'qAbstract' + n, maxlength: '5000', rows: '5' });
    entry.coverBox = el('div', { class: 'papers-item-cover', text: 'Reading…' });
    entry.meta = el('p', { class: 'papers-item-meta', text: file.name + ' · ' + sizeLabel(file.size) });
    entry.status = el('p', { class: 'papers-item-status', role: 'status' });
    entry.serpTitle = el('strong');
    entry.serpText = el('span', { class: 'papers-muted' });
    const remove = el('button', { type: 'button', class: 'admin-btn admin-btn-secondary', text: 'Remove' });
    entry.node = el('div', { class: 'papers-item' }, [
        entry.coverBox,
        el('div', {}, [
            entry.meta,
            el('div', { class: 'admin-form-group' }, [el('label', { class: 'admin-form-label', for: 'qTitle' + n, text: 'Title' }), entry.title]),
            el('div', { class: 'admin-form-group' }, [el('label', { class: 'admin-form-label', for: 'qAbstract' + n, text: 'Abstract' }), entry.abstract]),
            el('div', { class: 'papers-serp', role: 'group', 'aria-label': 'Search result preview' }, [entry.serpTitle, entry.serpText]),
            entry.status,
            remove,
        ]),
    ]);
    remove.addEventListener('click', () => {
        if (publishing) return;
        queue.splice(queue.indexOf(entry), 1);
        entry.node.remove();
        refreshPublish();
    });
    entry.title.addEventListener('input', () => updateSerp(entry));
    entry.abstract.addEventListener('input', () => updateSerp(entry));
    queue.push(entry);
    queueEl.appendChild(entry.node);
    updateSerp(entry);

    const reject = (message) => { entry.state = 'error'; entry.coverBox.textContent = '—'; setStatus(entry, message, 'error'); refreshPublish(); };
    if (!/\.pdf$/i.test(file.name)) return reject('Not a PDF; it will not be published.');
    if (file.size > MAX_BYTES) return reject('Larger than ' + MAX_LABEL + '; it will not be published.');

    setStatus(entry, 'Reading the PDF…');
    refreshPublish();
    extractPaper(file).then((r) => {
        if (!entry.title.value) entry.title.value = r.title || baseName(file);
        if (!entry.abstract.value) entry.abstract.value = r.abstract;
        entry.pages = r.pages;
        entry.cover = r.cover;
        if (r.cover) {
            const img = el('img', { src: URL.createObjectURL(r.cover), alt: 'Page 1 of ' + file.name });
            entry.coverBox.replaceWith(img);
            entry.coverBox = img;
        } else {
            entry.coverBox.textContent = 'No picture';
        }
        entry.meta.textContent = file.name + ' · ' + sizeLabel(file.size) + ' · ' + r.pages + (r.pages === 1 ? ' page' : ' pages');
        setStatus(entry, r.warnings.length ? r.warnings.join(' ') : 'Read. Check the title and abstract, then publish.', r.warnings.length ? 'warn' : 'ok');
    }).catch((err) => {
        console.error(err);
        if (!entry.title.value) entry.title.value = baseName(file);
        entry.coverBox.textContent = 'No picture';
        setStatus(entry, 'The browser could not read this PDF (' + (err.message || err) + '). Type the title and summary yourself; the file still uploads.', 'warn');
    }).finally(() => {
        entry.state = 'ready';
        updateSerp(entry);
        refreshPublish();
    });
}

function addFiles(list) {
    Array.from(list).forEach(addFile);
    fileInput.value = '';
}
fileInput.addEventListener('change', () => addFiles(fileInput.files));
dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('is-dragover'); addFiles(e.dataTransfer.files); });
dropzone.addEventListener('click', (e) => { if (e.target !== fileInput) fileInput.click(); });
dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });

publishBtn.addEventListener('click', async () => {
    const ready = queue.filter((q) => q.state === 'ready');
    if (!ready.length) return;
    publishing = true;
    refreshPublish();
    let failed = 0;
    for (const entry of ready) {
        entry.state = 'sending';
        const fd = new FormData();
        fd.append('paper', entry.file, entry.file.name);
        if (entry.cover) fd.append('cover', entry.cover, 'cover.' + (entry.cover.type === 'image/webp' ? 'webp' : 'jpg'));
        fd.append('title', entry.title.value.trim());
        fd.append('abstract', entry.abstract.value.trim());
        fd.append('page_count', String(entry.pages || 0));
        try {
            const resp = await post(API + 'upload.php', fd, (p) => setStatus(entry, 'Uploading… ' + Math.round(p * 100) + '%'));
            entry.state = 'done';
            setStatus(entry, 'Published at ' + resp.paper.url, 'ok');
        } catch (err) {
            failed++;
            entry.state = 'ready';
            setStatus(entry, 'Not published: ' + err.message, 'error');
        }
    }
    publishing = false;
    refreshPublish();
    if (failed === 0) window.location.reload();
    else notify(failed + (failed === 1 ? ' paper was' : ' papers were') + ' not published. The reason is under each one.', 'error');
});

document.querySelectorAll('[data-action="edit"]').forEach((button) => {
    button.addEventListener('click', () => {
        $('editId').value = button.dataset.id;
        $('editTitle').value = button.dataset.title;
        $('editAbstract').value = button.dataset.abstract;
        $('editSlug').value = button.dataset.slug;
        showDialog(editModal, $('editTitle'));
    });
});
$('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const save = $('saveEditBtn');
    save.disabled = true;
    save.textContent = 'Saving…';
    try {
        await post(API + 'update.php', new FormData($('editForm')));
        window.location.reload();
    } catch (err) {
        notify('Not saved: ' + err.message, 'error');
        save.disabled = false;
        save.textContent = 'Save changes';
    }
});
document.querySelectorAll('[data-action="delete"]').forEach((button) => {
    button.addEventListener('click', async () => {
        if (!window.AdminPanel) return notify('The confirmation dialog did not load. Reload the page and try again.', 'error');
        const ok = await window.AdminPanel.confirm({
            title: 'Delete this paper?',
            message: 'Delete “' + button.dataset.title + '”? The PDF and its page-1 picture are removed too. This cannot be undone.',
            confirmLabel: 'Delete',
            danger: true,
        });
        if (!ok) return;
        const fd = new FormData();
        fd.append('id', button.dataset.id);
        try {
            await post(API + 'delete.php', fd);
            window.location.reload();
        } catch (err) {
            notify('Not deleted: ' + err.message, 'error');
        }
    });
});
</script>
<?php
$pageScripts = ob_get_clean();
include __DIR__ . '/../includes/footer.php';
?>
