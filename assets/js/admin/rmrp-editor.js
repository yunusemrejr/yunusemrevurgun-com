/**
 * Admin RMRP Editor Module
 * Entry point for the "Random Memories" create/edit Markdown editor.
 *
 * The shared renderer and toolbar live in md-editor.js. This file is kept so
 * the existing admin script list (rmrp-editor.js) keeps working; it loads the
 * shared module when that was not already included, and the shared module
 * initializes the editor. admin-scripts.php can list md-editor.js directly.
 *
 * Requires: jQuery, admin-core.js.
 */
(function($) {
    'use strict';

    // Reuse this file's ?v= cache-buster so md-editor.js updates reach the
    // browser at the same time as this entry file.
    var ownSrc = document.currentScript ? document.currentScript.src : '';
    var version = ownSrc.indexOf('?') !== -1 ? ownSrc.slice(ownSrc.indexOf('?')) : '';

    function loadSharedMarkdownEditor() {
        if (typeof AdminPanel === 'undefined') return;
        if (typeof AdminPanel.mdToHtml === 'function') return; // already loaded
        var script = document.createElement('script');
        script.src = (window.FULL_BASE_PATH || '/') + 'assets/js/admin/md-editor.js' + version;
        script.onerror = function() {
            if (window.console && window.console.error) {
                window.console.error('Failed to load assets/js/admin/md-editor.js');
            }
        };
        document.head.appendChild(script);
    }

    $(function() {
        loadSharedMarkdownEditor();
    });
})(jQuery);
