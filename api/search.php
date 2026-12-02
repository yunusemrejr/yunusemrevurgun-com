<?php
$projectRoot = dirname(__DIR__);

require_once $projectRoot . '/config/setPath.php';
require_once $projectRoot . '/models/Auth.php';
require_once $projectRoot . '/models/Search.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// q and type are plain strings; an array (q[]=a) would be cast to "Array" with a warning.
foreach (['q', 'type'] as $param) {
    if (isset($_GET[$param]) && !is_string($_GET[$param])) {
        http_response_code(422);
        echo json_encode([
            'success' => false,
            'error' => 'Invalid search parameter: ' . $param . '.',
            'results' => ['blog' => [], 'updates' => [], 'portfolio' => []],
        ]);
        exit;
    }
}

$query = trim((string)($_GET['q'] ?? ''));
$type = trim((string)($_GET['type'] ?? 'all'));
$allowedTypes = ['all', 'blog', 'updates', 'portfolio'];
if (!in_array($type, $allowedTypes, true)) {
    $type = 'all';
}

if ($query === '' || mb_strlen($query) < 2 || mb_strlen($query) > Search::MAX_QUERY_LENGTH) {
    http_response_code(422);
    echo json_encode([
        'success' => false,
        'error' => 'Search query must be between 2 and ' . Search::MAX_QUERY_LENGTH . ' characters.',
        'results' => ['blog' => [], 'updates' => [], 'portfolio' => []],
    ]);
    exit;
}

// Only a verified admin session may see unpublished content; a bare user_id is not proof.
$adminMode = Auth::checkLogin(false);
if ($adminMode) {
    header('Cache-Control: no-store');
}

try {
    $search = new Search();
    $results = ['blog' => [], 'updates' => [], 'portfolio' => []];

    if ($type === 'blog') {
        $results['blog'] = $search->formatSearchResults($search->searchBlogPosts($query, $adminMode), 'blog', $adminMode);
    } elseif ($type === 'updates') {
        $results['updates'] = $search->formatSearchResults($search->searchUpdates($query, $adminMode), 'updates', $adminMode);
    } elseif ($type === 'portfolio') {
        $results['portfolio'] = $search->formatSearchResults($search->searchPortfolio($query, $adminMode), 'portfolio', $adminMode);
    } else {
        $global = $search->globalSearch($query, $adminMode);
        $results['blog'] = $search->formatSearchResults($global['blog'], 'blog', $adminMode);
        $results['updates'] = $search->formatSearchResults($global['updates'], 'updates', $adminMode);
        $results['portfolio'] = $search->formatSearchResults($global['portfolio'], 'portfolio', $adminMode);
    }

    $total = count($results['blog']) + count($results['updates']) + count($results['portfolio']);

    $json = json_encode([
        'success' => true,
        'error' => null,
        'query' => $query,
        'type' => $type,
        'admin_mode' => $adminMode,
        'total_results' => $total,
        'results' => $results,
        'timestamp' => time(),
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        throw new RuntimeException('json_encode failed: ' . json_last_error_msg());
    }
    echo $json;
} catch (Throwable $e) {
    error_log('Search API Error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'An error occurred while searching. Please try again.',
        'results' => ['blog' => [], 'updates' => [], 'portfolio' => []],
    ]);
}
