<?php
require_once __DIR__ . '/../../../config/setPath.php';
require_once __DIR__ . '/../../../global.php';
restrictDirectAccess();

require_once __DIR__ . '/../../../models/Auth.php';
require_once __DIR__ . '/../../../models/Travel.php';
Auth::checkLogin();
require_once __DIR__ . '/../partials/helpers.php';

$travel = new Travel();
$locations = $travel->getAllLocations();

$page = "travel";
$pageTitle = "Travel";
$actionButton = '<button type="button" class="admin-btn admin-btn-primary" id="addLocationBtn"><i class="bi bi-plus-lg" aria-hidden="true"></i>Add location</button>';
include __DIR__ . '/../includes/header.php';
?>




        <p class="admin-list-note travel-summary"><strong><?= (int)$travel->getTotalLocations() ?></strong> locations in <strong><?= (int)$travel->getTotalCountries() ?></strong> countries</p>

        <div class="admin-section">
            <?php if (count($locations) > 0): ?>
            <div class="admin-list">
                <table class="admin-table admin-table-stack">
                    <thead>
                        <tr>
                            <th scope="col">Country</th>
                            <th scope="col">City</th>
                            <th scope="col">Lat</th>
                            <th scope="col">Lng</th>
                            <th scope="col">Visited</th>
                            <th scope="col">Photos</th>
                            <th scope="col"><span class="visually-hidden">Actions</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($locations as $location):
                            $imageCount = (int)$location['image_count'];
                            $visitedDate = !empty($location['visited']) ? date('M d, Y', strtotime($location['visited'])) : '—';
                        ?>
                            <tr data-location-id="<?= (int)$location['id'] ?>">
                                <td class="admin-cell-title"><strong><?= adminH($location['country']) ?></strong></td>
                                <td data-label="City"><?= adminH($location['city']) ?></td>
                                <td data-label="Lat"><?= adminH($location['lat']) ?></td>
                                <td data-label="Lng"><?= adminH($location['lng']) ?></td>
                                <td class="admin-nowrap" data-label="Visited"><?= adminH($visitedDate) ?></td>
                                <td data-label="Photos"><?= $imageCount ?></td>
                                <td class="admin-cell-actions">
                                    <div class="admin-action-buttons">
                                        <button class="admin-btn admin-btn-secondary admin-btn-sm" data-action="manage-photos" data-id="<?= (int)$location['id'] ?>" data-country="<?= adminH($location['country']) ?>" data-city="<?= adminH($location['city']) ?>">
                                            <i class="bi bi-images" aria-hidden="true"></i>Photos<span class="visually-hidden"> of <?= adminH($location['city']) ?></span>
                                        </button>
                                        <button class="admin-btn admin-btn-secondary admin-btn-sm" data-action="edit-location" data-id="<?= (int)$location['id'] ?>" data-country="<?= adminH($location['country']) ?>" data-city="<?= adminH($location['city']) ?>" data-lat="<?= adminH($location['lat']) ?>" data-lng="<?= adminH($location['lng']) ?>" data-visited="<?= adminH($location['visited'] ?? '') ?>">
                                            <i class="bi bi-pencil" aria-hidden="true"></i>Edit<span class="visually-hidden"> <?= adminH($location['city']) ?></span>
                                        </button>
                                        <button class="admin-btn admin-btn-danger admin-btn-sm" data-action="delete-location" data-id="<?= (int)$location['id'] ?>">
                                            <i class="bi bi-trash" aria-hidden="true"></i>Delete<span class="visually-hidden"> <?= adminH($location['city']) ?></span>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
            <?php else: ?>
            <div class="admin-card"><div class="admin-empty-state">
                <i class="bi bi-geo-alt" aria-hidden="true"></i>
                <p>No travel locations yet.</p>
                <button type="button" class="admin-btn admin-btn-primary" id="emptyAddLocationBtn"><i class="bi bi-plus-lg" aria-hidden="true"></i>Add the first location</button>
            </div></div>
            <?php endif; ?>
        </div>


<!-- Add/Edit Location Modal -->
<div class="admin-upload-modal" id="locationModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="locationModalTitle">
    <div class="admin-upload-modal-content">
        <div class="admin-modal-header">
            <h5 class="admin-modal-title" id="locationModalTitle">Add Location</h5>
            <button type="button" class="admin-btn-close" id="closeLocationModalBtn" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        </div>
        <form id="locationForm">
        <div class="admin-modal-body">
            <input type="hidden" id="locationId" name="locationId" value="">
            <div class="admin-form-group">
                <label for="locationCountry" class="admin-form-label">Country *</label>
                <input type="text" class="admin-form-control" id="locationCountry" name="country" placeholder="e.g. Turkey" autocomplete="off" required>
            </div>
            <div class="admin-form-group">
                <label for="locationCity" class="admin-form-label">City *</label>
                <input type="text" class="admin-form-control" id="locationCity" name="city" placeholder="e.g. Istanbul" autocomplete="off" required>
            </div>
            <div class="admin-form-group">
                <label for="locationLat" class="admin-form-label">Latitude *</label>
                <input type="number" step="any" class="admin-form-control" id="locationLat" name="lat" placeholder="41.0082" required>
            </div>
            <div class="admin-form-group">
                <label for="locationLng" class="admin-form-label">Longitude *</label>
                <input type="number" step="any" class="admin-form-control" id="locationLng" name="lng" placeholder="28.9784" required>
            </div>
            <div class="admin-form-group">
                <label for="locationVisited" class="admin-form-label">Visited Date (optional)</label>
                <input type="date" class="admin-form-control" id="locationVisited" name="visited">
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn admin-btn-secondary" id="cancelLocationBtn">Cancel</button>
                <button type="button" class="admin-btn admin-btn-primary" id="saveLocationBtn">Save Location</button>
            </div>
        </div>
        </form>
    </div>
</div>

<!-- Manage Photos Modal -->
<div class="admin-upload-modal" id="photosModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="photosModalTitle">
    <div class="admin-upload-modal-content admin-photos-modal-content">
        <div class="admin-modal-header">
            <h5 class="admin-modal-title" id="photosModalTitle">Manage Photos</h5>
            <button type="button" class="admin-btn-close" id="closePhotosModalBtn" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        </div>
        <div class="admin-modal-body">
            <input type="hidden" id="photoLocationId" value="">

            <!-- Upload Section -->
            <div class="admin-upload-dropzone" id="photoDropzone">
                <i class="bi bi-cloud-upload admin-upload-dropzone-icon" aria-hidden="true"></i>
                <p class="admin-upload-dropzone-text">Drag and drop photos here or click to browse</p>
                <label for="photoFiles" class="visually-hidden">Choose photos to upload</label>
                <input type="file" id="photoFiles" multiple accept="image/*" class="admin-upload-input">
            </div>
            <div class="admin-upload-progress" id="photoUploadProgress">
                <div class="admin-upload-progress-bar" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"></div>
            </div>

            <!-- Existing Photos Grid -->
            <div class="admin-section travel-existing">
                <h6 class="admin-section-title">Existing Photos</h6>
                <div class="admin-gallery-grid" id="photoGrid">
                </div>
            </div>
        </div>
        <div class="admin-modal-footer">
            <div class="admin-upload-buttons">
                <button type="button" class="admin-btn" id="linkFromGalleryBtn"><i class="bi bi-link-45deg" aria-hidden="true"></i>Link from gallery</button>
                <button type="button" class="admin-btn admin-btn-secondary" id="closePhotosBtn">Close</button>
                <button type="button" class="admin-btn admin-btn-primary" id="uploadPhotosBtn" disabled>Upload Photos</button>
            </div>
        </div>
    </div>
</div>

<!-- Gallery Picker Modal -->
<div class="admin-upload-modal" id="galleryPickerModal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="galleryPickerTitle">
    <div class="admin-upload-modal-content travel-picker-content">
        <div class="admin-modal-header">
            <h5 class="admin-modal-title" id="galleryPickerTitle">Select Gallery Image</h5>
            <button type="button" class="admin-btn-close" id="closeGalleryPickerBtn" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        </div>
        <div class="admin-modal-body">
            <p class="admin-list-note">Click an image to link it to this travel location. The file is not copied — it remains in the gallery.</p>
            <div class="admin-gallery-grid" id="galleryPickerGrid">
            </div>
        </div>
    </div>
</div>

<?php include __DIR__ . '/../includes/footer.php'; ?>
