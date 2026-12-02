(function($) {
    'use strict';

    // Shared dialog from admin-dialogs.js. Without it nothing destructive runs.
    function adminConfirm(options) {
        if (typeof AdminPanel !== 'undefined' && typeof AdminPanel.confirm === 'function') {
            return AdminPanel.confirm(options);
        }
        if (typeof AdminPanel !== 'undefined' && typeof AdminPanel.showNotification === 'function') {
            AdminPanel.showNotification('The confirmation dialog did not load. Reload the page and try again.', 'error');
        }
        return Promise.resolve(false);
    }

    // Server message from a failed request, else the HTTP error text.
    function requestError(xhr, error) {
        return (xhr && xhr.responseJSON && xhr.responseJSON.message) || error || 'Request failed';
    }

    function extendAdminPanel() {
        if (typeof AdminPanel === 'undefined') {
            setTimeout(extendAdminPanel, 100);
            return;
        }

        $.extend(AdminPanel, {

        initTravel: function() {
            this.initLocationModal();
            this.initPhotosModal();
            this.initGalleryPicker();
            this.bindTravelEvents();
        },

        // ==================== LOCATION METHODS ====================

        initLocationModal: function() {
            window.openLocationModal = this.openLocationModal.bind(this);
            window.closeLocationModal = this.closeLocationModal.bind(this);
            window.saveLocation = this.saveLocation.bind(this);
            window.deleteLocation = this.deleteLocation.bind(this);
        },

        openLocationModal: function(locationId, country, city, lat, lng, visited) {
            const $modal = $('#locationModal');
            if ($modal.length) {
                $modal.css('display', 'flex');
                $('body').css('overflow', 'hidden');

                const $title = $('#locationModalTitle');
                const $id = $('#locationId');
                const $country = $('#locationCountry');
                const $city = $('#locationCity');
                const $lat = $('#locationLat');
                const $lng = $('#locationLng');
                const $visited = $('#locationVisited');

                if (locationId) {
                    $title.text('Edit Location');
                    $id.val(locationId);
                    $country.val(country || '');
                    $city.val(city || '');
                    $lat.val(lat || '');
                    $lng.val(lng || '');
                    $visited.val(visited || '');
                } else {
                    $title.text('Add Location');
                    $id.val('');
                    $country.val('');
                    $city.val('');
                    $lat.val('');
                    $lng.val('');
                    $visited.val('');
                }

                setTimeout(() => $country.focus(), 100);
            }
        },

        closeLocationModal: function() {
            const $modal = $('#locationModal');
            if ($modal.length) {
                $modal.css('display', 'none');
                $('body').css('overflow', '');
                $('#locationForm')[0].reset();
            }
        },

        saveLocation: function() {
            const $id = $('#locationId');
            const country = $('#locationCountry').val().trim();
            const city = $('#locationCity').val().trim();
            const lat = $('#locationLat').val().trim();
            const lng = $('#locationLng').val().trim();
            const visited = $('#locationVisited').val();

            if (!country || !city || !lat || !lng) {
                AdminPanel.showNotification('Country, city, latitude, and longitude are required', 'error');
                $('#saveLocationBtn').prop('disabled', false);
                return;
            }

            const latNum = parseFloat(lat);
            const lngNum = parseFloat(lng);
            if (isNaN(latNum) || isNaN(lngNum) || Math.abs(latNum) > 90 || Math.abs(lngNum) > 180) {
                AdminPanel.showNotification('Latitude must be -90..90 and longitude -180..180', 'error');
                $('#saveLocationBtn').prop('disabled', false);
                return;
            }

            const action = $id.val() ? 'update' : 'create';
            const csrfToken = $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').val();
            const formData = new FormData();
            formData.append('csrf_token', csrfToken);
            formData.append('action', action);
            formData.append('country', country);
            formData.append('city', city);
            formData.append('lat', lat);
            formData.append('lng', lng);
            formData.append('visited', visited || '');
            if ($id.val()) {
                formData.append('id', $id.val());
            }

            $.ajax({
                url: window.FULL_BASE_PATH + 'api/admin/travel/locations.php',
                method: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                },
                complete: function() {
                    $('#saveLocationBtn').prop('disabled', false);
                },
                success: function(response) {
                    if (response.success) {
                        AdminPanel.showNotification('Location saved successfully', 'success');
                        AdminPanel.closeLocationModal();
                        setTimeout(() => {
                            window.location.reload();
                        }, 1000);
                    } else {
                        AdminPanel.showNotification('Failed to save: ' + (response.message || 'Unknown error'), 'error');
                    }
                },
                error: function(xhr, status, error) {
                    AdminPanel.showNotification('Failed to save: ' + requestError(xhr, error), 'error');
                }
            });
        },

        deleteLocation: function(locationId) {
            if (!locationId) return;
            adminConfirm({
                title: 'Delete location?',
                message: 'Delete this location? All associated photos will also be removed from the database (files remain on disk).',
                confirmLabel: 'Delete',
                danger: true
            }).then(function(ok) {
                if (!ok) return;

                const csrfToken = $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').val();
                const formData = new FormData();
                formData.append('csrf_token', csrfToken);
                formData.append('action', 'delete');
                formData.append('id', locationId);

                $.ajax({
                    url: window.FULL_BASE_PATH + 'api/admin/travel/locations.php',
                    method: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    success: function(response) {
                        if (response.success) {
                            AdminPanel.showNotification('Location deleted successfully', 'success');
                            setTimeout(() => {
                                window.location.reload();
                            }, 1000);
                        } else {
                            AdminPanel.showNotification('Failed to delete: ' + (response.message || 'Unknown error'), 'error');
                        }
                    },
                    error: function(xhr, status, error) {
                        AdminPanel.showNotification('Failed to delete: ' + requestError(xhr, error), 'error');
                    }
                });
            });
        },

        // ==================== PHOTO METHODS ====================

        initPhotosModal: function() {
            window.openPhotosModal = this.openPhotosModal.bind(this);
            window.closePhotosModal = this.closePhotosModal.bind(this);
            window.loadLocationPhotos = this.loadLocationPhotos.bind(this);
            window.uploadTravelPhotos = this.uploadTravelPhotos.bind(this);
            window.deleteTravelPhoto = this.deleteTravelPhoto.bind(this);
            window.unlinkTravelPhoto = this.unlinkTravelPhoto.bind(this);
            window.openGalleryPicker = this.openGalleryPicker.bind(this);
        },

        openPhotosModal: function(locationId, country, city) {
            const $modal = $('#photosModal');
            if ($modal.length) {
                $modal.css('display', 'flex');
                $('body').css('overflow', 'hidden');

                $('#photoLocationId').val(locationId);
                $('#photosModalTitle').text('Manage Photos — ' + city + ', ' + country);
                $('#photoGrid').empty();
                $('#uploadPhotosBtn').prop('disabled', true);
                $('#photoUploadProgress').hide();

                this.loadLocationPhotos(locationId);
            }
        },

        closePhotosModal: function() {
            const $modal = $('#photosModal');
            if ($modal.length) {
                $modal.css('display', 'none');
                $('body').css('overflow', '');
                $('#photoFiles')[0].files = new DataTransfer().files;
            }
        },

        loadLocationPhotos: function(locationId) {
            const $grid = $('#photoGrid');
            const imageBase = window.FULL_BASE_PATH + 'uploads/travel/';
            const staticBase = window.FULL_BASE_PATH + 'assets/images/travel/';
            const galleryBase = window.FULL_BASE_PATH + 'uploads/gallery/';

            $.ajax({
                url: window.FULL_BASE_PATH + 'api/admin/travel/photos.php',
                method: 'GET',
                data: { location_id: locationId },
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                },
                success: function(response) {
                    $grid.empty();
                    var photos = (response && response.success && Array.isArray(response.photos)) ? response.photos : [];
                    if (photos.length > 0) {
                        photos.forEach(function(photo) {
                            var filename = photo.filename || '';
                            var isGallery = photo.source === 'gallery';

                            // Build from text nodes, not string HTML, so titles and
                            // filenames cannot break out of an attribute or tag.
                            var $item = $('<div>').addClass('admin-gallery-item');
                            if (photo.id != null) $item.attr('data-photo-id', photo.id);
                            var $card = $('<div>').addClass('admin-card');
                            var $container = $('<div>').addClass('admin-gallery-image-container');

                            if (filename) {
                                var $img = $('<img>').addClass('admin-gallery-image')
                                    .attr('src', (isGallery ? galleryBase : imageBase) + filename)
                                    .attr('alt', photo.title || filename)
                                    .attr('loading', 'lazy');
                                $img.one('error', function() { $img.attr('src', staticBase + filename); });
                                $container.append($img);
                            }

                            if (isGallery) {
                                $container.append(
                                    $('<span>').addClass('admin-badge')
                                        .css({ 'background': 'var(--color-accent)', 'color': 'var(--color-text-inverse)', 'font-size': '0.65rem', 'padding': '0.1rem 0.4rem' })
                                        .text('Gallery')
                                );
                            }

                            var $body = $('<div>').addClass('admin-card-body');
                            if (photo.id != null) {
                                var $action = $('<button>').addClass('admin-btn admin-btn-sm').attr('data-id', photo.id);
                                if (isGallery) {
                                    $action.addClass('admin-btn-secondary').attr('data-action', 'unlink-photo')
                                        .append($('<i>').addClass('bi bi-link-45deg')).append(' Unlink');
                                } else {
                                    $action.addClass('admin-btn-danger').attr('data-action', 'delete-photo')
                                        .append($('<i>').addClass('bi bi-trash')).append(' Delete');
                                }
                                $body.append($action);
                            }

                            $card.append($container).append($body);
                            $item.append($card);
                            $grid.append($item);
                        });
                    } else {
                        $grid.html('<div class="admin-empty-photos">No photos for this location yet.</div>');
                    }
                },
                error: function() {
                    $grid.html('<div class="admin-empty-photos">No photos for this location yet.</div>');
                }
            });
        },

        uploadTravelPhotos: function() {
            const locationId = $('#photoLocationId').val();
            const $files = $('#photoFiles');

            if (!locationId || !$files[0].files.length) {
                AdminPanel.showNotification('Please select at least one photo', 'error');
                return;
            }
            if ($files[0].files.length > 12) {
                AdminPanel.showNotification('Please upload 12 images or fewer at once', 'error');
                return;
            }

            // Same limits as api/admin/travel/upload.php: max 12 files, 5 MB
            // each (upload.php:71,94), JPEG/PNG/GIF/WebP/HEIC/HEIF only. The
            // server skips one bad file and keeps the rest, so the client does
            // the same instead of rejecting the whole batch.
            const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif'];
            const maxSize = 5 * 1024 * 1024;
            const allFiles = Array.from($files[0].files);
            const rejected = allFiles.filter((file) => {
                return allowedTypes.indexOf(file.type) === -1 || file.size > maxSize;
            });
            const accepted = allFiles.filter((file) => {
                return allowedTypes.indexOf(file.type) !== -1 && file.size <= maxSize;
            });
            if (rejected.length > 0) {
                const names = rejected.map((f) => f.name).join(', ');
                if (accepted.length === 0) {
                    AdminPanel.showNotification('No valid images: ' + names + '. Use JPEG, PNG, GIF, WebP, or HEIC of at most 5MB.', 'error');
                    return;
                }
                AdminPanel.showNotification('Skipped (wrong type or over 5MB): ' + names, 'warning');
            }

            const $progress = $('#photoUploadProgress');
            $progress.show();
            this.updateTravelProgress(0);
            $('#uploadPhotosBtn').prop('disabled', true);

            const csrfToken = $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').val();
            const formData = new FormData();
            formData.append('csrf_token', csrfToken);
            formData.append('location_id', locationId);

            accepted.forEach((file) => {
                formData.append('images[]', file);
            });

            $.ajax({
                url: window.FULL_BASE_PATH + 'api/admin/travel/upload.php',
                method: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                },
                xhr: function() {
                    const xhr = new window.XMLHttpRequest();
                    xhr.upload.addEventListener('progress', function(evt) {
                        if (evt.lengthComputable) {
                            AdminPanel.updateTravelProgress(evt.loaded / evt.total * 100);
                        }
                    }, false);
                    return xhr;
                },
                success: function(response) {
                    AdminPanel.updateTravelProgress(100);
                    if (response.success) {
                        const failed = Array.isArray(response.errors) ? response.errors.length : 0;
                        AdminPanel.showNotification(failed ? response.message + ': ' + response.errors.join(' ') : 'Photos uploaded successfully', failed ? 'warning' : 'success');
                        $('#photoFiles')[0].files = new DataTransfer().files;
                        $('#uploadPhotosBtn').prop('disabled', true);
                        AdminPanel.loadLocationPhotos(locationId);
                    } else {
                        AdminPanel.showNotification('Upload failed: ' + ((Array.isArray(response.errors) && response.errors.join(' ')) || response.message || 'Unknown error'), 'error');
                        $('#uploadPhotosBtn').prop('disabled', false);
                    }
                },
                error: function(xhr, status, error) {
                    AdminPanel.updateTravelProgress(0);
                    AdminPanel.showNotification('Upload failed: ' + requestError(xhr, error), 'error');
                    $('#uploadPhotosBtn').prop('disabled', false);
                }
            });
        },

        unlinkTravelPhoto: function(imageId) {
            if (!imageId) return;
            adminConfirm({
                title: 'Unlink photo?',
                message: 'Unlink this gallery image from this travel location? The original file stays in the gallery.',
                confirmLabel: 'Unlink'
            }).then(function(ok) {
                if (!ok) return;

                const csrfToken = $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').val();
                const formData = new FormData();
                formData.append('csrf_token', csrfToken);
                formData.append('id', imageId);

                $.ajax({
                    url: window.FULL_BASE_PATH + 'api/admin/travel/delete-image.php',
                    method: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    success: function(response) {
                        if (response.success) {
                            AdminPanel.showNotification('Gallery image unlinked', 'success');
                            const locationId = $('#photoLocationId').val();
                            AdminPanel.loadLocationPhotos(locationId);
                        } else {
                            AdminPanel.showNotification('Failed to unlink: ' + (response.message || 'Unknown error'), 'error');
                        }
                    },
                    error: function(xhr, status, error) {
                        AdminPanel.showNotification('Failed to unlink: ' + requestError(xhr, error), 'error');
                    }
                });
            });
        },

        deleteTravelPhoto: function(imageId) {
            if (!imageId) return;
            adminConfirm({
                title: 'Delete photo?',
                message: 'Delete this photo? This cannot be undone.',
                confirmLabel: 'Delete',
                danger: true
            }).then(function(ok) {
                if (!ok) return;

                const csrfToken = $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').val();
                const formData = new FormData();
                formData.append('csrf_token', csrfToken);
                formData.append('id', imageId);

                $.ajax({
                    url: window.FULL_BASE_PATH + 'api/admin/travel/delete-image.php',
                    method: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    success: function(response) {
                        if (response.success) {
                            AdminPanel.showNotification('Photo deleted', 'success');
                            const locationId = $('#photoLocationId').val();
                            AdminPanel.loadLocationPhotos(locationId);
                        } else {
                            AdminPanel.showNotification('Failed to delete: ' + (response.message || 'Unknown error'), 'error');
                        }
                    },
                    error: function(xhr, status, error) {
                        AdminPanel.showNotification('Failed to delete: ' + requestError(xhr, error), 'error');
                    }
                });
            });
        },

        updateTravelProgress: function(percent) {
            const $progressBar = $('#photoUploadProgress .admin-upload-progress-bar');
            if ($progressBar.length) {
                $progressBar.css('width', percent + '%').attr('aria-valuenow', percent);
                $progressBar.text(Math.round(percent) + '%');
            }
        },

        // ==================== GALLERY PICKER METHODS ====================

        initGalleryPicker: function() {
            window.selectGalleryImage = this.selectGalleryImage.bind(this);
            window.loadGalleryPickerPage = this.loadGalleryPickerPage.bind(this);
        },

        openGalleryPicker: function() {
            const $modal = $('#galleryPickerModal');
            if (!$modal.length) return;

            $modal.css('display', 'flex');
            $('body').css('overflow', 'hidden');

            $('#galleryPickerGrid').html('<div class="admin-empty-photos">Loading gallery images...</div>');
            this.loadGalleryPickerPage(1);
        },

        closeGalleryPicker: function() {
            const $modal = $('#galleryPickerModal');
            if ($modal.length) {
                $modal.css('display', 'none');
                $('body').css('overflow', '');
            }
        },

        loadGalleryPickerPage: function(page) {
            const $grid = $('#galleryPickerGrid');
            const galleryBase = window.FULL_BASE_PATH + 'uploads/gallery/';

            $.ajax({
                url: window.FULL_BASE_PATH + 'api/admin/gallery-images.php',
                method: 'GET',
                data: { page: page, limit: 24 },
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                },
                success: function(response) {
                    $grid.empty();
                    if (response.success && Array.isArray(response.images) && response.images.length > 0) {
                        response.images.forEach(function(img) {
                            var filename = img.filename || '';
                            const $item = $('<div>').addClass('admin-gallery-item gallery-picker-item').attr('data-image-id', img.id).attr('data-filename', filename);
                            const $card = $('<div>').addClass('admin-card').css('cursor', 'pointer');
                            const $container = $('<div>').addClass('admin-gallery-image-container');
                            if (filename) {
                                $container.append(
                                    $('<img>').addClass('admin-gallery-image')
                                        .attr('src', galleryBase + filename)
                                        .attr('alt', img.title || filename)
                                        .attr('loading', 'lazy')
                                );
                            }
                            const $body = $('<div>').addClass('admin-card-body');
                            $body.append(
                                $('<p>').css({ 'font-size': '0.75rem', 'margin': '0', 'overflow': 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' })
                                    .text(img.title || 'Untitled')
                            );
                            $card.append($container).append($body);
                            $item.append($card);
                            $grid.append($item);
                        });

                        // Pagination
                        var $pagination = $('<div>').addClass('gallery-pagination').css({'display':'flex','gap':'0.5rem','justify-content':'center','margin-top':'1rem'});
                        if (response.page > 1) {
                            $pagination.append('<button class="admin-btn admin-btn-secondary admin-btn-sm" data-gallery-page="' + (response.page - 1) + '">Previous</button>');
                        }
                        $pagination.append('<span style="padding:0.25rem 0.5rem;font-size:0.8rem;">Page ' + response.page + ' of ' + response.total_pages + '</span>');
                        if (response.page < response.total_pages) {
                            $pagination.append('<button class="admin-btn admin-btn-secondary admin-btn-sm" data-gallery-page="' + (response.page + 1) + '">Next</button>');
                        }
                        $grid.append($pagination);
                    } else {
                        $grid.html('<div class="admin-empty-photos">No gallery images available.</div>');
                    }
                },
                error: function() {
                    $grid.html('<div class="admin-empty-photos">Failed to load gallery images.</div>');
                }
            });
        },

        selectGalleryImage: function(imageId, filename) {
            if (!imageId || !filename) return;
            adminConfirm({
                title: 'Link gallery image?',
                message: 'Link this gallery image to the current travel location? The file will not be copied.',
                confirmLabel: 'Link'
            }).then(function(ok) {
                if (!ok) return;

                const locationId = $('#photoLocationId').val();
                if (!locationId) {
                    AdminPanel.showNotification('No travel location selected', 'error');
                    return;
                }

                const csrfToken = $('meta[name="csrf-token"]').attr('content') || $('input[name="csrf_token"]').val();
                const formData = new FormData();
                formData.append('csrf_token', csrfToken);
                formData.append('location_id', locationId);
                formData.append('image_id', imageId);

                $.ajax({
                    url: window.FULL_BASE_PATH + 'api/admin/travel/link-gallery-image.php',
                    method: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    success: function(response) {
                        if (response.success) {
                            AdminPanel.showNotification('Gallery image linked successfully', 'success');
                            AdminPanel.closeGalleryPicker();
                            AdminPanel.loadLocationPhotos(locationId);
                        } else {
                            AdminPanel.showNotification('Failed to link: ' + (response.message || 'Unknown error'), 'error');
                        }
                    },
                    error: function(xhr, status, error) {
                        AdminPanel.showNotification('Failed to link: ' + requestError(xhr, error), 'error');
                    }
                });
            });
        },

        // ==================== EVENT BINDINGS ====================

        bindTravelEvents: function() {
            // Location modal events
            $(document).on('click', '#locationModal', function(e) {
                if (e.target === this) AdminPanel.closeLocationModal();
            });
            $(document).on('keydown', function(e) {
                if (e.key === 'Escape' && $('#locationModal').is(':visible')) AdminPanel.closeLocationModal();
            });

            // Photos modal events
            $(document).on('click', '#photosModal', function(e) {
                if (e.target === this) AdminPanel.closePhotosModal();
            });
            $(document).on('keydown', function(e) {
                if (e.key === 'Escape' && $('#photosModal').is(':visible')) AdminPanel.closePhotosModal();
            });

            // Gallery picker modal events
            $(document).on('click', '#galleryPickerModal', function(e) {
                if (e.target === this) AdminPanel.closeGalleryPicker();
            });
            $(document).on('keydown', function(e) {
                if (e.key === 'Escape' && $('#galleryPickerModal').is(':visible')) AdminPanel.closeGalleryPicker();
            });

            // Add location button
            $(document).on('click', '#addLocationBtn, #emptyAddLocationBtn', function() {
                AdminPanel.openLocationModal();
            });

            // Edit location button
            $(document).on('click', '[data-action="edit-location"]', function() {
                const id = $(this).data('id');
                const country = $(this).data('country');
                const city = $(this).data('city');
                const lat = $(this).data('lat');
                const lng = $(this).data('lng');
                const visited = $(this).data('visited');
                AdminPanel.openLocationModal(id, country, city, lat, lng, visited);
            });

            // Delete location button
            $(document).on('click', '[data-action="delete-location"]', function() {
                AdminPanel.deleteLocation($(this).data('id'));
            });

            // Manage photos button
            $(document).on('click', '[data-action="manage-photos"]', function() {
                const id = $(this).data('id');
                const country = $(this).data('country');
                const city = $(this).data('city');
                AdminPanel.openPhotosModal(id, country, city);
            });

            // Save location button
            $(document).on('click', '#saveLocationBtn', function() {
                const $btn = $(this);
                if ($btn.prop('disabled')) return;
                $btn.prop('disabled', true);
                AdminPanel.saveLocation();
            });

            // Enter key inside the location form = save (never a GET page reload)
            $(document).on('submit', '#locationForm', function(e) {
                e.preventDefault();
                $('#saveLocationBtn').trigger('click');
            });

            // Close location modal
            $(document).on('click', '#closeLocationModalBtn, #cancelLocationBtn', function() {
                AdminPanel.closeLocationModal();
            });

            // Close photos modal
            $(document).on('click', '#closePhotosModalBtn, #closePhotosBtn', function() {
                AdminPanel.closePhotosModal();
            });

            // Link from Gallery button
            $(document).on('click', '#linkFromGalleryBtn', function() {
                AdminPanel.openGalleryPicker();
            });

            // Gallery picker: close
            $(document).on('click', '#closeGalleryPickerBtn', function() {
                AdminPanel.closeGalleryPicker();
            });

            // Gallery picker: select image
            $(document).on('click', '.gallery-picker-item', function() {
                const imageId = $(this).data('image-id');
                const filename = $(this).data('filename');
                AdminPanel.selectGalleryImage(imageId, filename);
            });

            // Gallery picker: pagination
            $(document).on('click', '[data-gallery-page]', function() {
                const page = $(this).data('gallery-page');
                AdminPanel.loadGalleryPickerPage(page);
            });

            // Photo file preview
            $(document).on('change', '#photoFiles', function() {
                const files = this.files;
                if (files.length > 12) {
                    AdminPanel.showNotification('Please upload 12 images or fewer at once', 'error');
                    this.value = '';
                    $('#uploadPhotosBtn').prop('disabled', true);
                    return;
                }
                $('#uploadPhotosBtn').prop('disabled', files.length === 0);
            });

            // Upload photos button
            $(document).on('click', '#uploadPhotosBtn', function() {
                const $btn = $(this);
                if ($btn.prop('disabled')) return;
                AdminPanel.uploadTravelPhotos();
            });

            // Delete photo button
            $(document).on('click', '[data-action="delete-photo"]', function() {
                AdminPanel.deleteTravelPhoto($(this).data('id'));
            });

            // Unlink photo button (gallery-sourced images only)
            $(document).on('click', '[data-action="unlink-photo"]', function() {
                AdminPanel.unlinkTravelPhoto($(this).data('id'));
            });

            // Drag & drop for photos
            const $dropzone = $('#photoDropzone');
            if ($dropzone.length) {
                $dropzone.on('dragover', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    $(this).addClass('dragover');
                });
                $dropzone.on('dragleave', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    $(this).removeClass('dragover');
                });
                $dropzone.on('drop', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    $(this).removeClass('dragover');
                    const files = e.originalEvent.dataTransfer.files;
                    const $fileInput = $('#photoFiles');
                    if ($fileInput.length && files.length > 0) {
                        $fileInput[0].files = files;
                        $fileInput.trigger('change');
                    }
                });
                $dropzone.on('click', function(e) {
                    if (e.target && e.target.type === 'file') return;
                    $('#photoFiles').trigger('click');
                });
                $dropzone.on('touchstart', function(e) {
                    $(this).addClass('dragover');
                });
                $dropzone.on('touchend', function(e) {
                    e.preventDefault();
                    $(this).removeClass('dragover');
                    $('#photoFiles').click();
                });
            }
        }
        });
    }

    extendAdminPanel();

    $(document).ready(function() {
        if (typeof AdminPanel !== 'undefined' && typeof AdminPanel.initTravel === 'function') {
            AdminPanel.initTravel();
        }
    });

})(jQuery);
