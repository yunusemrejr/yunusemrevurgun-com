/** Form validation and explicit, local-only recovery. Publishing requires Save. */
(function ($) {
  'use strict';
  const DRAFT_PENDING_KEY = 'admin-draft-pending';
  const DRAFT_TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'A', 'IMG', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'DIV', 'CODE', 'PRE', 'HR']);
  // Dropped with their content; any other unknown tag keeps only its children.
  const DRAFT_DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'BASE', 'TITLE']);

  // Copies only allow-listed tags, text and safe links/images into `target`.
  function appendCleanDraft(source, target) {
    source.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) { target.append(document.createTextNode(node.nodeValue)); return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName.toUpperCase();
      if (DRAFT_DROP.has(tag)) return;
      if (!DRAFT_TAGS.has(tag)) { appendCleanDraft(node, target); return; }
      const el = document.createElement(tag.toLowerCase());
      if (tag === 'A') {
        const href = AdminPanel.safeUrl(node.getAttribute('href'));
        if (href) { el.setAttribute('href', href); el.setAttribute('rel', 'noopener noreferrer'); }
      } else if (tag === 'IMG') {
        const src = AdminPanel.safeUrl(node.getAttribute('src'));
        if (!src) return;
        el.setAttribute('src', src);
        el.setAttribute('alt', node.getAttribute('alt') || '');
        el.setAttribute('loading', 'lazy');
      }
      appendCleanDraft(node, el);
      target.append(el);
    });
  }

  $.extend(AdminPanel, {
    autoSaveTimeout: null,
    initForms: function () {
      this.setupCSRFTokens();
      this.initSlugGeneration();
      this.draftForm = document.querySelector('.admin-form:has([name="content"]), .blog-admin-form:has([name="content"])');
      this.draftDirty = false;
      this.settlePendingDraft();
      if (this.draftForm) {
        this.restoreLocalDraft();
        this.saveStatus = document.createElement('p');
        this.saveStatus.className = 'admin-save-status';
        this.saveStatus.setAttribute('role', 'status');
        this.draftForm.append(this.saveStatus);
        $(this.draftForm).on('input change', () => {
          this.draftDirty = true;
          this.scheduleAutoSave();
        });
        window.addEventListener('beforeunload', event => {
          if (!this.draftDirty) return;
          this.saveLocalDraft();
          event.preventDefault();
          event.returnValue = '';
        });
      }
      $('.admin-form, .blog-admin-form').on('submit', function (event) {
        if (typeof AdminPanel.syncEditorContent === 'function') AdminPanel.syncEditorContent();
        if (!AdminPanel.validateForm($(this))) { event.preventDefault(); return; }
        // Other handlers can still reject this submission (AJAX forms included).
        queueMicrotask(() => {
          if (event.isDefaultPrevented()) return;
          clearTimeout(AdminPanel.autoSaveTimeout);
          AdminPanel.saveLocalDraft();
          AdminPanel.draftDirty = false;
          // The next page load tells whether the save went through.
          try { sessionStorage.setItem(DRAFT_PENDING_KEY, JSON.stringify({key: AdminPanel.getDraftKey(), at: Date.now()})); } catch (_) {}
        });
      });
    },
    setupCSRFTokens: function () {
      const token = $('meta[name="csrf-token"]').attr('content');
      if (token) $.ajaxSetup({ beforeSend: xhr => xhr.setRequestHeader('X-CSRF-Token', token) });
    },
    validateForm: function ($form) {
      const form = $form[0];
      $form.find('[required]').each(function () { $(this).toggleClass('is-invalid', !this.checkValidity()); });
      if (!form.checkValidity()) { form.reportValidity(); return false; }
      return true;
    },
    scheduleAutoSave: function () {
      if (!this.draftForm || !this.draftDirty) return;
      clearTimeout(this.autoSaveTimeout);
      this.autoSaveTimeout = setTimeout(() => this.performAutoSave(), 1200);
    },
    performAutoSave: function () {
      if (!this.draftDirty) return;
      this.saveLocalDraft();
    },
    autoSave: function () { this.performAutoSave(); },
    initSlugGeneration: function () {
      const $title = $('#title'), $slug = $('#slug');
      // Existing URLs stay stable when an article title is edited.
      if ($slug.val()) $slug.data('manualEdit', true);
      $slug.on('input', function () { $(this).data('manualEdit', true); });
      $title.on('input', function () {
        if (!$slug.data('manualEdit')) $slug.val(AdminPanel.generateSlug($(this).val()));
      });
    },
    generateSlug: function (text) {
      return text.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .trim().replace(/[^a-z0-9\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
    },
    // Link/image allow-list shared by the editors: http(s), mailto, #fragment and
    // same-site paths ("/path"; never "//host" or "/\host"). Returns '' if unsafe.
    safeUrl: function (value) {
      const url = String(value || '').trim();
      // Control characters and spaces are never valid; browsers strip some of
      // them, which would turn "/<tab>/host" into "//host".
      if (!url || /[\u0000-\u0020\u007f\\]/.test(url)) return '';
      return /^(?:https?:\/\/|mailto:|\/(?=[^\/\\])|#)/i.test(url) ? url : '';
    },
    sanitizeDraftHtml: function (html) {
      // DOMParser documents are inert: nothing runs or loads while parsing.
      const doc = new DOMParser().parseFromString('<body>' + html, 'text/html');
      const fragment = document.createDocumentFragment();
      appendCleanDraft(doc.body, fragment);
      return fragment;
    },
    getDraftKey: function () { return 'admin-draft:' + location.pathname + location.search; },
    // Runs on the page after a submit. The saved draft is dropped only when the
    // save went through: a redirect away from the form (not to the login page)
    // or the same form coming back with a success alert. A failed save keeps it.
    settlePendingDraft: function () {
      let pending;
      try {
        pending = JSON.parse(sessionStorage.getItem(DRAFT_PENDING_KEY) || 'null');
        sessionStorage.removeItem(DRAFT_PENDING_KEY);
      } catch (_) { return; }
      if (!pending || typeof pending.key !== 'string' || Date.now() - pending.at > 120000) return;
      const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
      const redirected = !!nav && nav.redirectCount > 0 && !/\/(login|logout)\/?$/.test(location.pathname);
      const sameForm = !!this.draftForm && this.getDraftKey() === pending.key;
      const succeeded = redirected || (sameForm && !!document.querySelector('.admin-alert-success, .blog-admin-alert-success'));
      if (succeeded) { try { localStorage.removeItem(pending.key); } catch (_) {} }
    },
    saveLocalDraft: function () {
      if (!this.draftForm || !this.draftDirty) return;
      const fields = {};
      this.draftForm.querySelectorAll('input[type="text"], input[type="date"], textarea, select').forEach(field => {
        if (field.name) fields[field.name] = field.value;
      });
      const editor = this.draftForm.querySelector('[contenteditable="true"]');
      if (editor) fields.content = editor.innerHTML;
      try {
        localStorage.setItem(this.getDraftKey(), JSON.stringify({savedAt: Date.now(), fields}));
        if (this.saveStatus) this.saveStatus.textContent = 'Draft saved in this browser. Use Save to update the website.';
      } catch (_) {
        if (this.saveStatus) this.saveStatus.textContent = 'Browser draft storage is unavailable. Keep this page open until you save.';
      }
    },
    restoreLocalDraft: function () {
      let saved;
      try { saved = JSON.parse(localStorage.getItem(this.getDraftKey()) || 'null'); } catch (_) { return; }
      if (!saved?.fields || Date.now() - saved.savedAt > 86400000) return;
      // A successful save needs no recovery prompt.
      const differs = Object.entries(saved.fields).some(([name, value]) => {
        const field = Array.from(this.draftForm.elements).find(el => el.name === name);
        return field && field.value !== value;
      });
      if (!differs) return;
      const notice = document.createElement('div');
      notice.className = 'admin-draft-notice';
      const message = document.createElement('p');
      message.textContent = 'A browser draft from ' + new Date(saved.savedAt).toLocaleString() + ' is available.';
      const restore = document.createElement('button');
      restore.type = 'button'; restore.className = 'admin-btn admin-btn-secondary'; restore.textContent = 'Restore draft';
      const discard = document.createElement('button');
      discard.type = 'button'; discard.className = 'admin-btn admin-btn-secondary'; discard.textContent = 'Discard draft';
      restore.addEventListener('click', () => {
        const editor = this.draftForm.querySelector('[contenteditable="true"]');
        for (const [name, value] of Object.entries(saved.fields)) {
          if (editor && name === 'content') continue; // rich content is rebuilt below
          const field = Array.from(this.draftForm.elements).find(el => el.name === name);
          if (field && typeof value === 'string') {
            field.value = value;
            field.dispatchEvent(new Event('input', {bubbles: true}));
          }
        }
        if (editor && typeof saved.fields.content === 'string') {
          editor.replaceChildren(this.sanitizeDraftHtml(saved.fields.content));
          if (typeof this.normalizeEditorImages === 'function') this.normalizeEditorImages();
        }
        this.draftDirty = true;
        if (typeof this.syncEditorContent === 'function') this.syncEditorContent();
        notice.remove();
      });
      discard.addEventListener('click', () => {
        try { localStorage.removeItem(this.getDraftKey()); } catch (_) {}
        notice.remove();
      });
      notice.append(message, restore, discard);
      this.draftForm.before(notice);
    }
  });
  $(function () { AdminPanel.initForms(); });
})(jQuery);
