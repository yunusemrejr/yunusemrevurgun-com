/* Accessibility for the existing custom upload/edit dialogs; close handlers retain ownership of cancellation. */
(() => {
  let trigger = null;
  const active = [];
  document.addEventListener('click', event => {
    if (!event.target.closest('.admin-upload-modal')) trigger = event.target.closest('button, a[href]') || document.activeElement;
  }, true);
  document.querySelectorAll('.admin-upload-modal').forEach((modal, index) => {
    const title = modal.querySelector('h2, h3, .admin-modal-title');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    if (title) {
      if (!title.id) title.id = 'admin-dialog-title-' + index;
      modal.setAttribute('aria-labelledby', title.id);
    }
    const close = modal.querySelector('.admin-btn-close');
    if (close && !close.getAttribute('aria-label')) close.setAttribute('aria-label', 'Close dialog');
    let visible = false, previousFocus;
    function sync() {
      const isVisible = getComputedStyle(modal).display !== 'none' && getComputedStyle(modal).visibility !== 'hidden';
      if (isVisible === visible) return;
      visible = isVisible;
      modal.setAttribute('aria-hidden', String(!visible));
      if (visible) {
        previousFocus = trigger || document.activeElement;
        active.push(modal);
        if (!modal.contains(document.activeElement)) (modal.querySelector('input:not([type=hidden]), textarea, select, button') || modal).focus();
      } else {
        const i = active.indexOf(modal);
        if (i !== -1) active.splice(i, 1);
        if (previousFocus?.isConnected) previousFocus.focus();
      }
    }
    modal.setAttribute('aria-hidden', 'true');
    new MutationObserver(sync).observe(modal, {attributes: true, attributeFilter: ['style', 'class']});
    sync();
  });
  document.addEventListener('keydown', event => {
    const modal = active[active.length - 1];
    if (!modal) return;
    // an open confirm dialog sits above the modal and takes Escape itself
    if (document.querySelector('dialog.admin-dialog[open]')) return;
    if (event.key === 'Escape') {
      const close = modal.querySelector('.admin-btn-close');
      if (close && !close.disabled) { event.preventDefault(); event.stopImmediatePropagation(); close.click(); }
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
  }, true);
})();

/* Confirm dialog and data-confirm.
 *   AdminPanel.confirm({ title, message, confirmLabel, cancelLabel, danger }) -> Promise<boolean>
 *   <form data-confirm="Delete this?" data-confirm-label="Delete" data-confirm-tone="danger"> ... </form>
 *   <button|a data-confirm="..."> works the same on a button or a link. */
(() => {
  let dialog = null;
  let chain = Promise.resolve();

  function build() {
    const el = document.createElement('dialog');
    el.className = 'admin-dialog';
    el.setAttribute('aria-labelledby', 'adminDialogTitle');
    el.setAttribute('aria-describedby', 'adminDialogMessage');
    el.innerHTML =
      '<form method="dialog" class="admin-dialog-form">' +
      '<div class="admin-dialog-body"><h2 class="admin-dialog-title" id="adminDialogTitle"></h2>' +
      '<p class="admin-dialog-message" id="adminDialogMessage"></p></div>' +
      '<div class="admin-dialog-actions">' +
      '<button type="button" class="admin-btn admin-btn-secondary" data-dialog-cancel></button>' +
      '<button type="button" class="admin-btn" data-dialog-ok></button></div></form>';
    document.body.appendChild(el);
    return el;
  }

  function show(options) {
    if (typeof HTMLDialogElement === 'undefined') {
      return Promise.resolve(window.confirm(options.message || options.title || 'Are you sure?'));
    }
    dialog = dialog || build();
    const title = dialog.querySelector('.admin-dialog-title');
    const message = dialog.querySelector('.admin-dialog-message');
    const ok = dialog.querySelector('[data-dialog-ok]');
    const cancel = dialog.querySelector('[data-dialog-cancel]');
    title.textContent = options.title || 'Please confirm';
    message.textContent = options.message || '';
    message.hidden = !options.message;
    cancel.textContent = options.cancelLabel || 'Cancel';
    ok.textContent = options.confirmLabel || 'Confirm';
    ok.className = 'admin-btn ' + (options.danger ? 'admin-btn-danger-solid' : 'admin-btn-primary');

    return new Promise(resolve => {
      let result = false;
      const onOk = () => { result = true; dialog.close(); };
      const onCancel = () => dialog.close();
      const onBackdrop = event => { if (event.target === dialog) dialog.close(); };
      const onClose = () => {
        ok.removeEventListener('click', onOk);
        cancel.removeEventListener('click', onCancel);
        dialog.removeEventListener('click', onBackdrop);
        dialog.removeEventListener('close', onClose);
        resolve(result);
      };
      ok.addEventListener('click', onOk);
      cancel.addEventListener('click', onCancel);
      dialog.addEventListener('click', onBackdrop);
      dialog.addEventListener('close', onClose);
      dialog.showModal();
      (options.danger ? cancel : ok).focus();
    });
  }

  window.AdminPanel = window.AdminPanel || {};
  window.AdminPanel.confirm = function (options) {
    const opts = typeof options === 'string' ? { message: options } : (options || {});
    const next = chain.then(() => show(opts));
    chain = next.catch(() => {});
    return next;
  };

  const optionsFrom = el => ({
    title: el.dataset.confirmTitle || 'Please confirm',
    message: el.dataset.confirm,
    confirmLabel: el.dataset.confirmLabel || 'Continue',
    danger: el.dataset.confirmTone === 'danger'
  });

  document.addEventListener('click', event => {
    const el = event.target.closest('a[data-confirm], button[data-confirm]');
    if (!el) return;
    if (el.dataset.confirmed === '1') { delete el.dataset.confirmed; return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    window.AdminPanel.confirm(optionsFrom(el)).then(ok => {
      if (!ok) return;
      el.dataset.confirmed = '1';
      el.click();
    });
  }, true);

  document.addEventListener('submit', event => {
    const form = event.target;
    if (!form.matches || !form.matches('form[data-confirm]')) return;
    if (form.dataset.confirmed === '1') { delete form.dataset.confirmed; return; }
    if (event.submitter && event.submitter.hasAttribute('data-confirm')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.AdminPanel.confirm(optionsFrom(form)).then(ok => {
      if (!ok) return;
      form.dataset.confirmed = '1';
      if (form.requestSubmit) form.requestSubmit(event.submitter || undefined);
      else form.submit();
    });
  }, true);
})();
