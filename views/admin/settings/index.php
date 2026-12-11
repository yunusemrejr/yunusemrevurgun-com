<?php
require_once __DIR__ . '/../../../config/setPath.php';

require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Settings.php';
require_once __DIR__ . '/../../../includes/csrf.php';
require_once __DIR__ . '/../partials/helpers.php';
Auth::checkLogin();

$settings = new Settings();

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!CSRFProtection::validateToken($_POST['csrf_token'] ?? '')) {
        $error = 'Your security token expired. Reload the page and try again.';
    } else {
        $message = trim((string)($_POST['lockdown_message'] ?? ''));
        $settings->updateSetting('lockdown_mode', isset($_POST['lockdown_mode']) ? '1' : '0');
        if ($message !== '') {
            $settings->updateSetting('lockdown_message', $message);
        }
        adminFlash('success', 'Settings saved.');
        header('Location: ' . FULL_BASE_PATH . 'admin/settings', true, 303);
        exit;
    }
}

$currentSettings = $settings->getAllSettings();

$page = 'settings';
$pageTitle = 'Settings';

include __DIR__ . '/../includes/header.php';
adminRenderFlash();
?>

<?php if ($error !== ''): ?>
    <div class="admin-alert admin-alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span><?= adminH($error) ?></span></div>
<?php endif; ?>

        <div class="settings-container">
            <div class="settings-card" data-sk="box">
                <div class="settings-card-header">
                    <h2 class="settings-card-title">Site access</h2>
                </div>
                <form method="POST" class="settings-form">
                    <?= adminCsrfField() ?>

                    <div class="settings-form-group">
                        <div class="settings-switch-container">
                            <label class="settings-switch">
                                <input type="checkbox" id="lockdown_mode" name="lockdown_mode" role="switch" aria-labelledby="lockdownLabel" aria-describedby="lockdownDesc"
                                       <?php echo isset($currentSettings['lockdown_mode']) && $currentSettings['lockdown_mode'] === '1' ? 'checked' : ''; ?>>
                                <span class="settings-switch-slider"></span>
                            </label>
                            <div class="settings-switch-label">
                                <label class="settings-switch-label-text" id="lockdownLabel" for="lockdown_mode">Lockdown mode</label>
                                <span class="settings-switch-label-desc" id="lockdownDesc">Visitors see the message below instead of the site. You stay signed in to the admin.</span>
                            </div>
                        </div>
                    </div>

                    <div class="settings-form-group">
                        <label for="lockdown_message" class="settings-label">Lockdown message</label>
                        <textarea class="settings-textarea" id="lockdown_message" maxlength="1000" name="lockdown_message" rows="4" placeholder="Enter the message to display during lockdown mode..."><?php echo htmlspecialchars($currentSettings['lockdown_message'] ?? ''); ?></textarea>
                        
                    </div>

                    <button type="submit" class="settings-btn">Save settings</button>
                </form>
            </div>
        </div>


<?php
// Include footer
include __DIR__ . '/../includes/footer.php';
?>
