<?php
/**
 * Portfolio projects added from the repository instead of the admin form.
 *
 * Portfolio::applySeeds() inserts each entry once, on the first web request
 * after a deploy, and records its key in `portfolio_seeds`. A project deleted
 * or edited in the admin panel afterwards stays that way. `image_source` is a
 * tracked file; it is copied into uploads/portfolio/ like an admin upload,
 * because deleting a project unlinks its image.
 */
return [
    'franok' => [
        'title' => 'Franok',
        'description' => 'An open English–Turkish language model trained from scratch. Chat in your browser or on Ubuntu, search saved conversations, and explore how its eight feed-forward banks route each token.',
        'image_source' => 'assets/images/portfolio/franok.png',
        'project_url' => 'https://franok.yunusemrevurgun.com/',
        'github_url' => 'https://github.com/yunusemrejr/Franok',
        'technologies' => 'PyTorch, WebAssembly SIMD, JavaScript, Electron',
        'category' => 'AI/ML',
        'completion_date' => '2026-11-18',
        'featured' => 0,
    ],
    // Update only this previous URL once; later admin edits remain untouched.
    'shopfloor-subdomain-20261031' => [
        'replace_project_url' => [
            'from' => 'https://shopfloor.space',
            'to' => 'https://shopfloorspace.yunusemrevurgun.com/',
        ],
    ],
    // Drop version numbers from language names in every project (owner request 2026-11-03).
    'tech-no-versions-20261103' => [
        'strip_tech_versions' => ['PHP', 'Python'],
    ],
    'faultory' => [
        'title' => 'Faultory',
        'description' => 'An independent interactive investigation platform for curious minds. Explore 24 source-linked case files across engineering failures, scientific discoveries, history and complex systems. Examine evidence and timelines, compare explanations, and trace cause and effect. No accounts: the notebook stays in the browser, with export/import and offline PWA support. Don’t just read what happened. Investigate why.',
        'image_source' => 'assets/images/portfolio/faultory.png',
        'project_url' => 'https://faultory.cc/',
        'github_url' => '',
        'technologies' => 'JavaScript, HTML, CSS, PHP hosting, SQLite editorial tooling, PWA',
        'category' => 'Web Development',
        'completion_date' => '2026-10-31',
        'featured' => 0,
    ],
    'paperoom' => [
        'title' => 'Paperoom',
        'description' => 'Free printable games for gatherings, classrooms and family tables. Make custom word or 75-ball bingo, 90-ball tickets, word searches with answer keys, and editable prompt cards in English, Spanish, Arabic, Brazilian Portuguese, Simplified Chinese and French. All game content is processed in the browser, with direct A4 and Letter PDF downloads, large-print layouts, offline PWA support and separate optional analytics.',
        'image_source' => 'assets/images/portfolio/paperoom.png',
        'project_url' => 'https://paperoom.yunusemrevurgun.com/',
        'github_url' => '',
        'technologies' => 'JavaScript, HTML, CSS, SVG',
        'category' => 'Web Development',
        'completion_date' => '2026-10-29',
        'featured' => 0,
    ],
    'kiwibro' => [
        'title' => 'Kiwibro',
        'description' => 'A local-first AI agent for Linux that runs on LM Studio. Chat with any model on your machine, keep a global memory you can edit, and let it search the web, edit files or run commands inside its own workspace, with your permission. Python and Flask behind a GNOME-style browser window; no cloud, no accounts, no telemetry. Fully open source (MIT).',
        'image_source' => 'assets/images/portfolio/kiwibro.webp',
        'project_url' => '',
        'github_url' => 'https://github.com/yunusemrejr/kiwibro',
        'technologies' => 'Python, Flask, JavaScript, SQLite',
        'category' => 'AI/ML',
        'completion_date' => '2026-10-21',
        'featured' => 1,
    ],
    'flyingkiwi' => [
        'title' => 'Flyingkiwi',
        'description' => 'An experimental English and Turkish AI chat project with a simple, elegant interface. Two language-specific local models and browser-based WASM/WebGPU deployment are in development. The current public preview does not generate replies.',
        'image_source' => '',
        'project_url' => 'https://flyingkiwi.yunusemrevurgun.com/',
        'github_url' => '',
        'technologies' => 'JavaScript, Python, WASM/WebGPU research',
        'category' => 'AI/ML',
        'completion_date' => null,
        'featured' => 0,
    ],
    'borderbasket-20261101' => [
        'title' => 'BorderBasket',
        'description' => 'Compare dated official prices for the same products across countries, then model local tax, a confirmed tourist refund, card fees and home-country import costs. Includes a real scheduled cache for two paid apps in 44 regional stores, manually reviewed audio hardware prices in eight markets, a five-item travel break-even basket and an offline shopping watchlist. Unknown taxes and purchase eligibility stay visible.',
        'image_source' => 'assets/images/portfolio/borderbasket.png',
        'project_url' => 'https://borderbasket.yunusemrevurgun.com/',
        'github_url' => '',
        'technologies' => 'PHP, SQLite, JavaScript, PWA, scheduled API cache',
        'category' => 'Web Development',
        'completion_date' => '2026-11-01',
        'featured' => 0,
    ],
    'fixmint-20261103' => [
        'title' => 'fixmint',
        'description' => 'Free, instant browser tools for the chores that waste an afternoon: compress or resize photos to a target size, convert iPhone HEIC pictures, strip photo location data, merge, split and rotate PDFs, clean text pasted from PDFs, count words, split bills, compare unit prices, count days, convert time zones, make QR codes that never expire and test a webcam, microphone, speakers, keyboard or screen. Everything runs on the visitor\'s device: no uploads, no sign-up, installable and offline-ready, with a blog that explains each fix.',
        'image_source' => 'assets/images/portfolio/fixmint.webp',
        'project_url' => 'https://fixmint.cc/',
        'github_url' => '',
        'technologies' => 'PHP, vanilla JavaScript, HTML, CSS, PWA, Web Audio, Canvas, pdf-lib',
        'category' => 'Web Development',
        'completion_date' => '2026-11-03',
        'featured' => 0,
    ],
    'yaver-20261227' => [
        'title' => 'YAVER',
        'description' => 'Yunus’s Agent for Verification, Execution and Research — a 1.5 MB offline-first pure C++20 terminal assistant running a looped 3B model (YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext) on AVX2/FMA/F16C, with 4 parallel rank-16 .ylora adapters, 6 C++ DynamicML plugins, continuous Jarvis SQLite/FTS5/vector memory, 19 tools, Bubblewrap sandbox, DeleteShield never-delete guard and streaming robotic English TTS.',
        'image_source' => 'assets/images/downloads/yaver.webp',
        'project_url' => 'https://yunusemrevurgun.com/yaver',
        'github_url' => 'https://github.com/yunusemrejr/yaver',
        'technologies' => 'C++20, AVX2/FMA/F16C, SQLite FTS5, Bubblewrap, Klatt DSP',
        'category' => 'AI/ML',
        'completion_date' => '2026-12-27',
        'featured' => 1,
    ],
];
