<?php
// Get the project root directory using __DIR__

require_once dirname(__DIR__, 3) . '/config/setPath.php';

//prevent direct access to this file
if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}

// If global.php is not included, include it and restrict direct access
if (file_exists('../../../global.php')) {
    require_once '../../../global.php';
    restrictDirectAccess();
}
?>
<?php
require_once __DIR__ . '/../../../global.php';
verifyAdminAction();
require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Blog.php';
Auth::checkLogin();
require_once __DIR__ . '/../partials/helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $csrfToken = $_POST['csrf_token'] ?? '';
    if (!hash_equals($_SESSION['csrf_token'] ?? '', $csrfToken)) {
        http_response_code(403);
        $error = 'Invalid security token. Please refresh and try again.';
    }

    // Handle auto-save requests
    if (!isset($error) && isset($_POST['auto_save']) && $_POST['auto_save'] === '1') {
        // For auto-save, just return a simple success response
        header('Content-Type: application/json');
        echo json_encode(['status' => 'success', 'message' => 'Auto-saved']);
        exit;
    }

    if (!isset($error)) {
    try {
        $blog = new Blog();

        // Handle featured image upload
        if (isset($_FILES['featured_image']) && $_FILES['featured_image']['error'] === UPLOAD_ERR_OK) {
            $upload_dir = __DIR__ . '/../../../uploads/blog/';

            // Create directory if it doesn't exist
            if (!file_exists($upload_dir)) {
                mkdir($upload_dir, 0755, true);
            }

            $allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
            $tmpPath = $_FILES['featured_image']['tmp_name'];
            $mime = @mime_content_type($tmpPath) ?: '';
            $size = (int)($_FILES['featured_image']['size'] ?? 0);
            if (!in_array($mime, $allowedMime, true)) {
                throw new Exception('Invalid image format. Allowed: JPEG, PNG, WebP, GIF.');
            }
            if ($size <= 0 || $size > 5 * 1024 * 1024) {
                throw new Exception('Image size must be less than 5MB.');
            }
            $originalName = basename($_FILES['featured_image']['name']);
            $sanitizedName = preg_replace('/[^a-zA-Z0-9_-]/', '-', pathinfo($originalName, PATHINFO_FILENAME));
            // Extension comes from the detected MIME, never from the client filename
            $extByMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
            $filename = uniqid('', true) . '_' . $sanitizedName . '.' . $extByMime[$mime];
            $upload_file = $upload_dir . $filename;

            if (move_uploaded_file($_FILES['featured_image']['tmp_name'], $upload_file)) {
                $_POST['featured_image'] = 'uploads/blog/' . $filename;
            } else {
                throw new Exception('Failed to upload image.');
            }
        }

        // Ensure we have a valid slug
        if (empty($_POST['slug']) && !empty($_POST['title'])) {
            $_POST['slug'] = $blog->createSlug($_POST['title']);
        }

        $_POST['status'] = (($_POST['status'] ?? 'draft') === 'published') ? 'published' : 'draft';


        if ($blog->createPost($_POST)) {
            header('Location: ' . FULL_BASE_PATH . 'admin/blog');
            exit;
        } else {
            $error = "Failed to create blog post. Please try again.";
        }
    } catch (Exception $e) {
        $error = $e->getMessage();
    }
    }
}
?>
<?php
// Set page title
$page = "blog-create";
$pageTitle = "Create Blog Post";
$actionButton = '<a class="admin-btn" href="' . adminH(FULL_BASE_PATH . 'admin/blog') . '"><i class="bi bi-arrow-left" aria-hidden="true"></i>All posts</a>';
// Include header
include __DIR__ . '/../includes/header.php';
?>

    <div class="blog-admin-form-container">
        <?php if (isset($error)): ?>
            <div class="admin-alert admin-alert-danger" id="formError" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span><?= adminH($error) ?></span></div>
        <?php endif; ?>

        <form method="POST" action="<?=  FULL_BASE_PATH ?>admin/blog/create" enctype="multipart/form-data" class="blog-admin-form admin-form">
            <?= adminCsrfField() ?>

            <div class="blog-admin-form-group">
                <label for="title" class="blog-admin-form-label">Title</label>
                <input type="text" class="blog-admin-form-control" id="title" name="title"<?= !empty($error) ? ' aria-invalid="true" aria-describedby="formError"' : '' ?> required>
            </div>

            <div class="blog-admin-form-group">
                <label for="slug" class="blog-admin-form-label">Slug (URL)</label>
                <input type="text" class="blog-admin-form-control" id="slug" name="slug" placeholder="Auto-generated from title if left empty">
                <div class="blog-admin-form-text">The URL-friendly version of the title. Leave empty to auto-generate.</div>
            </div>

            <div class="blog-admin-form-group">
                <label class="blog-admin-form-label" id="contentLabel">Content</label>
                <div class="blog-admin-editor-toolbar" role="toolbar" aria-label="Formatting">
                    <div class="btn-group">
                        <button type="button" data-command="bold" title="Bold" aria-label="Bold">
                            <i class="bi bi-type-bold" aria-hidden="true"></i>
                        </button>
                        <button type="button" data-command="italic" title="Italic" aria-label="Italic">
                            <i class="bi bi-type-italic" aria-hidden="true"></i>
                        </button>
                        <button type="button" data-command="underline" title="Underline" aria-label="Underline">
                            <i class="bi bi-type-underline" aria-hidden="true"></i>
                        </button>
                    </div>
                    <div class="btn-group">
                        <button type="button" data-command="insertUnorderedList" title="Bullet List" aria-label="Bullet List">
                            <i class="bi bi-list-ul" aria-hidden="true"></i>
                        </button>
                        <button type="button" data-command="insertOrderedList" title="Numbered List" aria-label="Numbered List">
                            <i class="bi bi-list-ol" aria-hidden="true"></i>
                        </button>
                    </div>
                    <div class="btn-group">
                        <button type="button" data-command="createLink" title="Insert Link" aria-label="Insert Link">
                            <i class="bi bi-link" aria-hidden="true"></i>
                        </button>
                        <button type="button" data-command="insertImage" title="Insert Image" aria-label="Insert Image">
                            <i class="bi bi-image" aria-hidden="true"></i>
                        </button>
                    </div>
                </div>
                <div contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="contentLabel" class="blog-admin-content-editor" id="content" data-placeholder="Start writing your blog post..."></div>
                <textarea name="content" id="hidden-content" hidden aria-hidden="true"></textarea>
            </div>

            <div class="blog-admin-form-group">
                <label for="excerpt" class="blog-admin-form-label">Excerpt</label>
                <textarea class="blog-admin-form-control" id="excerpt" name="excerpt" rows="3" placeholder="A short summary of your blog post..."></textarea>
                <div class="blog-admin-form-text">Auto-filled as you write. Edit it anytime to lock your custom version.</div>
            </div>

            <div class="blog-admin-form-group">
                <label for="featured_image" class="blog-admin-form-label">Featured Image</label>
                <input type="file" class="blog-admin-form-control" id="featured_image" name="featured_image" accept="image/*">
                <div class="blog-admin-form-text">Supported formats: JPEG, PNG, GIF, WebP. Maximum size: 5MB.</div>
                <div id="image-preview" class="blog-admin-image-preview"></div>
            </div>

            <div class="blog-admin-form-group">
                <label for="meta_keywords" class="blog-admin-form-label">Meta Keywords</label>
                <input type="text" class="blog-admin-form-control" id="meta_keywords" name="meta_keywords" placeholder="keyword1, keyword2, keyword3">
                <div class="blog-admin-form-text">Auto-filled from the title and content. Edit anytime to lock your custom tags.</div>
            </div>

            <div class="blog-admin-form-group">
                <label for="meta_description" class="blog-admin-form-label">Meta Description</label>
                <textarea class="blog-admin-form-control" id="meta_description" name="meta_description" rows="3" placeholder="A custom meta description for search engines..."></textarea>
                <div class="blog-admin-form-text">Auto-filled as you write. Edit anytime to lock your custom description.</div>
            </div>

            <div class="blog-admin-form-group">
                <label for="status" class="blog-admin-form-label">Status</label>
                <select class="blog-admin-form-control" id="status" name="status" required>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                </select>
            </div>

            <div class="blog-admin-form-group">
                <span class="blog-admin-form-label" id="previewLabel">Preview</span>
                <div class="blog-admin-preview" id="preview" role="region" aria-labelledby="previewLabel"></div>
            </div>

            <div class="admin-form-actions">
                <button type="submit" class="admin-btn admin-btn-primary">Create post</button>
                <a href="<?=  FULL_BASE_PATH ?>admin/blog" class="admin-btn">Cancel</a>
            </div>
        </form>
    </div>

<?php
// Include footer
include __DIR__ . '/../includes/footer.php';





?>
