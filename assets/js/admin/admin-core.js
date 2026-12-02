/**
 * Admin core: the AdminPanel namespace, the sidebar drawer, global search,
 * CSRF helpers and the data-admin-post buttons. Load this file first.
 *
 * Page scripts can use:
 *   AdminPanel.toast(message, type)         type: success | error | warning | info
 *   AdminPanel.confirm({title, message, confirmLabel, danger}) -> Promise<boolean>
 *   AdminPanel.csrfToken(), AdminPanel.setCsrfToken(token)
 */
(function ($) {
    'use strict';

    var BASE = window.FULL_BASE_PATH || '/';
    var DESKTOP_QUERY = '(max-width: 980px)';
    var POST_PATH = /^api\/admin\/[a-z0-9\/_-]+\.php$/i;

    function byId(id) { return document.getElementById(id); }

    function focusables(root) {
        return Array.prototype.filter.call(
            root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
            function (el) { return el.getClientRects().length > 0; }
        );
    }

    window.AdminPanel = {
        config: {
            searchDelay: 250,
            searchMinLength: 2
        },

        init: function () {
            this.initDrawer();
            this.initSearch();
            this.initActions();
            this.initResponsiveTables();
            this.bindGlobalEvents();
        },

        /* ---------- CSRF ---------- */
        csrfToken: function () {
            return $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').first().val() || '';
        },

        setCsrfToken: function (token) {
            if (!token) return;
            $('meta[name="csrf-token"]').attr('content', token);
            $('input[name="csrf_token"]').val(token);
        },

        /* ---------- Sidebar drawer (980px and below) ---------- */
        initDrawer: function () {
            var side = byId('adminSide');
            var shell = document.querySelector('.admin-shell');
            var scrim = document.querySelector('.admin-scrim');
            var opener = document.querySelector('[data-admin-drawer-open]');
            if (!side || !shell || !scrim || !opener) return;

            var narrow = window.matchMedia(DESKTOP_QUERY);

            function isOpen() { return side.classList.contains('is-open'); }

            function open() {
                if (!narrow.matches || isOpen()) return;
                side.classList.add('is-open');
                scrim.classList.add('is-open');
                document.body.classList.add('admin-lock');
                shell.inert = true;
                opener.setAttribute('aria-expanded', 'true');
                var first = side.querySelector('.admin-side-link[aria-current="page"]') || focusables(side)[0];
                if (first) first.focus();
            }

            function close(restoreFocus) {
                if (!isOpen()) return;
                side.classList.remove('is-open');
                scrim.classList.remove('is-open');
                document.body.classList.remove('admin-lock');
                shell.inert = false;
                opener.setAttribute('aria-expanded', 'false');
                if (restoreFocus) opener.focus();
            }

            document.addEventListener('click', function (event) {
                if (event.target.closest('[data-admin-drawer-open]')) open();
                else if (event.target.closest('[data-admin-drawer-close]')) close(true);
            });

            document.addEventListener('keydown', function (event) {
                if (!isOpen()) return;
                if (event.key === 'Escape') {
                    event.preventDefault();
                    close(true);
                    return;
                }
                if (event.key !== 'Tab') return;
                var items = focusables(side);
                if (!items.length) return;
                var first = items[0];
                var last = items[items.length - 1];
                if (event.shiftKey && (document.activeElement === first || !side.contains(document.activeElement))) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && (document.activeElement === last || !side.contains(document.activeElement))) {
                    event.preventDefault();
                    first.focus();
                }
            });

            var onChange = function (event) { if (!event.matches) close(false); };
            if (narrow.addEventListener) narrow.addEventListener('change', onChange);
            else narrow.addListener(onChange);
        },

        /* ---------- Global search ---------- */
        initSearch: function () {
            var input = byId('adminSearchInput');
            var list = byId('adminSearchResults');
            var status = byId('adminSearchStatus');
            var toggle = byId('adminSearchToggle');
            var bar = byId('adminTop');
            var box = byId('adminSearch');
            if (!input || !list || !box) return;

            var timer = null;
            var active = -1;

            function options() { return list.querySelectorAll('[role="option"]'); }

            function setActive(index) {
                var items = options();
                active = items.length ? (index + items.length) % items.length : -1;
                items.forEach(function (item, i) {
                    var on = i === active;
                    item.classList.toggle('is-active', on);
                    item.setAttribute('aria-selected', on ? 'true' : 'false');
                    if (on) {
                        input.setAttribute('aria-activedescendant', item.id);
                        item.scrollIntoView({ block: 'nearest' });
                    }
                });
                if (active < 0) input.removeAttribute('aria-activedescendant');
            }

            function endSearchMode() {
                if (bar) bar.classList.remove('is-searching');
                if (toggle) toggle.setAttribute('aria-expanded', 'false');
            }

            AdminPanel.clearSearchResults = function () {
                clearTimeout(timer);
                AdminPanel.searchQuery = '';
                if (AdminPanel.searchRequest) AdminPanel.searchRequest.abort();
                $(list).removeClass('show').empty();
                input.setAttribute('aria-expanded', 'false');
                input.removeAttribute('aria-activedescendant');
                active = -1;
            };

            AdminPanel.performSearch = function (query) {
                var path = window.location.pathname;
                var context = '';
                if (path.indexOf('/admin/blog') !== -1) context = 'blog';
                else if (path.indexOf('/admin/updates') !== -1) context = 'updates';
                else if (path.indexOf('/admin/portfolio') !== -1) context = 'portfolio';
                else if (path.indexOf('/admin/gallery') !== -1) context = 'gallery';

                if (AdminPanel.searchRequest) AdminPanel.searchRequest.abort();
                AdminPanel.searchQuery = query;
                $(list).empty().addClass('show').append($('<p class="admin-search-note"></p>').text('Searching…'));
                input.setAttribute('aria-expanded', 'true');
                if (status) status.textContent = 'Searching';

                AdminPanel.searchRequest = $.ajax({
                    url: BASE + 'admin/api/search',
                    method: 'GET',
                    data: { q: query, context: context },
                    dataType: 'json',
                    success: function (response) {
                        if (AdminPanel.searchQuery !== query) return;
                        if (response.error) AdminPanel.showSearchError(response.error);
                        else AdminPanel.displaySearchResults(response);
                    },
                    error: function (xhr, state) {
                        if (state === 'abort') return;
                        var message = (xhr.responseJSON && xhr.responseJSON.error) || 'Search is not available right now.';
                        AdminPanel.showSearchError(message);
                    }
                });
            };

            // Titles and the query go in as text nodes; only same-origin links are accepted.
            AdminPanel.displaySearchResults = function (response) {
                var results = response.results || response;
                var query = response.query || AdminPanel.searchQuery || '';
                var groups = [['blog', 'Blog posts'], ['updates', 'Updates'], ['portfolio', 'Portfolio']];
                var count = 0;
                $(list).empty();

                groups.forEach(function (pair) {
                    var items = Array.isArray(results[pair[0]]) ? results[pair[0]] : [];
                    var $group = $('<div class="admin-search-group" role="group"></div>').attr('aria-label', pair[1]);
                    var added = 0;
                    items.forEach(function (item) {
                        var url;
                        try { url = new URL(item.url, window.location.origin); } catch (e) { return; }
                        if (url.origin !== window.location.origin) return;
                        $('<a class="admin-search-option" role="option" tabindex="-1"></a>')
                            .attr({ id: 'adminSearchOption' + count, href: url.href, 'aria-selected': 'false' })
                            .text(item.title || 'Untitled')
                            .appendTo($group);
                        count++;
                        added++;
                    });
                    if (added) {
                        $('<p class="admin-search-group-label" aria-hidden="true"></p>').text(pair[1]).prependTo($group);
                        $(list).append($group);
                    }
                });

                if (!count) {
                    $(list).append($('<p class="admin-search-note"></p>').text('Nothing found for “' + query + '”.'));
                    if (status) status.textContent = 'No results';
                } else {
                    $('<a class="admin-search-option admin-search-all" role="option" tabindex="-1"></a>')
                        .attr({ id: 'adminSearchOption' + count, href: BASE + 'admin/search?q=' + encodeURIComponent(query), 'aria-selected': 'false' })
                        .text('See all results')
                        .appendTo(list);
                    if (status) status.textContent = count + (count === 1 ? ' result' : ' results');
                }
                $(list).addClass('show');
                input.setAttribute('aria-expanded', 'true');
                active = -1;
            };

            AdminPanel.showSearchError = function (message) {
                $(list).empty().addClass('show').append($('<p class="admin-search-note is-error"></p>').text(message));
                input.setAttribute('aria-expanded', 'true');
                if (status) status.textContent = message;
            };

            input.addEventListener('input', function () {
                var query = input.value.trim();
                clearTimeout(timer);
                if (query.length < AdminPanel.config.searchMinLength) {
                    AdminPanel.clearSearchResults();
                    return;
                }
                timer = setTimeout(function () { AdminPanel.performSearch(query); }, AdminPanel.config.searchDelay);
            });

            input.addEventListener('keydown', function (event) {
                var open = list.classList.contains('show');
                if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    if (!open && input.value.trim().length >= AdminPanel.config.searchMinLength) AdminPanel.performSearch(input.value.trim());
                    else setActive(active + 1);
                } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setActive(active < 0 ? -1 : active - 1);
                } else if (event.key === 'Enter') {
                    var items = options();
                    if (active >= 0 && items[active]) {
                        event.preventDefault();
                        window.location.href = items[active].href;
                    } else if (input.value.trim().length >= AdminPanel.config.searchMinLength) {
                        event.preventDefault();
                        window.location.href = BASE + 'admin/search?q=' + encodeURIComponent(input.value.trim());
                    }
                } else if (event.key === 'Escape') {
                    if (open) {
                        event.preventDefault();
                        AdminPanel.clearSearchResults();
                    } else {
                        input.blur();
                        endSearchMode();
                    }
                }
            });

            input.addEventListener('focus', function () {
                var query = input.value.trim();
                if (query.length >= AdminPanel.config.searchMinLength && !list.classList.contains('show')) AdminPanel.performSearch(query);
            });

            box.addEventListener('focusout', function (event) {
                if (event.relatedTarget && box.contains(event.relatedTarget)) return;
                setTimeout(function () {
                    if (box.contains(document.activeElement)) return;
                    AdminPanel.clearSearchResults();
                    endSearchMode();
                }, 0);
            });

            document.addEventListener('click', function (event) {
                if (!box.contains(event.target)) AdminPanel.clearSearchResults();
            });

            if (toggle && bar) {
                toggle.addEventListener('click', function () {
                    bar.classList.add('is-searching');
                    toggle.setAttribute('aria-expanded', 'true');
                    input.focus();
                });
            }

            document.addEventListener('keydown', function (event) {
                if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
                var target = event.target;
                if (target.closest && target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
                if (document.querySelector('dialog[open]')) return;
                event.preventDefault();
                if (toggle && getComputedStyle(toggle).display !== 'none') toggle.click();
                else input.focus();
            });
        },

        /* ---------- Buttons that POST to an admin API and show the result next to them ----------
           <button data-admin-post="api/admin/x.php" data-admin-result="#id"
                   data-admin-confirm="Question?" data-admin-confirm-label="Publish">          */
        initActions: function () {
            $(document).on('click', '[data-admin-post]', function () {
                var $btn = $(this);
                var path = String($btn.data('admin-post') || '');
                var $out = $($btn.data('admin-result'));
                if (!POST_PATH.test(path)) return;

                var run = function () {
                    var label = $btn.html();
                    $btn.prop('disabled', true).attr('aria-busy', 'true')
                        .html('<i class="bi bi-arrow-repeat admin-spin" aria-hidden="true"></i> Working…');
                    $out.removeClass('is-ok is-fail').text('');

                    $.ajax({
                        url: BASE + path,
                        type: 'POST',
                        data: { csrf_token: AdminPanel.csrfToken() },
                        dataType: 'json',
                        timeout: 45000
                    }).done(function (response) {
                        AdminPanel.setCsrfToken(response.new_csrf_token);
                        $out.addClass(response.success ? 'is-ok' : 'is-fail').text(response.message || (response.success ? 'Done.' : 'Failed.'));
                        if (response.success && response.status_url) {
                            try {
                                var link = new URL(response.status_url);
                                if (link.protocol === 'https:' || link.protocol === 'http:') {
                                    $out.append(' ').append($('<a target="_blank" rel="noopener noreferrer"></a>').attr('href', link.href).text('View post'));
                                }
                            } catch (e) { /* not a link: leave the message alone */ }
                        }
                    }).fail(function (xhr, state) {
                        var message = (xhr.responseJSON && xhr.responseJSON.message) || 'The request failed.';
                        if (state === 'timeout') message = 'The request took too long.';
                        else if (xhr.status === 401) message = 'Your session has expired. Sign in again.';
                        else if (xhr.status === 403 && !(xhr.responseJSON && xhr.responseJSON.message)) message = 'The security token expired. Reload the page.';
                        $out.addClass('is-fail').text(message);
                    }).always(function () {
                        $btn.prop('disabled', false).removeAttr('aria-busy').html(label);
                    });
                };

                var question = $btn.data('admin-confirm');
                if (question && AdminPanel.confirm) {
                    AdminPanel.confirm({
                        title: $btn.data('admin-confirm-title') || 'Please confirm',
                        message: String(question),
                        confirmLabel: $btn.data('admin-confirm-label') || 'Continue'
                    }).then(function (ok) { if (ok) run(); });
                } else {
                    run();
                }
            });
        },

        /* ---------- Tables scroll sideways inside their own region on small screens ---------- */
        initResponsiveTables: function () {
            $('.admin-table').each(function () {
                var $table = $(this);
                if (!$table.parent().is('.admin-table-scroll, .admin-table-container, .table-responsive')) {
                    $table.wrap('<div class="table-responsive" tabindex="0" role="region" aria-label="Table, scrolls sideways"></div>');
                }
            });
        },

        bindGlobalEvents: function () {
            $(document).on('keydown', function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 's') {
                    var $form = $('.admin-form').first();
                    if ($form.length) {
                        e.preventDefault();
                        $form.trigger('submit');
                    }
                }
            });
            document.addEventListener('visibilitychange', function () {
                if (document.hidden && typeof AdminPanel.performAutoSave === 'function') AdminPanel.performAutoSave();
            });
        }
    };

    $(document).ready(function () { AdminPanel.init(); });

})(jQuery);
