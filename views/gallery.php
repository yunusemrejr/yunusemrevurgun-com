<?php
require_once dirname(__DIR__) . '/config/setPath.php';
require_once dirname(__DIR__) . '/models/Gallery.php';
require_once __DIR__ . '/includes/ui.php';

$gallery = new Gallery();

// Get albums with their images
$albumData = $gallery->getAlbumsWithImages();

// Filter out empty albums (except for backward compatibility check)
$hasAlbums = false;
$hasUnassigned = false;
foreach ($albumData as $album) {
    if (isset($album['is_unassigned'])) {
        if ($album['image_count'] > 0) {
            $hasUnassigned = true;
        }
    } else {
        if ($album['image_count'] > 0) {
            $hasAlbums = true;
        }
    }
}

// If no albums exist at all, fall back to single grid (backward compatible)
$useSingleGrid = !$hasAlbums && !$hasUnassigned;
if ($useSingleGrid) {
    $images = $gallery->getAllImages(false);
}

// Structured data for the photographs themselves (invisible): one
// ImageObject per visible image so image search can index them with their
// titles, sizes and upload dates instead of guessing from filenames.
$galleryImages = $gallery->getAllImages(false);
$galleryItems = [];
foreach ($galleryImages as $galleryImage) {
    if (empty($galleryImage['filename'])) continue;
    $galleryItems[] = ['anchor' => null, 'item' => seo_image_object(
        'uploads/gallery/' . ltrim((string)$galleryImage['filename'], '/'),
        (string)($galleryImage['title'] ?? ''),
        isset($galleryImage['uploaded_at']) ? (string)$galleryImage['uploaded_at'] : null
    )];
}
$galleryMeta = $galleryItems !== [] ? [seo_collection_graph('Gallery', 'gallery', $galleryItems)] : [];
$galleryFresh = seo_newest_stamp($galleryImages, ['uploaded_at']);
if ($galleryFresh !== null) $galleryMeta['date_modified'] = $galleryFresh;

// The set itself as a schema.org ImageGallery: one node per visible album (or the single grid),
// each carrying its photos' metadata, so image search reads the photos as one gallery with an
// owner instead of loose images that happen to share a URL.
$galleryUrl = rtrim(FULL_BASE_PATH, '/') . '/gallery';
$buildImageGallery = static function (string $name, ?string $description, array $set, string $fragment) use ($galleryUrl): array {
    $media = [];
    foreach ($set as $image) {
        if (empty($image['filename'])) continue;
        $media[] = seo_image_object(
            'uploads/gallery/' . ltrim((string)$image['filename'], '/'),
            (string)($image['title'] ?? ''),
            isset($image['uploaded_at']) ? (string)$image['uploaded_at'] : null
        );
    }
    $node = [
        '@type' => 'ImageGallery',
        '@id' => $galleryUrl . '#' . $fragment,
        'url' => $galleryUrl . '#' . $fragment,
        'name' => $name,
        'isPartOf' => ['@id' => $galleryUrl . '#webpage'],
        'author' => ['@id' => rtrim(FULL_BASE_PATH, '/') . '/#person'],
    ];
    $description = trim((string)$description);
    if ($description !== '') $node['description'] = $description;
    if ($media !== []) $node['image'] = $media;
    return $node;
};
$imageGalleryNodes = [];
if ($useSingleGrid) {
    if ($galleryItems !== []) $imageGalleryNodes[] = $buildImageGallery('Gallery', null, $images, 'gallery');
} else {
    foreach (array_values($albumData) as $albumIndex => $album) {
        if ((int)($album['image_count'] ?? 0) < 1) continue;
        $albumName = trim((string)($album['name'] ?? ''));
        if ($albumName === '') $albumName = 'Gallery';
        $imageGalleryNodes[] = $buildImageGallery(
            $albumName,
            (string)($album['description'] ?? ''),
            (array)($album['images'] ?? []),
            'album-' . ($albumIndex + 1) . '-' . trim((string)preg_replace('/[^a-z0-9]+/', '-', strtolower($albumName)), '-')
        );
    }
}
if ($imageGalleryNodes !== []) $galleryMeta[] = seo_script($imageGalleryNodes);

// One grid of photographs per set; the viewer (assets/js/gallery-viewer.js) opens them on the same page. "Untitled" is the
// upload default, not a caption, so it is not shown; the alt text then names the set and the position instead.
$renderAlbumGrid = static function (array $set, string $setName, int $eager): void {
    $total = count($set);
    $captionOf = static function (array $image): string {
        $title = trim((string)($image['title'] ?? ''));
        return strcasecmp($title, 'Untitled') === 0 ? '' : $title;
    };
    ?>
                    <div class="atlas-gallery-grid">
                        <?php foreach (array_values($set) as $i => $image):
                            $file = 'uploads/gallery/' . ltrim((string)($image['filename'] ?? ''), '/');
                            $thumb = Gallery::thumbnailFile($image['filename'] ?? null) ?? $file;
                            $caption = $captionOf($image);
                            $alt = $caption !== '' ? $caption : $setName . ', photo ' . ($i + 1) . ' of ' . $total;
                        ?>
                        <figure>
                            <a href="<?= htmlspecialchars(FULL_BASE_PATH . $file) ?>" data-gallery-photo><img src="<?= htmlspecialchars(FULL_BASE_PATH . $thumb) ?>"<?= ui_image_size_attrs($thumb) ?> alt="<?= htmlspecialchars($alt) ?>" loading="<?= $i < $eager ? 'eager' : 'lazy' ?>" decoding="async"></a>
                            <?php if ($caption !== ''): ?><figcaption><?= htmlspecialchars($caption) ?></figcaption><?php endif; ?>
                        </figure>
                        <?php endforeach; ?>
                    </div>
    <?php
};

ui_render_head(
    'Gallery — Experiments | Yunus Emre Vurgun, Developer',
    'Visual archive by Yunus Emre Vurgun — projects, processes, and technical explorations.',
    $galleryMeta
);
?>
<body>
<div class="ui-page">
    <?php ui_render_navbar('Gallery'); ?>

    <main class="ui-main" id="main-content" tabindex="-1">
    <?php ui_render_scene_band(); ?>
        <section class="ui-section">
            <p class="ui-eyebrow">Archive</p>
            <h1 class="ui-section-title">Gallery</h1>
            <p class="ui-section-text">Photos and moments captured over time. Use the arrows or arrow keys to move through the set.</p>
        </section>

        <?php if ($useSingleGrid): ?>
            <!-- Backward compatible: single grid when no albums exist -->
            <section class="ui-section atlas-gallery-album atlas-gallery-album--plain" data-gallery-album data-album-name="Gallery">
                <?php if (empty($images)): ?>
                    <div class="ui-empty ui-empty-plate">No gallery images available yet. Explore <a href="<?= FULL_BASE_PATH ?>travel">travel</a> and <a href="<?= FULL_BASE_PATH ?>videos">videos</a>.</div>
                <?php else: ?>
                    <?php $renderAlbumGrid($images, 'Gallery', 4); ?>
                <?php endif; ?>
            </section>
        <?php else: ?>
            <!-- Album-based grouping -->
            <?php $eagerPhotos = 4; ?>
            <?php foreach ($albumData as $album): ?>
                <?php if ($album['image_count'] > 0): ?>
                <section class="ui-section atlas-gallery-album" data-gallery-album data-album-name="<?= htmlspecialchars((string)$album['name']) ?>">
                    <div class="ui-album-header">
                        <h2 class="ui-album-title"><?= htmlspecialchars($album['name']) ?></h2>
                        <span class="ui-album-count"><?= (int)$album['image_count'] ?> <?= (int)$album['image_count'] === 1 ? 'photo' : 'photos' ?></span>
                        <?php if (!empty($album['description'])): ?>
                        <p class="ui-album-description"><?= htmlspecialchars($album['description']) ?></p>
                        <?php endif; ?>
                    </div>
                    <?php $renderAlbumGrid($album['images'], (string)$album['name'], $eagerPhotos); $eagerPhotos = 0; ?>
                </section>
                <?php endif; ?>
            <?php endforeach; ?>
        <?php endif; ?>
        <?php if ($galleryItems !== []): ?>
        <dialog class="atlas-viewer" data-gallery-viewer aria-label="Photo viewer">
            <p class="atlas-viewer-status"><span data-viewer-count aria-live="polite"></span> <span class="atlas-viewer-album" data-viewer-album></span></p>
            <button type="button" class="atlas-viewer-button atlas-viewer-close" data-viewer-close aria-label="Close viewer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </button>
            <button type="button" class="atlas-viewer-button atlas-viewer-prev" data-viewer-prev aria-label="Previous photo">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <figure class="atlas-viewer-figure">
                <img data-viewer-image width="1600" height="1200" alt="Selected gallery photograph, enlarged" decoding="async">
                <figcaption data-viewer-caption hidden></figcaption>
            </figure>
            <button type="button" class="atlas-viewer-button atlas-viewer-next" data-viewer-next aria-label="Next photo">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
        </dialog>
        <?php endif; ?>
    </main>

    <?php ui_render_footer(); ?>
</div>

<?php ui_render_tracker_codes(dirname(__DIR__)); ?>
<script data-cfasync="false" src="<?= FULL_BASE_PATH ?>assets/js/gallery-viewer.js?v=<?= filemtime(__DIR__ . '/../assets/js/gallery-viewer.js') ?>" defer></script>

</body>
</html>
