<?php
/**
 * Papers Upload API
 * Stores one PDF plus the page-1 cover the admin browser rendered, with the
 * title, abstract and page count the browser read from the PDF.
 */

require __DIR__ . '/_guard.php';

function papersFail(int $status, string $message): void {
    global $papersRespond;
    $papersRespond($status, ['success' => false, 'message' => $message]);
}

$saved = [];
try {
    $file = $_FILES['paper'] ?? null;
    if (!$file || $file['error'] === UPLOAD_ERR_NO_FILE) {
        throw new InvalidArgumentException('No PDF selected.');
    }
    if ($file['error'] !== UPLOAD_ERR_OK) {
        throw new InvalidArgumentException(papersUploadError((int)$file['error']));
    }
    if ($file['size'] <= 0) {
        throw new InvalidArgumentException('The PDF is empty.');
    }
    if ($file['size'] > Papers::MAX_FILE_SIZE) {
        throw new InvalidArgumentException('The PDF is larger than ' . Papers::sizeLabel(Papers::MAX_FILE_SIZE) . '.');
    }

    $originalName = (string)$file['name'];
    if (strtolower(pathinfo($originalName, PATHINFO_EXTENSION)) !== 'pdf') {
        throw new InvalidArgumentException('Only .pdf files are accepted.');
    }
    $head = file_get_contents($file['tmp_name'], false, null, 0, 1024);
    if ($head === false || !str_contains($head, '%PDF-')) {
        throw new InvalidArgumentException('The file is not a PDF.');
    }
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime = $finfo ? finfo_file($finfo, $file['tmp_name']) : '';
    if (!in_array($mime, ['application/pdf', 'application/x-pdf', 'application/octet-stream'], true)) {
        throw new InvalidArgumentException("The file is not a PDF (detected: $mime).");
    }

    $uploadDir = dirname(__DIR__, 3) . '/' . Papers::UPLOAD_DIR . '/';
    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) {
        throw new RuntimeException('The upload folder is not writable.');
    }

    // No dots in the stored name: Apache can act on any extension in a name ("x.php.pdf"),
    // so the only extension is the one chosen here.
    $safeBase = preg_replace('/[^a-zA-Z0-9_-]+/', '-', pathinfo($originalName, PATHINFO_FILENAME));
    $safeBase = substr(trim((string)$safeBase, '-_') ?: 'paper', 0, 80);
    $stem = bin2hex(random_bytes(8)) . '_' . $safeBase;
    $pdfName = $stem . '.pdf';
    if (!move_uploaded_file($file['tmp_name'], $uploadDir . $pdfName)) {
        throw new RuntimeException('The PDF could not be saved.');
    }
    chmod($uploadDir . $pdfName, 0644);
    $saved[] = $pdfName;

    // Page-1 picture rendered by the admin browser. Optional: a paper without one lists without a sheet.
    $coverName = null;
    $cover = $_FILES['cover'] ?? null;
    if ($cover && $cover['error'] === UPLOAD_ERR_OK && $cover['size'] > 0 && $cover['size'] <= Papers::MAX_COVER_SIZE) {
        $info = @getimagesize($cover['tmp_name']);
        $types = [IMAGETYPE_WEBP => 'webp', IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png'];
        if ($info && isset($types[$info[2]]) && $info[0] >= 100 && $info[0] <= 2400 && $info[1] >= 100 && $info[1] <= 4000) {
            $coverName = $stem . '.cover.' . $types[$info[2]];
            if (move_uploaded_file($cover['tmp_name'], $uploadDir . $coverName)) {
                chmod($uploadDir . $coverName, 0644);
                $saved[] = $coverName;
            } else {
                $coverName = null;
            }
        }
    }

    $title = Papers::cleanText($_POST['title'] ?? '', Papers::MAX_TITLE);
    if ($title === '') {
        $title = Papers::fallbackTitle($uploadDir . $pdfName, $originalName);
    }

    $papers = new Papers();
    $id = $papers->addPaper([
        'title' => $title,
        'abstract' => $_POST['abstract'] ?? '',
        'page_count' => (int)($_POST['page_count'] ?? 0),
        'filename' => $pdfName,
        'cover' => $coverName,
        'original_filename' => $originalName,
        'file_size' => filesize($uploadDir . $pdfName),
    ]);
    if ($id === false) {
        throw new RuntimeException('The paper could not be saved to the database.');
    }
    $saved = []; // The row exists now: its files stay even if a later step fails.

    try {
        (new Sitemap())->generateSitemapXML();
    } catch (Exception $sitemapError) {
        error_log('Sitemap snapshot failed after paper upload: ' . $sitemapError->getMessage());
    }

    $row = $papers->getPaperById($id);
    echo json_encode([
        'success' => true,
        'message' => 'Paper published',
        'paper' => ['id' => $id, 'title' => $row['title'], 'url' => Papers::pageUrl($row)],
    ]);
} catch (Throwable $e) {
    foreach ($saved as $name) {
        @unlink(dirname(__DIR__, 3) . '/' . Papers::UPLOAD_DIR . '/' . $name);
    }
    $client = $e instanceof InvalidArgumentException;
    if (!$client) error_log('Paper upload failed: ' . $e->getMessage());
    papersFail($client ? 422 : 500, $client ? $e->getMessage() : 'Upload failed: ' . $e->getMessage());
}

function papersUploadError(int $code): string {
    switch ($code) {
        case UPLOAD_ERR_INI_SIZE:
        case UPLOAD_ERR_FORM_SIZE:
            return 'The PDF is larger than the server accepts (' . ini_get('upload_max_filesize') . ').';
        case UPLOAD_ERR_PARTIAL:
            return 'The upload was cut off. Try again.';
        case UPLOAD_ERR_NO_TMP_DIR:
            return 'The server has no temporary folder.';
        case UPLOAD_ERR_CANT_WRITE:
            return 'The server could not write the file.';
        default:
            return 'The upload failed (code ' . $code . ').';
    }
}
