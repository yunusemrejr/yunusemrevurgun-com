<?php
require_once dirname(__DIR__, 2) . '/config/setPath.php';
require_once dirname(__DIR__, 2) . '/views/includes/ui.php';

ui_render_head('Cookie Policy | Yunus Emre Vurgun', 'Cookie policy for yunusemrevurgun.com: essential session and CSRF cookies, optional third-party resources that may set their own, and how to control cookies.');
?>
<body>
<div class="ui-page">
    <?php ui_render_navbar('Studio'); ?>
    <main class="ui-main" id="main-content" tabindex="-1">
        <section class="ui-section">
            <p class="ui-eyebrow">Legal</p>
            <h1 class="ui-section-title">Cookie Policy</h1>
            <p class="ui-section-text">Last updated: <?= date('F j, Y', (int)filemtime(__FILE__)) ?></p>
        </section>
        <section class="ui-section">
            <nav class="ui-section-nav" aria-label="Section navigation">
                <ul>
                    <li><a href="#what-we-use-cookies-for">What We Use Cookies For</a></li>
                    <li><a href="#cookie-types">Cookie Types</a></li>
                    <li><a href="#control">Control</a></li>
                </ul>
            </nav>
            <article class="ui-rich-content">
                <h2 id="what-we-use-cookies-for">What We Use Cookies For</h2>
                <p>Cookies support session integrity, CSRF protection, and core site functionality.</p>
                <h2 id="cookie-types">Cookie Types</h2>
                <p>Essential and security cookies are used for reliable operation; optional third-party CDN resources may set their own cookies.</p>
                <p>A first-party cookie records the light you choose for the site:</p>
                <ul>
                    <li><strong>yev_light</strong>: stores the light you chose with the header switch (dawn, day or night) for 1 year. It is set only when you use the switch, and it is removed when you choose Follow Istanbul's hour.</li>
                </ul>
                <h2 id="control">Control</h2>
                <p>You can control cookies through browser settings, though disabling them may affect functionality.</p>
            </article>
        </section>
    </main>
    <?php ui_render_footer(); ?>
</div>
<?php ui_render_tracker_codes(dirname(__DIR__, 2)); ?>

</body>
</html>
