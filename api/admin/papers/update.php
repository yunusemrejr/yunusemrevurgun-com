<?php
/** Papers Update API: edit the title and abstract. The slug never changes. */
require __DIR__ . '/_guard.php';

try {
    $id = (int)($_POST['id'] ?? 0);
    $papers = new Papers();
    if ($id <= 0 || !$papers->getPaperById($id)) {
        $papersRespond(404, ['success' => false, 'message' => 'Paper not found']);
    }
    $data = array_intersect_key($_POST, ['title' => 1, 'abstract' => 1]);
    if (!$data) {
        $papersRespond(422, ['success' => false, 'message' => 'Nothing to update']);
    }
    $papers->updatePaper($id, $data);
    papersRefreshSitemap('update');
    $papersRespond(200, ['success' => true, 'message' => 'Paper updated']);
} catch (Exception $e) {
    $papersRespond(422, ['success' => false, 'message' => $e->getMessage()]);
}
