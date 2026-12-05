<?php
declare(strict_types=1);

// Store links confirmed so far for the current single (read by assets/release/release.js).
require dirname(__DIR__) . '/views/includes/release_spot.php';
rl_config(['data' => dirname(__DIR__) . '/content/release-spotlight.json']);
rl_status_response();
