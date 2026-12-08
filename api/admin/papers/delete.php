<?php
/** Papers Delete API: removes the row, the PDF and its cover. */
require __DIR__ . '/_guard.php';

try {
    $id = (int)($_POST['id'] ?? 0);
    $papers = new Papers();
    if ($id <= 0 || !$papers->getPaperById($id)) {
        $papersRespond(404, ['success' => false, 'message' => 'Paper not found']);
    }
    if (!$papers->deletePaper($id)) {
        $papersRespond(500, ['success' => false, 'message' => 'The paper could not be deleted']);
    }
    papersRefreshSitemap('delete');
    $papersRespond(200, ['success' => true, 'message' => 'Paper deleted']);
} catch (Exception $e) {
    error_log('Paper delete failed: ' . $e->getMessage());
    $papersRespond(500, ['success' => false, 'message' => 'The paper could not be deleted']);
}
