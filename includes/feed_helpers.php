<?php
/** Helpers shared by the feeds in api/ (blog.xml, updates.xml, rmrp.xml, atom.xml, feed.json). */

/** Escape text for an XML 1.0 element or attribute: control characters and invalid UTF-8 become U+FFFD. */
function feedXml($value): string {
    return htmlspecialchars((string)$value, ENT_XML1 | ENT_QUOTES | ENT_DISALLOWED | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Answer 503 and stop. A failed query must never become a cacheable 200 with an
 * empty or partial feed, so the answer is no-store and tells readers when to retry.
 */
function feedUnavailable(string $label, string $detail): void {
    error_log($label . ': ' . $detail);
    http_response_code(503);
    header('Cache-Control: no-store');
    header('Retry-After: 120');
    header('Content-Type: text/plain; charset=utf-8');
    echo "Feed temporarily unavailable. Please try again later.\n";
    exit;
}
