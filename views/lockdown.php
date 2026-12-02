<?php
require_once dirname(__DIR__) . '/config/setPath.php';
require_once __DIR__ . '/includes/ui.php';

$message = 'The site is temporarily unavailable. Please check back shortly.';
http_response_code(503);
header('Retry-After: 3600');

ui_render_head('Site Maintenance', 'Temporary maintenance mode.');
?>
<body class="ui-lockdown">
<div class="ui-page">
    <main class="ui-main">
        <section class="ui-lockdown-content">
            <img src="<?= FULL_BASE_PATH ?>assets/images/brand/logo-mark.svg" width="72" height="72" alt="">
            <p class="ui-eyebrow">Maintenance</p>
            <h1 class="ui-section-title">Site Temporarily Unavailable</h1>
            <p class="ui-section-text"><?= htmlspecialchars((string) $message) ?></p>
            <div>
                <a class="ui-btn ui-btn-secondary" href="<?= FULL_BASE_PATH ?>admin/login">Admin Login</a>
            </div>
        </section>
    </main>
</div>

</body>
</html>
