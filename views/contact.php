<?php
require_once dirname(__DIR__) . '/config/setPath.php';
require_once dirname(__DIR__) . '/models/Contact.php';
require_once dirname(__DIR__) . '/models/Socials.php';
require_once dirname(__DIR__) . '/includes/csrf.php';
require_once dirname(__DIR__) . '/includes/rate_limiter.php';
require_once dirname(__DIR__) . '/includes/double_submit_protection.php';
require_once dirname(__DIR__) . '/includes/contact_form.php';
require_once __DIR__ . '/includes/ui.php';

$contactSocials = array_values(array_filter(
    (new Socials())->getActiveByLocation('contact'),
    fn($s) => $s['kind'] === Socials::KIND_LINK && !empty($s['url'])
));
$success = false;
$error = null;
$captchaError = null;

if (!isset($_SESSION['contact_captcha_question']) || !isset($_SESSION['contact_captcha_nonce']) || isset($_GET['refresh_captcha'])) {
    refreshContactCaptcha();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $csrfToken = $_POST['csrf_token'] ?? '';
    $honeypot = contactPostString($_POST, 'website') ?? 'invalid';

    // Every gate below must stop the send: without this flag a submission that
    // failed CSRF, the honeypot or the rate limit can still reach sendEmail().
    $submitBlocked = false;
    if (!CSRFProtection::validateToken($csrfToken)) {
        $error = 'Security token expired. Please refresh and try again.';
        $submitBlocked = true;
    } elseif ($honeypot !== '') {
        // Honeypot hit: acknowledge to the bot, never send.
        $success = true;
        $submitBlocked = true;
    } elseif (RateLimiter::isRateLimited()) {
        $error = 'Too many attempts. Please wait before sending another message.';
        $submitBlocked = true;
    } elseif (!DoubleSubmitProtection::canSubmit('contact')) {
        $error = 'Please wait a few seconds before submitting again.';
        $submitBlocked = true;
    }

    $validation = validateContactSubmission($_POST);
    $data = $validation['data'];
    $fieldErrors = $validation['fieldErrors'];
    $captchaError = $validation['captchaError'];
    $captchaValid = $validation['captchaValid'];
    // The form below echoes these back; an array value must never reach htmlspecialchars().
    foreach (['name', 'email', 'subject', 'message'] as $postedField) {
        if (isset($_POST[$postedField]) && !is_string($_POST[$postedField])) {
            $_POST[$postedField] = '';
        }
    }

    if ($error === null && !empty($fieldErrors)) {
        $error = 'Please fix the errors below.';
    } elseif ($error === null && $captchaError) {
        $error = $captchaError;
    } elseif (!$submitBlocked && $captchaValid && empty($fieldErrors)) {
        try {
            // Count the attempt and check the limit in one locked step before sending;
            // if the count cannot be saved, nothing is sent.
            if (!RateLimiter::reserve()) {
                $error = RateLimiter::isRateLimited()
                    ? 'Too many attempts. Please wait before sending another message.'
                    : 'The message could not be processed right now. Please try again in a moment.';
            } else {
                $contact = new Contact();
                if ($contact->sendEmail($data)) {
                    $success = true;
                    DoubleSubmitProtection::recordSubmission('contact');
                } else {
                    $error = 'Failed to send message. Please try again later.';
                }
            }
        } catch (Exception $e) {
            error_log('Contact form error: ' . $e->getMessage());
            $error = 'An internal error occurred. Please try again later.';
        }
    }
}

ui_render_head(
    'Contact — Yunus Emre Vurgun | Developer & IT Specialist',
    'Send a message to Yunus Emre Vurgun (Yemre, yunusemrejr) for projects, collaborations, or technical consulting.',
    [seo_script([[
        '@type' => 'ContactPage', '@id' => seo_origin() . '/contact#webpage',
        'url' => seo_origin() . '/contact', 'name' => 'Contact Yunus Emre Vurgun',
        'about' => ['@id' => seo_origin() . '/#person'],
        'mainEntity' => ['@id' => seo_origin() . '/#person'],
    ], [
        '@type' => 'Person', '@id' => seo_origin() . '/#person',
        'contactPoint' => ['@type' => 'ContactPoint', 'contactType' => 'general inquiries',
            'url' => seo_origin() . '/contact'],
    ]])]
);
?>
<body>
<div class="ui-page">
    <?php ui_render_navbar('Contact'); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
    <?php ui_render_scene_band(); ?>
        <section class="ui-section">
            <p class="ui-eyebrow">Connect</p>
            <h1 class="ui-section-title">Get in Touch</h1>
            <p class="ui-section-text">For projects, collaborations, or technical consulting.</p>
        </section>

        <section class="ui-section">
            <div class="ui-contact-grid">
                <div class="ui-glass-panel">
                    <?php if ($success): ?>
                        <div class="ui-notice is-success" role="status">
                            <p>Thank you. Your message has been sent.</p>
                            <?php ui_render_ebook_line('contact', true); ?>
                        </div>
                    <?php endif; ?>
                    <?php if ($error): ?>
                        <div class="ui-notice is-error" role="alert">
                            <p><?= htmlspecialchars($error) ?></p>
                        </div>
                    <?php endif; ?>

                    <form class="ui-form" method="post" action="<?= FULL_BASE_PATH ?>contact" id="contactForm" novalidate>
                        <?= CSRFProtection::getHiddenInput() ?>
                        <input type="hidden" name="submission_id" id="submissionId" value="">
                        <input type="text" name="website" id="website" value="" aria-hidden="true" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;opacity:0;">

                        <div>
                            <label class="ui-field-label" for="name">Name</label>
                            <input class="ui-input<?= isset($fieldErrors['name']) ? ' ui-input-error' : '' ?>" type="text" name="name" id="name" maxlength="80" required autocomplete="name" value="<?= htmlspecialchars($_POST['name'] ?? '') ?>">
                            <?php if (isset($fieldErrors['name'])): ?>
                                <span class="ui-field-error"><?= htmlspecialchars($fieldErrors['name']) ?></span>
                            <?php endif; ?>
                        </div>
                        <div>
                            <label class="ui-field-label" for="email">Email</label>
                            <input class="ui-input<?= isset($fieldErrors['email']) ? ' ui-input-error' : '' ?>" type="email" name="email" id="email" maxlength="254" required autocomplete="email" value="<?= htmlspecialchars($_POST['email'] ?? '') ?>">
                            <?php if (isset($fieldErrors['email'])): ?>
                                <span class="ui-field-error"><?= htmlspecialchars($fieldErrors['email']) ?></span>
                            <?php endif; ?>
                        </div>
                        <div>
                            <label class="ui-field-label" for="subject">Subject</label>
                            <input class="ui-input<?= isset($fieldErrors['subject']) ? ' ui-input-error' : '' ?>" type="text" name="subject" id="subject" maxlength="140" required value="<?= htmlspecialchars($_POST['subject'] ?? '') ?>">
                            <?php if (isset($fieldErrors['subject'])): ?>
                                <span class="ui-field-error"><?= htmlspecialchars($fieldErrors['subject']) ?></span>
                            <?php endif; ?>
                        </div>
                        <div>
                            <label class="ui-field-label" for="message">Message</label>
                            <textarea class="ui-input<?= isset($fieldErrors['message']) ? ' ui-input-error' : '' ?>" name="message" id="message" maxlength="2000" required><?= htmlspecialchars($_POST['message'] ?? '') ?></textarea>
                            <?php if (isset($fieldErrors['message'])): ?>
                                <span class="ui-field-error"><?= htmlspecialchars($fieldErrors['message']) ?></span>
                            <?php endif; ?>
                        </div>

                        <fieldset class="ui-captcha-section">
                            <legend class="ui-field-label">Security check</legend>
                            <div class="ui-captcha-container">
                                <span class="ui-captcha-question"><?= htmlspecialchars($_SESSION['contact_captcha_question'] ?? '? + ?') ?> = ?</span>
                                <button type="button" class="ui-captcha-refresh" id="refresh-captcha" title="Get a new question" aria-label="Refresh CAPTCHA">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>
                                </button>
                                <label class="ui-sr-only" for="captcha_answer">Answer to the question</label>
                                <input type="number" class="ui-input ui-captcha-answer" id="captcha_answer" name="captcha_answer" placeholder="Answer" required autocomplete="off" min="0" max="20" inputmode="numeric">
                            </div>
                            <p class="ui-captcha-hint">A small arithmetic check that keeps automated spam out.</p>
                            <input type="hidden" name="captcha_hash" value="<?= htmlspecialchars($_SESSION['contact_captcha_answer_hash'] ?? '') ?>">
                            <?php if ($captchaError): ?>
                                <span class="ui-field-error"><?= htmlspecialchars($captchaError) ?></span>
                            <?php endif; ?>
                        </fieldset>

                        <div class="ui-form-actions">
                            <button class="ui-btn ui-btn-primary" type="submit">Send Message</button>
                        </div>
                    </form>
                </div>

                <aside class="ui-contact-aside" aria-label="Other ways to reach me">
                    <div class="ui-glass-panel">
                        <p class="ui-eyebrow">Response Time</p>
                        <p class="ui-contact-aside-text">I typically respond within 24-48 hours on weekdays.</p>
                    </div>
                    <?php if (!empty($contactSocials)): ?>
                    <div class="ui-glass-panel">
                        <p class="ui-eyebrow">Elsewhere</p>
                        <ul class="ui-card-list">
                            <?php foreach ($contactSocials as $cs):
                                $csName = htmlspecialchars($cs['name'] ?? '', ENT_QUOTES);
                                $csHandle = htmlspecialchars(($cs['handle'] ?? '') !== '' ? $cs['handle'] : ($cs['name'] ?? ''), ENT_QUOTES);
                            ?>
                            <li><strong><?= $csName ?></strong><br><a href="<?= htmlspecialchars($cs['url'] ?? '#', ENT_QUOTES) ?>" target="_blank" rel="noopener noreferrer"><?= $csHandle ?></a></li>
                            <?php endforeach; ?>
                        </ul>
                    </div>
                    <?php endif; ?>
                </aside>
            </div>
        </section>
    </main>

    <?php ui_render_footer(); ?>
</div>
<?php ui_render_tracker_codes(dirname(__DIR__)); ?>
<script src="<?= FULL_BASE_PATH ?>assets/js/contact.js?v=<?= filemtime(dirname(__DIR__) . '/assets/js/contact.js') ?>"></script>
<script>
(function() {
    var refreshBtn = document.getElementById('refresh-captcha');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', function() {
            var currentUrl = new URL(window.location.href);
            currentUrl.searchParams.set('refresh_captcha', '1');
            window.location.href = currentUrl.toString();
        });
    }
})();
</script>

</body>
</html>
