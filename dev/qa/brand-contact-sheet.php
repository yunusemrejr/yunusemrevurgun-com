<?php
/**
 * Dev-only contact sheet for the brands: every ui_icon at 24 and 48 px on the page ground and on a
 * dark pine ground, and the plate mark at the sizes it ships in.
 * Run: php dev/qa/brand-contact-sheet.php > dev/qa/brand-contact-sheet.html
 * Then: google-chrome --headless=new --screenshot=dev/qa/brand-contact-sheet.png --window-size=1240,1120 dev/qa/brand-contact-sheet.html
 */
require_once __DIR__ . '/../../views/includes/icons.php';

$icons = array_keys(ui_icon_paths());
$sheet = static function (string $bg, string $fg, string $label) use ($icons): string {
    $cells = '';
    foreach ([24, 48] as $size) {
        $cells .= '<div class="sizerow"><span class="sizelabel">' . $size . ' px</span><div class="cells">';
        foreach ($icons as $name) {
            $cells .= '<figure><span class="glyph">' . ui_icon($name) . '</span><figcaption>' . $name . '</figcaption></figure>';
        }
        $cells .= '</div></div>';
    }
    return '<section class="panel" style="background:' . $bg . ';color:' . $fg . '">'
        . '<h2>' . $label . '</h2>' . $cells . '</section>';
};
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Brand contact sheet</title>
<link rel="stylesheet" href="../../assets/css/variables.css">
<link rel="stylesheet" href="../../assets/css/blueprint.css">
<style>
  body { margin: 0; font: 13px/1.3 "Atkinson Hyperlegible Next", sans-serif; background: #F2F4EF; }
  h1 { font: 600 18px/1.2 "Barlow Semi Condensed", sans-serif; letter-spacing: .04em; margin: 18px 24px 6px; }
  h2 { font: 600 12px/1 "Barlow Semi Condensed", sans-serif; letter-spacing: .14em; text-transform: uppercase; margin: 0 0 14px; opacity: .7; }
  .panel { padding: 22px 24px 10px; margin: 0 0 2px; }
  .sizerow { display: flex; align-items: flex-start; gap: 18px; margin-bottom: 16px; }
  .sizelabel { width: 44px; padding-top: 4px; font-size: 11px; opacity: .65; }
  .cells { display: grid; grid-template-columns: repeat(9, 104px); gap: 8px 14px; }
  figure { margin: 0; text-align: center; }
  figcaption { font-size: 10.5px; margin-top: 6px; opacity: .7; letter-spacing: .02em; }
  .glyph { display: inline-flex; align-items: center; justify-content: center; height: 48px; }
  .sizerow:first-of-type .glyph { height: 26px; }
  .glyph .ui-icon { width: 24px; height: 24px; }
  .sizerow:nth-of-type(2) .glyph .ui-icon { width: 48px; height: 48px; }
  .logos { display: flex; align-items: flex-end; gap: 22px; padding: 4px 0 20px; }
  .logos figure { text-align: left; }
  .logos img { display: block; margin: 0 0 6px; }
  .logos figcaption { margin: 0; }
</style>
</head>
<body>
<h1>Icon and mark contact sheet</h1>
<?= $sheet('#F2F4EF', '#17201B', 'On the page ground') ?>
<?= $sheet('#142019', '#F1EEE4', 'On the pine ground') ?>
<section class="panel" style="background:#F2F4EF;color:#17201B">
  <h2>The mark</h2>
  <div class="logos">
    <?php foreach ([16, 24, 32, 48, 64, 180] as $size): ?>
      <figure>
        <img src="../../assets/images/brand/logo-mark.svg" width="<?= $size ?>" height="<?= $size ?>" alt="">
        <figcaption><?= $size ?> px</figcaption>
      </figure>
    <?php endforeach; ?>
  </div>
</section>
</body>
</html>
