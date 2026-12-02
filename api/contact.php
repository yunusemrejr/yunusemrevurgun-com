<?php
// Contact Form API Endpoint
// Handles AJAX contact form submissions with spam protection

// Get the project root directory using __DIR__
$projectRoot = dirname(__DIR__);

require_once $projectRoot . '/config/setPath.php';
require_once $projectRoot . '/global.php';
require_once $projectRoot . '/models/Contact.php';
require_once $projectRoot . '/includes/rate_limiter.php';
require_once $projectRoot . '/includes/double_submit_protection.php';
require_once $projectRoot . '/includes/contact_form.php';

// Set JSON header
header('Content-Type: application/json');
header('X-Content-Type-Options: nosniff');

// Only allow POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Method not allowed'
    ]);
    exit;
}

// Start session for protection mechanisms
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Send one JSON answer and stop.
function contactRespond(int $status, array $payload, ?int $retryAfter = null): void {
    http_response_code($status);
    if ($retryAfter !== null) {
        header('Retry-After: ' . max(1, $retryAfter));
    }
    echo json_encode($payload);
    exit;
}

// Answer 429 for an IP that has used up its attempts.
function contactRespondRateLimited(): void {
    $lockoutTime = RateLimiter::getLockoutTimeRemaining();
    $minutes = ceil($lockoutTime / 60);
    contactRespond(429, [
        'success' => false,
        'error' => "Too many attempts. Please wait {$minutes} minute(s) before trying again."
    ], $lockoutTime);
}

try {
    // 1. CSRF Protection
    $csrfToken = $_POST['csrf_token'] ?? '';
    if (!CSRFProtection::validateToken($csrfToken)) {
        contactRespond(403, [
            'success' => false,
            'error' => 'Invalid security token. Please refresh the page and try again.'
        ]);
    }
    
    // 2. Rate Limiting Protection (cheap early check; the binding one is reserve() below)
    if (RateLimiter::isRateLimited()) {
        contactRespondRateLimited();
    }
    
    // 3. Double Submit Protection
    if (!DoubleSubmitProtection::canSubmit('contact')) {
        $timeRemaining = DoubleSubmitProtection::getTimeRemaining('contact');
        contactRespond(429, [
            'success' => false,
            'error' => "Please wait {$timeRemaining} second(s) before submitting again."
        ], $timeRemaining);
    }
    
    // 4. Submission ID Protection (optional additional layer)
    $submissionId = contactPostString($_POST, 'submission_id');
    if ($submissionId === null) {
        contactRespond(422, [
            'success' => false,
            'error' => 'Invalid form data.',
            'message' => 'Invalid form data.',
            'errors' => ['submission_id' => 'Invalid value.']
        ]);
    }
    if ($submissionId !== '' && !DoubleSubmitProtection::validateSubmissionId($submissionId)) {
        contactRespond(400, [
            'success' => false,
            'error' => 'Duplicate submission detected. Please refresh the page and try again.'
        ]);
    }

    // 5. Honeypot trap for bots (a non-string value is a bot too)
    if (contactPostString($_POST, 'website') !== '') {
        contactRespond(200, [
            'success' => true,
            'error' => null,
            'message' => 'Thank you for your message! I\'ll get back to you as soon as possible.'
        ]);
    }

    // 6. Field and CAPTCHA validation, the same function views/contact.php uses
    $validation = validateContactSubmission($_POST);
    $errors = $validation['fieldErrors'];
    if ($validation['captchaError'] !== null) {
        $errors['captcha_answer'] = $validation['captchaError'];
    }
    if (!empty($errors)) {
        $first = reset($errors);
        $payload = [
            'success' => false,
            'error' => $first,
            'message' => $first,
            'errors' => $errors,
            // A CAPTCHA attempt uses up its challenge; the page needs the next one.
            'captcha' => contactCaptchaBlock()
        ];
        contactRespond(422, $payload);
    }

    // 7. Count the attempt and check the limit in one locked step, before sending.
    //    If the count cannot be saved, nothing is sent.
    if (!RateLimiter::reserve()) {
        if (RateLimiter::isRateLimited()) {
            contactRespondRateLimited();
        }
        error_log('Contact API: rate limit reservation could not be saved');
        contactRespond(503, [
            'success' => false,
            'error' => 'The message could not be processed right now. Please try again in a moment.',
            'message' => 'The message could not be processed right now. Please try again in a moment.',
            'captcha' => contactCaptchaBlock()
        ], 30);
    }

    // 8. Store and send
    $contact = new Contact();
    if (!$contact->sendEmail($validation['data'])) {
        contactRespond(500, [
            'success' => false,
            'error' => 'Failed to send message. Please try again later.',
            'message' => 'Failed to send message. Please try again later.'
        ]);
    }

    // Record successful submission for protection mechanisms
    DoubleSubmitProtection::recordSubmission('contact');
    contactRespond(200, [
        'success' => true,
        'error' => null,
        'message' => 'Thank you for your message! I\'ll get back to you as soon as possible.',
        'captcha' => contactCaptchaBlock()
    ]);
} catch (Throwable $e) {
    error_log("Contact API Error: " . $e->getMessage());
    $message = 'An error occurred while processing your message. Please try again later.';
    contactRespond(500, ['success' => false, 'error' => $message, 'message' => $message]);
}
