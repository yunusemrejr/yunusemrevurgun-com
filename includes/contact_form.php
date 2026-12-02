<?php
/**
 * Contact form rules shared by views/contact.php (page POST) and api/contact.php
 * (AJAX POST): the arithmetic CAPTCHA and the field and CAPTCHA validation.
 * Both entry points must go through validateContactSubmission() so neither can
 * reach the mailer with input the other would refuse.
 */

/**
 * Build one CAPTCHA challenge. Each challenge carries its own random nonce, and the
 * hash the form sends back is HMAC(session secret, answer . nonce): a solved
 * answer/hash pair is bound to that one challenge and can never match a later one.
 */
function generateContactCaptcha() {
    $num1 = rand(1, 10);
    $num2 = rand(1, 10);
    $operation = rand(0, 1);

    if ($operation === 0) {
        $answer = $num1 + $num2;
        $question = "$num1 + $num2";
    } else {
        if ($num1 < $num2) {
            $temp = $num1;
            $num1 = $num2;
            $num2 = $temp;
        }
        $answer = $num1 - $num2;
        $question = "$num1 - $num2";
    }

    if (!isset($_SESSION['contact_captcha_secret'])) {
        $_SESSION['contact_captcha_secret'] = bin2hex(random_bytes(16));
    }
    $nonce = bin2hex(random_bytes(16));
    $hash = hash_hmac('sha256', $answer . '|' . $nonce, $_SESSION['contact_captcha_secret']);

    return [
        'question' => $question,
        'answer' => $answer,
        'hash' => $hash,
        'nonce' => $nonce
    ];
}

/** Store a fresh CAPTCHA challenge (question, answer hash and nonce) in the session. */
function refreshContactCaptcha(): void {
    $captcha = generateContactCaptcha();
    $_SESSION['contact_captcha_question'] = $captcha['question'];
    $_SESSION['contact_captcha_answer_hash'] = $captcha['hash'];
    $_SESSION['contact_captcha_nonce'] = $captcha['nonce'];
}

/** The current challenge as the JSON API hands it to the page. */
function contactCaptchaBlock(): array {
    return [
        'question' => $_SESSION['contact_captcha_question'] ?? '',
        'hash' => $_SESSION['contact_captcha_answer_hash'] ?? ''
    ];
}

/**
 * Check an answer against the session's current challenge. The challenge is
 * dropped from the session before it is judged, so it can be tried exactly once
 * whatever the outcome; callers issue the next one with refreshContactCaptcha().
 */
function verifyContactCaptcha($userAnswer, $answerHash) {
    $secret = $_SESSION['contact_captcha_secret'] ?? null;
    $storedHash = $_SESSION['contact_captcha_answer_hash'] ?? null;
    $nonce = $_SESSION['contact_captcha_nonce'] ?? null;
    unset($_SESSION['contact_captcha_answer_hash'], $_SESSION['contact_captcha_nonce'], $_SESSION['contact_captcha_question']);

    if (!is_string($secret) || !is_string($storedHash) || !is_string($nonce)) {
        return false;
    }
    if (!is_string($userAnswer) || !is_string($answerHash)) {
        return false;
    }

    // Answers are small non-negative integers; "abc" must not pass as 0.
    $userAnswer = trim($userAnswer);
    if (!preg_match('/^\d{1,3}$/', $userAnswer)) {
        return false;
    }
    $expected = hash_hmac('sha256', ((int)$userAnswer) . '|' . $nonce, $secret);

    // Both must hold: the posted hash is this challenge's hash, and the answer reproduces it.
    return hash_equals($storedHash, $answerHash) && hash_equals($storedHash, $expected);
}

/**
 * Read one POST value as a trimmed string: '' when absent, null when it is
 * present but not a string (an array or a nested field), so callers can refuse
 * it before it reaches trim(), the database or the mailer.
 */
function contactPostString(array $post, string $key): ?string {
    if (!array_key_exists($key, $post)) {
        return '';
    }
    return is_string($post[$key]) ? trim($post[$key]) : null;
}

/**
 * Validate the fields and the CAPTCHA of a contact submission.
 *
 * Any CAPTCHA attempt uses up its challenge and a new one is issued. The caller
 * owns CSRF, rate limiting, the honeypot and the send itself.
 *
 * @return array{data: array<string,string>, fieldErrors: array<string,string>, captchaError: ?string, captchaValid: bool, invalidType: bool}
 *         invalidType is true when a field arrived as a non-string (array) value.
 */
function validateContactSubmission(array $post): array {
    $data = [];
    $fieldErrors = [];
    $invalidType = false;

    foreach (['name', 'email', 'subject', 'message'] as $field) {
        $value = contactPostString($post, $field);
        if ($value === null) {
            $invalidType = true;
            $data[$field] = '';
            $fieldErrors[$field] = 'Invalid value.';
            continue;
        }
        $data[$field] = $value;
        if ($value !== '' && !mb_check_encoding($value, 'UTF-8')) {
            $fieldErrors[$field] = 'Invalid characters.';
        }
    }

    if (!isset($fieldErrors['name'])) {
        if ($data['name'] === '') {
            $fieldErrors['name'] = 'Name is required.';
        } elseif (mb_strlen($data['name']) < 2 || mb_strlen($data['name']) > 80) {
            $fieldErrors['name'] = 'Name must be between 2 and 80 characters.';
        }
    }

    if (!isset($fieldErrors['email'])) {
        if ($data['email'] === '') {
            $fieldErrors['email'] = 'Email is required.';
        } elseif (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
            $fieldErrors['email'] = 'Please enter a valid email address.';
        }
    }

    if (!isset($fieldErrors['subject'])) {
        if ($data['subject'] === '') {
            $fieldErrors['subject'] = 'Subject is required.';
        } elseif (mb_strlen($data['subject']) < 3 || mb_strlen($data['subject']) > 140) {
            $fieldErrors['subject'] = 'Subject must be between 3 and 140 characters.';
        } elseif (preg_match('/[\r\n]/', $data['subject'])) {
            // The subject becomes a mail header: no line breaks.
            $fieldErrors['subject'] = 'Subject must be a single line.';
        }
    }

    if (!isset($fieldErrors['message'])) {
        if ($data['message'] === '') {
            $fieldErrors['message'] = 'Message is required.';
        } elseif (mb_strlen($data['message']) < 10 || mb_strlen($data['message']) > 2000) {
            $fieldErrors['message'] = 'Message must be between 10 and 2000 characters.';
        }
    }

    $captchaValid = false;
    $captchaError = null;
    $userAnswer = contactPostString($post, 'captcha_answer');
    $answerHash = contactPostString($post, 'captcha_hash');

    if ($userAnswer === null || $answerHash === null) {
        $invalidType = true;
        $captchaError = 'Please complete the security verification.';
    } elseif ($userAnswer === '') {
        $captchaError = 'Please complete the security verification.';
    } else {
        $hadChallenge = $answerHash !== ''
            && isset($_SESSION['contact_captcha_answer_hash'], $_SESSION['contact_captcha_nonce']);
        $captchaValid = verifyContactCaptcha($userAnswer, $answerHash);
        // Every attempt, right or wrong, uses up its challenge: issue the next one.
        refreshContactCaptcha();
        if (!$captchaValid) {
            $captchaError = $hadChallenge
                ? 'Incorrect answer. Please try again.'
                : 'Security verification expired. Please refresh the page.';
        }
    }

    return [
        'data' => $data,
        'fieldErrors' => $fieldErrors,
        'captchaError' => $captchaError,
        'captchaValid' => $captchaValid,
        'invalidType' => $invalidType,
    ];
}
