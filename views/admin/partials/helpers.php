<?php
// Small helpers shared by the admin section pages: escaping, flash messages, empty states,
// delete forms and POST-only endpoints. Only defines functions; prints nothing.
require_once dirname(__DIR__, 3) . '/config/setPath.php';

if (basename($_SERVER['PHP_SELF'] ?? '') === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

if (!function_exists('adminH')) {
    /** Escape a value for HTML text and attributes. */
    function adminH($value): string {
        return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
    }
}

if (!function_exists('adminCsrfField')) {
    function adminCsrfField(): string {
        return '<input type="hidden" name="csrf_token" value="' . adminH($_SESSION['csrf_token'] ?? '') . '">';
    }
}

if (!function_exists('adminFlash')) {
    /** Queue a message shown once on the next admin page. $type: success | error. */
    function adminFlash(string $type, string $message): void {
        $_SESSION[$type === 'error' ? 'error' : 'success'] = $message;
    }
}

if (!function_exists('adminRenderFlash')) {
    /** Print and clear the queued success and error messages. */
    function adminRenderFlash(): void {
        foreach (['success' => ['check-circle', 'status'], 'error' => ['exclamation-triangle', 'alert']] as $key => [$icon, $role]) {
            if (!empty($_SESSION[$key]) && is_string($_SESSION[$key])) {
                echo '<div class="admin-alert admin-alert-' . ($key === 'error' ? 'danger' : 'success') . '" role="' . $role . '">'
                    . '<i class="bi bi-' . $icon . '" aria-hidden="true"></i><span>' . adminH($_SESSION[$key]) . '</span></div>' . "\n";
            }
            unset($_SESSION[$key]);
        }
    }
}

if (!function_exists('adminEmptyState')) {
    /** An empty list: one sentence and the action that fills it. */
    function adminEmptyState(string $icon, string $sentence, string $href = '', string $actionLabel = ''): string {
        $html = '<div class="admin-card"><div class="admin-empty-state"><i class="bi bi-' . adminH($icon) . '" aria-hidden="true"></i><p>' . adminH($sentence) . '</p>';
        if ($href !== '' && $actionLabel !== '') {
            $html .= '<a class="admin-btn admin-btn-primary" href="' . adminH($href) . '"><i class="bi bi-plus-lg" aria-hidden="true"></i>' . adminH($actionLabel) . '</a>';
        }
        return $html . '</div></div>';
    }
}

if (!function_exists('adminDeleteForm')) {
    /**
     * A small POST form with a danger confirm dialog.
     * @param array<string,scalar> $fields hidden fields (e.g. ['delete' => 5])
     */
    function adminDeleteForm(string $action, array $fields, string $what, string $label = 'Delete'): string {
        $html = '<form method="post" class="admin-inline-form" action="' . adminH($action) . '"'
            . ' data-confirm="' . adminH('Delete ' . $what . '? This cannot be undone.') . '"'
            . ' data-confirm-title="' . adminH('Delete ' . $what) . '" data-confirm-label="Delete" data-confirm-tone="danger">'
            . adminCsrfField();
        foreach ($fields as $name => $value) {
            $html .= '<input type="hidden" name="' . adminH($name) . '" value="' . adminH($value) . '">';
        }
        return $html . '<button type="submit" class="admin-btn admin-btn-danger admin-btn-sm" aria-label="' . adminH($label . ' ' . $what) . '">'
            . '<i class="bi bi-trash" aria-hidden="true"></i><span>' . adminH($label) . '</span></button></form>';
    }
}

if (!function_exists('adminRequirePost')) {
    /** For endpoints that change data: anything but POST gets 405 and an Allow header. */
    function adminRequirePost(bool $json = true): void {
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            return;
        }
        http_response_code(405);
        header('Allow: POST');
        if ($json) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['success' => false, 'message' => 'Use POST for this action.']);
        } else {
            header('Content-Type: text/plain; charset=utf-8');
            echo 'Use POST for this action.';
        }
        exit;
    }
}
