<?php
/**
 * Gallery Upload API
 * Handles image uploads for the gallery
 */

// Keep upload failures JSON-only in production.
error_reporting(E_ALL);
ini_set('display_errors', getenv('MODE') === 'development' ? '1' : '0');

// Allow API access but prevent direct browser access
if (basename($_SERVER['PHP_SELF']) === basename(__FILE__) && 
    (!isset($_SERVER['HTTP_X_REQUESTED_WITH']) || $_SERVER['HTTP_X_REQUESTED_WITH'] !== 'XMLHttpRequest')) {
    http_response_code(403);
    exit('Direct access not allowed');
}

// Include required files
require_once dirname(__DIR__, 3) . '/config/setPath.php';
require_once dirname(__DIR__, 3) . '/global.php';
require_once dirname(__DIR__, 3) . '/models/Auth.php';
require_once dirname(__DIR__, 3) . '/models/Gallery.php';
require_once dirname(__DIR__, 3) . '/includes/csrf.php';

// Set JSON header
header('Content-Type: application/json');

// Check if user is logged in
if (!Auth::checkLogin()) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Authentication required']);
    exit;
}

// PHP silently empties $_POST/$_FILES when the body exceeds post_max_size —
// detect it so users get a clear message instead of a bogus CSRF error.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && empty($_POST) && empty($_FILES)) {
    http_response_code(413);
    echo json_encode(['success' => false, 'message' => 'Upload too large for server limits. Try fewer or smaller files.']);
    exit;
}

// Validate CSRF token
if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Invalid CSRF token']);
    exit;
}

// Check if request is POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

// The slow work below (upload + HEIC conversion on shared hosting) can run
// for minutes. Release the session lock and lift the time cap so the request
// (a) cannot hold other page loads hostage via the PHP session lock, and
// (b) is not killed mid-batch by max_execution_time.
session_write_close();
@set_time_limit(300);

try {
    // Check if files were uploaded
    if (!isset($_FILES['images']) || empty($_FILES['images']['name'][0])) {
        throw new Exception('No images selected');
    }
    
    $gallery = new Gallery();
    $uploadedFiles = [];
    $errors = [];
    
    // Get image title
    $imageTitle = mb_substr(trim(strip_tags((string)($_POST['imageTitle'] ?? 'Untitled'))), 0, 120);
    $imageTitle = $imageTitle !== '' ? $imageTitle : 'Untitled';
    
    // Get album_id if provided
    $albumId = isset($_POST['album_id']) && $_POST['album_id'] !== '' && $_POST['album_id'] !== '0' ? (int)$_POST['album_id'] : null;
    
    // Process each uploaded file
    $fileCount = count($_FILES['images']['name']);
    if ($fileCount > 12) {
        throw new Exception('Please upload 12 images or fewer at once.');
    }
    
    for ($i = 0; $i < $fileCount; $i++) {
        // Check for upload errors
        if ($_FILES['images']['error'][$i] !== UPLOAD_ERR_OK) {
            $errors[] = "File " . ($i + 1) . ": " . getUploadErrorMessage($_FILES['images']['error'][$i]);
            continue;
        }

        // Validate file type using finfo (not client-supplied $_FILES type)
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $_FILES['images']['tmp_name'][$i]);
        $allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif'];

        if (!in_array($mimeType, $allowedTypes, true)) {
            $errors[] = "File " . ($i + 1) . ": Invalid file content (detected: $mimeType). Only JPEG, PNG, GIF, WebP, and HEIC are allowed.";
            continue;
        }

        // Oversized files are auto-compressed instead of rejected (the client
        // usually pre-compresses them in-browser; this covers HEIC and any
        // fallback paths). Animated GIFs stay exempt — recompression would
        // silently destroy their animation.
        $maxSize = 5 * 1024 * 1024; // 5MB
        if ($_FILES['images']['size'][$i] > $maxSize && $mimeType === 'image/gif') {
            $errors[] = "File " . ($i + 1) . ": GIF is over 5MB and cannot be compressed without losing animation. Please choose a smaller GIF.";
            continue;
        }

        // Generate unique filename
        $originalName = $_FILES['images']['name'][$i];
        $extensionByMime = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/gif' => 'gif',
            'image/webp' => 'webp',
            'image/heic' => 'heic',
            'image/heif' => 'heif',
        ];
        $extension = $extensionByMime[$mimeType] ?? strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

        // Handle HEIC/HEIF conversion to JPEG
        $processingSource = $_FILES['images']['tmp_name'][$i];
        $removeProcessingSource = false;

        if (in_array($mimeType, ['image/heic', 'image/heif'])) {
            $convertedPath = convertHeicToJpeg($processingSource);
            if ($convertedPath === false) {
                $errors[] = "File " . ($i + 1) . ": HEIC/HEIF format cannot be processed on this server. Please convert to JPEG before uploading.";
                continue;
            }
            $processingSource = $convertedPath;
            $removeProcessingSource = true;
            $extension = 'jpg';
            $originalName = pathinfo($originalName, PATHINFO_FILENAME) . '.jpg';
        }

        // Anything still over 5MB (HEIC->JPEG can grow, or client compression
        // failed/never ran) is re-encoded here rather than rejected.
        if (filesize($processingSource) > $maxSize) {
            $compressedPath = compressOversizeImage($processingSource);
            if ($compressedPath === false) {
                $errors[] = "File " . ($i + 1) . ": could not be compressed below 5MB automatically. Please choose a smaller image.";
                if ($removeProcessingSource && file_exists($processingSource)) {
                    unlink($processingSource);
                }
                continue;
            }
            if ($removeProcessingSource && file_exists($processingSource)) {
                unlink($processingSource);
            }
            $processingSource = $compressedPath;
            $removeProcessingSource = true;
            $extension = 'jpg';
            $originalName = pathinfo($originalName, PATHINFO_FILENAME) . '.jpg';
        }

        $safeBase = preg_replace('/[^a-zA-Z0-9._-]/', '-', pathinfo($originalName, PATHINFO_FILENAME));
        $safeBase = trim($safeBase, '-_.') ?: 'gallery-image';
        $filename = bin2hex(random_bytes(10)) . '_' . $safeBase . '.' . $extension;

        // Set upload path using absolute path resolution
        $uploadDir = dirname(__DIR__, 3) . '/uploads/gallery/';
        $uploadPath = $uploadDir . $filename;

        // Create upload directory if it doesn't exist
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }

        // Move file to target (handles both original uploads and converted files)
        $fileMoved = $removeProcessingSource
            ? rename($processingSource, $uploadPath)
            : move_uploaded_file($processingSource, $uploadPath);

        if ($fileMoved && $removeProcessingSource) {
            // tempnam() files are 0600; move_uploaded_file() relaxes that, rename() does not.
            chmod($uploadPath, 0644);
        }

        if ($fileMoved) {
            // Add to database
            $imageData = [
                'filename' => $filename,
                'title' => $imageTitle,
                'album_id' => $albumId,
                'uploaded_at' => date('Y-m-d H:i:s')
            ];

            try {
                $saved = $gallery->addImage($imageData);
            } catch (Throwable $e) {
                // The file has already been moved into place; do not leave it
                // behind when the database insert throws.
                unlink($uploadPath);
                throw $e;
            }

            if ($saved) {
                $uploadedFiles[] = $filename;
            } else {
                // Remove file if database insert failed
                unlink($uploadPath);
                $errors[] = "File " . ($i + 1) . ": Failed to save to database";
            }
        } else {
            $errors[] = "File " . ($i + 1) . ": Failed to upload file";
        }

        // Clean up any remaining temp file from conversion
        if ($removeProcessingSource && file_exists($processingSource)) {
            unlink($processingSource);
        }
    }

    // Prepare response
    $response = [
        'success' => count($uploadedFiles) > 0,
        'uploaded_count' => count($uploadedFiles),
        'total_count' => $fileCount,
        'uploaded_files' => $uploadedFiles
    ];
    
    if (!empty($errors)) {
        $response['errors'] = $errors;
        $response['message'] = count($uploadedFiles) . ' files uploaded successfully, ' . count($errors) . ' failed';
    } else {
        $response['message'] = 'All files uploaded successfully';
    }
    
    echo json_encode($response);
    
} catch (Exception $e) {
    // A converted or compressed temp source that was not moved yet must not stay behind.
    if (!empty($removeProcessingSource) && isset($processingSource) && is_file($processingSource)) {
        @unlink($processingSource);
    }
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Upload failed: ' . $e->getMessage()
    ]);
}

/**
 * Convert HEIC/HEIF image to JPEG
 * Tries Imagick extension first, falls back to exec(convert)
 */
function convertHeicToJpeg(string $sourcePath): string|false
{
    // Method 1: Imagick extension
    // tempnam() creates the file; it is used as the output itself ("jpeg:" fixes the
    // format), so no second suffixed path is left behind and every failure unlinks it.
    if (extension_loaded('imagick')) {
        $tempPath = false;
        try {
            $imagick = new Imagick($sourcePath);
            $format = $imagick->getImageFormat();
            if (in_array(strtoupper($format), ['HEIC', 'HEIF'])) {
                $imagick->setImageFormat('jpeg');
                $imagick->setImageCompressionQuality(90);
                $tempPath = tempnam(sys_get_temp_dir(), 'heic_');
                if ($tempPath !== false) {
                    $imagick->writeImage('jpeg:' . $tempPath);
                    $imagick->clear();
                    return $tempPath;
                }
            }
        } catch (Exception $e) {
            // Fall through to next method
            if ($tempPath !== false) {
                @unlink($tempPath);
            }
        }
    }

    // Method 2: exec() with ImageMagick convert command
    $whichConvert = trim(shell_exec('which convert 2>/dev/null') ?? '');
    if (!empty($whichConvert) && is_executable($whichConvert)) {
        $tempPath = tempnam(sys_get_temp_dir(), 'heic_');
        if ($tempPath === false) {
            return false;
        }
        $cmd = escapeshellcmd($whichConvert) . ' '
            . escapeshellarg($sourcePath) . ' '
            . '-quality 90 '
            . escapeshellarg('jpeg:' . $tempPath)
            . ' 2>/dev/null';
        exec($cmd, $output, $returnCode);
        if ($returnCode === 0 && file_exists($tempPath) && filesize($tempPath) > 0) {
            return $tempPath;
        }
        if (file_exists($tempPath)) {
            unlink($tempPath);
        }
    }

    return false;
}

/**
 * Re-encode an oversized image to JPEG (max 2560px edge, quality ladder
 * 82 -> 62) until it fits under the 5MB upload cap. Returns a temp path
 * (caller must unlink) or false when compression failed.
 */
function compressOversizeImage(string $sourcePath): string|false
{
    $maxBytes = 5 * 1024 * 1024;

    // Method 1: Imagick extension
    // As in convertHeicToJpeg(): the tempnam() file is the output itself, never a suffixed copy.
    if (extension_loaded('imagick')) {
        foreach ([82, 62] as $quality) {
            $tempPath = false;
            try {
                $img = new Imagick($sourcePath);
                // Flatten transparency onto white (JPEG has no alpha).
                $img->setImageBackgroundColor('white');
                $img->setImageAlphaChannel(Imagick::ALPHACHANNEL_REMOVE);
                if (max($img->getImageWidth(), $img->getImageHeight()) > 2560) {
                    $img->scaleImage(2560, 2560, true);
                }
                $img->setImageFormat('jpeg');
                $img->setImageCompressionQuality($quality);
                $img->stripImage();
                $tempPath = tempnam(sys_get_temp_dir(), 'cmp_');
                if ($tempPath === false) {
                    break;
                }
                $img->writeImage('jpeg:' . $tempPath);
                $img->clear();
                if (file_exists($tempPath) && filesize($tempPath) > 0 && filesize($tempPath) <= $maxBytes) {
                    return $tempPath;
                }
                @unlink($tempPath);
            } catch (Exception $e) {
                // Fall through to the CLI method.
                if ($tempPath !== false) {
                    @unlink($tempPath);
                }
                break;
            }
        }
    }

    // Method 2: exec() with ImageMagick convert command
    $whichConvert = trim(shell_exec('which convert 2>/dev/null') ?? '');
    if (!empty($whichConvert) && is_executable($whichConvert)) {
        foreach ([82, 62] as $quality) {
            $tempPath = tempnam(sys_get_temp_dir(), 'cmp_');
            if ($tempPath === false) {
                break;
            }
            $cmd = escapeshellcmd($whichConvert) . ' '
                . escapeshellarg($sourcePath) . ' '
                . '-background white -alpha remove -resize "2560x2560>" -strip -quality ' . $quality . ' '
                . escapeshellarg('jpeg:' . $tempPath)
                . ' 2>/dev/null';
            exec($cmd, $output, $returnCode);
            if ($returnCode === 0 && file_exists($tempPath) && filesize($tempPath) > 0 && filesize($tempPath) <= $maxBytes) {
                return $tempPath;
            }
            if (file_exists($tempPath)) {
                unlink($tempPath);
            }
        }
    }

    return false;
}

/**
 * Get human-readable upload error message
 */
function getUploadErrorMessage($errorCode) {
    switch ($errorCode) {
        case UPLOAD_ERR_INI_SIZE:
        case UPLOAD_ERR_FORM_SIZE:
            return 'File too large';
        case UPLOAD_ERR_PARTIAL:
            return 'File partially uploaded';
        case UPLOAD_ERR_NO_FILE:
            return 'No file uploaded';
        case UPLOAD_ERR_NO_TMP_DIR:
            return 'Missing temporary folder';
        case UPLOAD_ERR_CANT_WRITE:
            return 'Failed to write file';
        case UPLOAD_ERR_EXTENSION:
            return 'Upload stopped by extension';
        default:
            return 'Unknown upload error';
    }
}
?>
