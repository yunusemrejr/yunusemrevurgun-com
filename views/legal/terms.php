<?php
require_once dirname(__DIR__, 2) . '/config/setPath.php';
require_once dirname(__DIR__, 2) . '/views/includes/ui.php';

ui_render_head('Terms of Use | Yunus Emre Vurgun', 'Terms of use for yunusemrevurgun.com: agreement by use, protection of site content, media and code, and the as-is limitation of liability.');
?>
<body>
<div class="ui-page">
    <?php ui_render_navbar('Studio'); ?>
    <main class="ui-main" id="main-content" tabindex="-1">
        <section class="ui-section">
            <p class="ui-eyebrow">Legal</p>
            <h1 class="ui-section-title">Terms of Use</h1>
            <p class="ui-section-text">Last updated: <?= date('F j, Y', (int)filemtime(__FILE__)) ?></p>
        </section>
        <section class="ui-section">
            <nav class="ui-section-nav" aria-label="Section navigation">
                <ul>
                    <li><a href="#agreement">Agreement</a></li>
                    <li><a href="#intellectual-property">Intellectual Property</a></li>
                    <li><a href="#limitations">Limitations</a></li>
                </ul>
            </nav>
            <article class="ui-rich-content">
                <h2 id="agreement">Agreement</h2>
                <p>By using this website, you agree to these terms and applicable laws.</p>
                <h2 id="intellectual-property">Intellectual Property</h2>
                <p>Site content, media, and code are protected and may not be reused without permission.</p>
                <h2 id="limitations">Limitations</h2>
                <p>This site is provided as-is. The owner is not liable for indirect damages from site use.</p>
            </article>
        </section>
    </main>
    <?php ui_render_footer(); ?>
</div>
<?php ui_render_tracker_codes(dirname(__DIR__, 2)); ?>

</body>
</html>
