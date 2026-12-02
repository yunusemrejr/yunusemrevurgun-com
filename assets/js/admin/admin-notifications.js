/**
 * Admin notifications: toasts.
 * Requires: admin-core.js
 *
 *   AdminPanel.toast('Saved', 'success');   // success | error | warning | info
 *   AdminPanel.showNotification(message, type)  // older name, same result
 */
(function ($) {
    'use strict';

    var ICONS = {
        success: 'check-circle',
        error: 'exclamation-octagon',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    var LIFETIME = { success: 5000, info: 5000, warning: 8000, error: 10000 };
    var MAX_VISIBLE = 4;

    function region() {
        var el = document.getElementById('adminToasts');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'adminToasts';
        el.className = 'admin-toasts';
        document.body.appendChild(el);
        return el;
    }

    function dismiss(toast) {
        if (!toast.parentNode) return;
        clearTimeout(toast._timer);
        toast.classList.add('is-leaving');
        setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 220);
    }

    function arm(toast, ms) {
        clearTimeout(toast._timer);
        toast._timer = setTimeout(function () { dismiss(toast); }, ms);
    }

    $.extend(AdminPanel, {

        toast: function (message, type) {
            var kind = type === 'danger' ? 'error' : (ICONS[type] ? type : 'info');
            var text = String(message === undefined || message === null ? '' : message);
            if (!text) return null;
            var host = region();

            var same = Array.prototype.find.call(host.children, function (t) { return t._text === text && t._kind === kind; });
            if (same) {
                arm(same, LIFETIME[kind]);
                return same;
            }
            while (host.children.length >= MAX_VISIBLE) dismiss(host.children[0]);

            var toast = document.createElement('div');
            toast.className = 'admin-toast admin-toast-' + kind;
            toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
            toast._text = text;
            toast._kind = kind;

            var icon = document.createElement('i');
            icon.className = 'bi bi-' + ICONS[kind];
            icon.setAttribute('aria-hidden', 'true');

            var body = document.createElement('div');
            body.className = 'admin-toast-text';
            body.textContent = text;

            var close = document.createElement('button');
            close.type = 'button';
            close.className = 'admin-toast-close';
            close.setAttribute('aria-label', 'Dismiss');
            close.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>';
            close.addEventListener('click', function () { dismiss(toast); });

            toast.appendChild(icon);
            toast.appendChild(body);
            toast.appendChild(close);
            toast.addEventListener('mouseenter', function () { clearTimeout(toast._timer); });
            toast.addEventListener('mouseleave', function () { arm(toast, 3000); });
            toast.addEventListener('focusin', function () { clearTimeout(toast._timer); });
            toast.addEventListener('focusout', function () { arm(toast, 3000); });

            host.appendChild(toast);
            arm(toast, LIFETIME[kind]);
            return toast;
        },

        showNotification: function (message, type) {
            return AdminPanel.toast(message, type);
        },

        showAutoSaveIndicator: function (message, type) {
            var kind = type || 'success';
            var $indicator = $('<div class="admin-auto-save-indicator"></div>')
                .addClass('admin-alert-' + kind)
                .attr('role', kind === 'error' ? 'alert' : 'status')
                .text(message)
                .appendTo('body');
            setTimeout(function () { $indicator.fadeOut(function () { $(this).remove(); }); }, 3000);
        }
    });

})(jQuery);
