<?php
http_response_code(500);
$choice = $_COOKIE['yev_light'] ?? null;
$hour = (int) (new DateTimeImmutable('now', new DateTimeZone('Europe/Istanbul')))->format('G');
$light = is_string($choice) && in_array($choice, ['dawn', 'day', 'night'], true) ? $choice : (($hour >= 10 && $hour < 17) ? 'day' : ((($hour >= 6 && $hour < 10) || ($hour >= 17 && $hour < 19)) ? 'dawn' : 'night'));
?>
<!DOCTYPE html>
<html lang="en" data-sheet="error" data-light="<?= $light ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>500 | Something went wrong</title>
  <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/images/favicon-32.png">
  <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
  <link rel="preload" href="/assets/fonts/shantell-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/atkinson-next-latin.woff2" as="font" type="font/woff2" crossorigin>
  <?php if (is_file(__DIR__ . '/assets/css/core.bundle.min.css')): ?>
  <link rel="stylesheet" href="/assets/css/core.bundle.min.css?v=<?= (int) @filemtime(__DIR__ . '/assets/css/core.bundle.min.css') ?>">
  <?php else: ?>
  <link rel="stylesheet" href="/assets/css/variables.css?v=<?= (int) @filemtime(__DIR__ . '/assets/css/variables.css') ?>">
  <link rel="stylesheet" href="/assets/css/atlas.css?v=<?= (int) @filemtime(__DIR__ . '/assets/css/atlas.css') ?>">
  <?php endif; ?>
</head>
<body class="ui-static-error">
<?php include __DIR__ . '/views/includes/sketch-defs.svg.php'; ?>
  <main>
    <img src="/assets/images/brand/logo-mark.svg" width="72" height="72" alt="" class="ui-static-mark">
    <p class="code">500</p>
    <h1>Something went wrong</h1>
    <p>Temporary server error. Give it a moment, then refresh.</p>
    <a href="/">Back to the homepage</a>
  </main>
  <script defer src="/assets/js/sketch.js?v=<?= (int) @filemtime(__DIR__ . '/assets/js/sketch.js') ?>"></script>
</body>
</html>
