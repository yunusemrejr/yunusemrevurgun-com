/**
 * Admin Markdown Editor Module (shared)
 * Markdown toolbar + live preview for the Updates and RMRP create/edit forms.
 *
 * The preview renderer is a JS mirror of models/RichText.php (same subset:
 * paragraphs, soft breaks, #/##/### headings, "-"/"*"/"1." lists, "> " quotes,
 * "---" rule, **bold**, *italic*, `code`, [label](url) links, bare URL
 * auto-link). Keep the two implementations in sync when changing syntax.
 *
 * Loaded by updates-editor.js and rmrp-editor.js (or directly from
 * admin-scripts.php before either of them). Initializes both editor types on
 * DOM ready, so whichever of the old entry files a page loads still works.
 *
 * Requires: jQuery, admin-core.js, admin-forms.js (AdminPanel.safeUrl).
 */
(function($) {
    'use strict';

    if (typeof AdminPanel === 'undefined') return;
    if (typeof AdminPanel.mdToHtml === 'function') return; // already defined

    $.extend(AdminPanel, {

        // Escape HTML the same way PHP htmlspecialchars(ENT_QUOTES) does.
        mdEscapeHtml: function(str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        },

        // One allow-list for every editor: AdminPanel.safeUrl (admin-forms.js).
        // Without it no link is accepted.
        mdSanitizeLink: function(url) {
            return typeof this.safeUrl === 'function' ? this.safeUrl(url) : '';
        },

        // Inline transforms (code spans, links, bare URLs, emphasis, soft break).
        mdInline: function(text) {
            var tokens = [];
            var i = 0;
            var self = this;

            // Readable placeholder. Source text is HTML-escaped first, so an
            // author cannot type it, and the bare-URL pass stops at "<".
            var marker = '<md-token-';
            while (text.indexOf(marker) !== -1) marker = '<' + marker;

            var token = function(html) {
                var key = marker + (i++) + '>';
                tokens.push([key, html]);
                return key;
            };

            text = text.replace(/`([^`\n]+)`/g, function(_, content) {
                return token('<code>' + content + '</code>');
            });

            text = text.replace(/\[([^\]\n]+)\]\x28([^\s\x29]+)\x29/g, function(_, label, url) {
                url = self.mdSanitizeLink(url);
                if (!url) return _; // leave literal text untouched
                return token('<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>');
            });

            text = text.replace(/(?<!["'])(https?:\/\/[^\s<>&"'\x29]+)/g, function(full) {
                var suffix = (full.match(/[.,;:!?]+$/) || [''])[0];
                var url = full.slice(0, full.length - suffix.length);
                if (!url) return full;
                return token('<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + '</a>') + suffix;
            });

            text = text.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
            text = text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
            text = text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');

            // Soft break: single newline inside a block is a line break.
            text = text.replace(/\n/g, '<br>');

            // Resolve newest tokens first: an older token captured inside a
            // newer token's value is expanded too, so no placeholder leaks.
            for (var k = tokens.length - 1; k >= 0; k--) {
                text = text.split(tokens[k][0]).join(tokens[k][1]);
            }
            return text;
        },

        mdAllLinesMatch: function(lines, pattern) {
            for (var k = 0; k < lines.length; k++) {
                if (lines[k].trim() === '') continue;
                if (!pattern.test(lines[k])) return false;
            }
            return true;
        },

        mdIsListBlock: function(lines) {
            var anyMarker = false;
            for (var k = 0; k < lines.length; k++) {
                var t = lines[k].trim();
                if (t === '') continue;
                if (/^[-*][ \t]+/.test(t) || /^\d+[.][ \t]+/.test(t)) { anyMarker = true; continue; }
                if (!anyMarker) return false;
            }
            return anyMarker;
        },

        mdRenderList: function(lines) {
            var items = [];
            var ordered = null;
            for (var k = 0; k < lines.length; k++) {
                var t = lines[k].trim();
                if (t === '') continue;
                var m = t.match(/^[-*][ \t]+(.*)$/);
                if (m) { ordered = false; items.push(m[1]); continue; }
                m = t.match(/^\d+[.][ \t]+(.*)$/);
                if (m) { ordered = true; items.push(m[1]); continue; }
                if (items.length) { items[items.length - 1] += '<br>' + lines[k].trim(); }
            }
            var tag = ordered ? 'ol' : 'ul';
            var lis = items.map(function(item) { return '<li>' + AdminPanel.mdInline(item) + '</li>'; }).join('');
            return '<' + tag + '>' + lis + '</' + tag + '>';
        },

        // Render markdown source to HTML (mirrors RichText::markdown).
        mdToHtml: function(src) {
            src = String(src || '').replace(/\r\n?/g, '\n');
            var text = this.mdEscapeHtml(src);
            var blocks = text.split(/\n[ \t]*\n/);
            var out = [];
            var self = this;

            blocks.forEach(function(rawBlock) {
                var block = rawBlock.trim();
                if (!block) return;
                var lines = block.split('\n');

                if (/^(#{1,3})(#*)(.*)$/.test(lines[0]) && lines[0].match(/^(#{1,3})(#*)(.*)$/)[2] === '' && lines[0].match(/^(#{1,3})(#*)(.*)$/)[3].trim() !== '') {
                    lines.forEach(function(line) {
                        var m = line.match(/^(#{1,3})(#*)(.*)$/);
                        if (m && m[2] === '' && m[3].trim() !== '') {
                            var level = Math.min(m[1].length + 1, 4);
                            out.push('<h' + level + '>' + self.mdInline(m[3].trim()) + '</h' + level + '>');
                        } else {
                            out.push('<p>' + self.mdInline(line.trim()) + '</p>');
                        }
                    });
                } else if (self.mdAllLinesMatch(lines, /^&gt;[ \t]?(.*)$/)) {
                    var quote = lines.map(function(line) {
                        var m = line.match(/^&gt;[ \t]?(.*)$/);
                        return m ? (m[1] === '' ? '<br>' : m[1]) : line.trim();
                    });
                    out.push('<blockquote>' + self.mdInline(quote.join('\n')) + '</blockquote>');
                } else if (/^(-{3,}|\*{3,}|_{3,})[ \t]*$/.test(block)) {
                    out.push('<hr>');
                } else if (self.mdIsListBlock(lines)) {
                    out.push(self.mdRenderList(lines));
                } else {
                    out.push('<p>' + self.mdInline(block) + '</p>');
                }
            });

            return out.join('\n');
        },

        // ---- Toolbar commands ----

        mdWrapSelection: function(ta, before, after) {
            var start = ta.selectionStart, end = ta.selectionEnd;
            var val = ta.value;
            var sel = val.substring(start, end);
            var replacement = before + sel + after;
            ta.value = val.substring(0, start) + replacement + val.substring(end);
            ta.selectionStart = start + before.length;
            ta.selectionEnd = start + before.length + sel.length;
            ta.focus();
        },

        mdLinePrefix: function(ta, prefix) {
            var start = ta.selectionStart;
            var val = ta.value;
            var lineStart = val.lastIndexOf('\n', start - 1) + 1;
            var lineEnd = val.indexOf('\n', start);
            if (lineEnd === -1) lineEnd = val.length;
            var line = val.substring(lineStart, lineEnd);
            if (line.indexOf(prefix) !== 0) {
                ta.value = val.substring(0, lineStart) + prefix + line + val.substring(lineEnd);
                ta.selectionStart = ta.selectionEnd = lineStart + prefix.length + (start - lineStart);
            }
            ta.focus();
        },

        mdInsertBlock: function(ta, text) {
            var start = ta.selectionStart, end = ta.selectionEnd;
            var val = ta.value;
            ta.value = val.substring(0, start) + text + val.substring(end);
            ta.selectionStart = ta.selectionEnd = start + text.length;
            ta.focus();
        },

        mdApplyCommand: function(ta, cmd) {
            if (!ta) return;
            switch (cmd) {
                case 'bold': this.mdWrapSelection(ta, '**', '**'); break;
                case 'italic': this.mdWrapSelection(ta, '*', '*'); break;
                case 'code': this.mdWrapSelection(ta, '`', '`'); break;
                case 'link': {
                    var start = ta.selectionStart, end = ta.selectionEnd;
                    var sel = ta.value.substring(start, end);
                    var url = window.prompt('Enter URL (https://…):', 'https://');
                    if (url === null) return;
                    url = this.mdSanitizeLink(url);
                    if (!url) {
                        if (typeof this.toast === 'function') {
                            this.toast('Links must start with https://, http://, mailto:, # or a single /.', 'error');
                        }
                        return;
                    }
                    var label = sel !== '' ? sel : url;
                    this.mdInsertBlock(ta, '[' + label + '](' + url + ')');
                    break;
                }
                case 'heading': this.mdLinePrefix(ta, '## '); break;
                case 'bullet': this.mdLinePrefix(ta, '- '); break;
                case 'quote': this.mdLinePrefix(ta, '> '); break;
                case 'hr': this.mdInsertBlock(ta, '\n\n---\n\n'); break;
            }
        },

        // ---- Editor init ----

        initMarkdownEditor: function(wrapSelector, previewSelector, toolbarSelector) {
            var self = this;
            $(wrapSelector).each(function() {
                var $wrap = $(this);
                var $ta = $wrap.find('textarea');
                var $preview = $wrap.find(previewSelector);
                if (!$ta.length) return;
                if ($wrap.data('mdEditorInit')) return; // never bind twice
                $wrap.data('mdEditorInit', true);

                var refresh = function() {
                    if ($preview.length) {
                        $preview.html(self.mdToHtml($ta.val()));
                    }
                };

                $wrap.find(toolbarSelector).on('click', function(e) {
                    e.preventDefault();
                    self.mdApplyCommand($ta[0], $(this).data('md'));
                    refresh();
                    $ta.trigger('input'); // keep admin-forms autosave in sync
                });

                var timer = null;
                $ta.on('input', function() {
                    clearTimeout(timer);
                    timer = setTimeout(refresh, 150);
                });

                refresh();
            });
        },

        initUpdatesMarkdownEditor: function() {
            this.initMarkdownEditor('.updates-md-editor', '.updates-md-preview', '.updates-md-toolbar button[data-md]');
        },

        initRmrpMarkdownEditor: function() {
            this.initMarkdownEditor('.rmrp-md-editor', '.rmrp-md-preview', '.rmrp-md-toolbar button[data-md]');
        }
    });

    $(document).ready(function() {
        if (typeof AdminPanel === 'undefined') return;
        AdminPanel.initUpdatesMarkdownEditor();
        AdminPanel.initRmrpMarkdownEditor();
    });

})(jQuery);
