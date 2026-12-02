<?php
require_once dirname(__DIR__) . '/config/setPath.php';
require_once __DIR__ . '/includes/ui.php';

ui_render_head(
    'Shower Thoughts & Memes (@showerthoughtsamp) | Yemre',
    'Shower Thoughts & Memes by @showerthoughtsamp: find the TikTok profile and a small collection of animated memes.',
);
?>
<body class="ui-collection">
<div class="ui-page">
    <?php ui_render_navbar('more'); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
        <section class="ui-section">
            <p class="ui-eyebrow">Comedy</p>
            <h1 class="ui-section-title">Shower Thoughts &amp; Memes</h1>
            <p class="ui-section-text">Random thoughts, absurd observations, and internet humor from @showerthoughtsamp.</p>
        </section>

        <!-- Socials -->
        <section class="ui-section comedy-record">
            <h2 class="ui-section-subtitle">Socials</h2>
            <div class="comedy-socials">
                <a class="comedy-social-card" href="https://www.tiktok.com/@showerthoughtsamp" target="_blank" rel="noopener">
                    <svg class="comedy-social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93v6.16c0 2.52-1.12 4.84-2.9 6.24-1.72 1.36-4.01 1.9-6.15 1.45-2.2-.46-4.12-1.9-5.08-3.95-.96-2.05-.77-4.52.5-6.39 1.27-1.87 3.44-3.03 5.69-3.03.71 0 1.41.09 2.08.27v4.16c-.6-.37-1.3-.57-2.02-.57-1.27 0-2.44.68-3.08 1.78-.64 1.1-.64 2.47 0 3.57.64 1.1 1.81 1.78 3.08 1.78 1.27 0 2.44-.68 3.08-1.78.32-.55.49-1.18.49-1.82V.02h.23z"/></svg>
                    <div>
                        <span class="comedy-social-name">TikTok</span>
                        <span class="comedy-social-handle">@showerthoughtsamp</span>
                    </div>
                </a>
            </div>
        </section>

        <!-- Memes -->
        <section class="ui-section comedy-record">
            <h2 class="ui-section-subtitle">Memes</h2>
            <div class="comedy-record-body">
            <div class="ui-media-intro"><p>Load the animated collection when you’re ready.</p><button class="ui-btn ui-btn-primary" type="button" data-load-memes>Load memes</button></div>
            <div class="comedy-memes">
                <div class="tenor-gif-embed" data-postid="10218248190964058871" data-share-method="host" data-aspect-ratio="1" data-width="100%"><a href="https://tenor.com/view/10218248190964058871" target="_blank" rel="noopener noreferrer">View this meme on Tenor ↗</a></div>
                <div class="tenor-gif-embed" data-postid="22423735" data-share-method="host" data-aspect-ratio="1.25" data-width="100%"><a href="https://tenor.com/view/22423735" target="_blank" rel="noopener noreferrer">View this meme on Tenor ↗</a></div>
                <div class="tenor-gif-embed" data-postid="4485592100516537029" data-share-method="host" data-aspect-ratio="0.761044" data-width="100%"><a href="https://tenor.com/view/4485592100516537029" target="_blank" rel="noopener noreferrer">View this meme on Tenor ↗</a></div>
                <div class="tenor-gif-embed" data-postid="4871515084258742720" data-share-method="host" data-aspect-ratio="1.05508" data-width="100%"><a href="https://tenor.com/view/4871515084258742720" target="_blank" rel="noopener noreferrer">View this meme on Tenor ↗</a></div>
                <div class="tenor-gif-embed" data-postid="14578253283354428711" data-share-method="host" data-aspect-ratio="0.98996" data-width="100%"><a href="https://tenor.com/view/14578253283354428711" target="_blank" rel="noopener noreferrer">View this meme on Tenor ↗</a></div>
                <div class="tenor-gif-embed" data-postid="7328295092409424487" data-share-method="host" data-aspect-ratio="0.803213" data-width="100%"><a href="https://tenor.com/view/7328295092409424487" target="_blank" rel="noopener noreferrer">View this meme on Tenor ↗</a></div>
            </div>
            </div>
        </section>
    </main>

    <?php ui_render_footer(); ?>
</div>

<?php ui_render_tracker_codes(dirname(__DIR__)); ?>

</body>
</html>
