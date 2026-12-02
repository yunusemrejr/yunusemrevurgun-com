<?php
require_once __DIR__ . '/../../../config/setPath.php';

if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

/**
 * Pagination for admin lists.
 *
 * @param int $currentPage Current page number
 * @param int $totalPages Total number of pages
 * @param string $baseUrl Base URL for the page links; may already carry a query string
 * @return string HTML for the controls, or '' when there is one page or none
 */
function renderPagination($currentPage, $totalPages, $baseUrl) {
    $currentPage = max(1, (int)$currentPage);
    $totalPages = (int)$totalPages;
    if ($totalPages <= 1) {
        return '';
    }
    $currentPage = min($currentPage, $totalPages);

    $joiner = (strpos($baseUrl, '?') !== false) ? '&' : '?';
    $href = static fn(int $n): string => htmlspecialchars($baseUrl . $joiner . 'page=' . $n, ENT_QUOTES, 'UTF-8');
    $link = static fn(int $n, string $text, string $label = ''): string =>
        '<li><a class="admin-page" href="' . $href($n) . '"' . ($label !== '' ? ' aria-label="' . $label . '"' : '') . '>' . $text . '</a></li>';
    $off = static fn(string $text, string $label): string =>
        '<li><span class="admin-page is-disabled" aria-disabled="true" aria-label="' . $label . '">' . $text . '</span></li>';

    $html = '<nav class="admin-pagination" aria-label="Pages"><ul>';

    $html .= $currentPage > 1
        ? $link($currentPage - 1, '<i class="bi bi-chevron-left" aria-hidden="true"></i>', 'Previous page')
        : $off('<i class="bi bi-chevron-left" aria-hidden="true"></i>', 'Previous page');

    $start = max(1, $currentPage - 2);
    $end = min($totalPages, $currentPage + 2);

    if ($start > 1) {
        $html .= $link(1, '1', 'Page 1');
        if ($start > 2) {
            $html .= '<li><span class="admin-page-gap" aria-hidden="true">&hellip;</span></li>';
        }
    }
    for ($i = $start; $i <= $end; $i++) {
        $html .= $i === $currentPage
            ? '<li><span class="admin-page is-current" aria-current="page" aria-label="Page ' . $i . ', current">' . $i . '</span></li>'
            : $link($i, (string)$i, 'Page ' . $i);
    }
    if ($end < $totalPages) {
        if ($end < $totalPages - 1) {
            $html .= '<li><span class="admin-page-gap" aria-hidden="true">&hellip;</span></li>';
        }
        $html .= $link($totalPages, (string)$totalPages, 'Page ' . $totalPages);
    }

    $html .= $currentPage < $totalPages
        ? $link($currentPage + 1, '<i class="bi bi-chevron-right" aria-hidden="true"></i>', 'Next page')
        : $off('<i class="bi bi-chevron-right" aria-hidden="true"></i>', 'Next page');

    return $html . '</ul></nav>';
}
