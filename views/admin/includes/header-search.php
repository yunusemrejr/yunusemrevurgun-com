<?php
require_once dirname(__DIR__, 3) . '/config/setPath.php';

// Prevent direct access
if (basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    header('Location: ' . FULL_BASE_PATH);
    exit;
}
?>
<div class="admin-search" id="adminSearch">
    <button class="admin-search-toggle" type="button" id="adminSearchToggle" aria-label="Search" aria-expanded="false"><i class="bi bi-search" aria-hidden="true"></i></button>
    <div class="admin-search-field">
        <i class="bi bi-search admin-search-icon" aria-hidden="true"></i>
        <input class="admin-search-input" type="search" id="adminSearchInput" placeholder="Search blog, updates, projects" aria-label="Search the admin"
               role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="adminSearchResults" autocomplete="off" spellcheck="false">
        <span class="admin-search-key" aria-hidden="true">/</span>
    </div>
    <div id="adminSearchResults" class="admin-search-results" role="listbox" aria-label="Search results"></div>
    <p class="visually-hidden" id="adminSearchStatus" role="status" aria-live="polite"></p>
</div>
