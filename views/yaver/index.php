<?php
require_once dirname(__DIR__, 2) . '/config/setPath.php';
require_once dirname(__DIR__, 2) . '/views/includes/ui.php';
require_once dirname(__DIR__, 2) . '/views/includes/seo.php';

$root = dirname(__DIR__, 2);
$githubUrl = 'https://github.com/yunusemrejr/yaver';
$hfUrl = 'https://huggingface.co/yunusemrejr/YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext';
$modelScopeUrl = 'https://www.modelscope.ai/models/yunusemrejr/YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext';
$downloadsUrl = FULL_BASE_PATH . 'downloads';

$mascotFile = 'assets/images/yaver.svg';
$shotFile = 'assets/images/downloads/yaver.webp';
$mascotUrl = FULL_BASE_PATH . $mascotFile . '?v=' . (@filemtime($root . '/' . $mascotFile) ?: 1);
$shotUrl = FULL_BASE_PATH . $shotFile . '?v=' . (@filemtime($root . '/' . $shotFile) ?: 1);

$origin = seo_origin();
$pageUrl = $origin . '/yaver';
$title = 'YAVER – Offline-First C++20 Local AI Agent & Looped 3B Model';
$description = 'Yunus’s Agent for Verification, Execution and Research — a 2.2 MB offline-first pure C++20 terminal assistant with a looped 3B model, library04Kn0wledge, ephemeral HTML popups, live follow-up merging, and 0% idle CPU.';

$architecture = [
    [
        'label' => 'Runtime',
        'title' => '2.2 MB zero-OpenMP C++20 binary',
        'text' => 'Stripped Linux x86_64 executable driving an AVX2/FMA/F16C Q4_0/Q8_0 .yvr engine on a hybrid short-spin/futex ComputePool with fused QKV/Gate+Up kernels (0.00% idle CPU, 50–55% lower active CPU).',
    ],
    [
        'label' => 'Model',
        'title' => 'Looped 3B core & DynamicLoRA',
        'text' => 'YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext on SmolLM3-3B with a 6-layer Looped Core, 4 parallel rank-16 .ylora adapters, 3 built-in neural engines, and 6 DynamicML plugins.',
    ],
    [
        'label' => 'Knowledge & ML',
        'title' => 'library04Kn0wledge & self-healing ML',
        'text' => '12.96 MB mmap LZMA2 archive packing 4,920 unified wiki/skill/component/template entries with BM25F, a distilled 96-d INT8 AVX2 semantic encoder (86.3% Recall@10), an online MLP reranker, and a SCHED_IDLE evolving background ML supervisor.',
    ],
    [
        'label' => 'Popups & live steering',
        'title' => 'Ephemeral HTML popups & live follow-ups',
        'text' => '52 KB ephemeral WebKitGTK 4.1 popup helper (zero disk files, strict offline CSP, live EVAL_JS patching) plus non-blocking live follow-up merging that steers active tasks without losing KV context or completed tool work.',
    ],
    [
        'label' => 'Memory & safety',
        'title' => '24 tools, Jarvis memory & DeleteShield',
        'text' => 'Continuous single-entity SQLite/FTS5/vector memory, 7 living Markdown docs, Bubblewrap sandboxing, explicit permission diffs before mutations, and DeleteShield blocking file removal.',
    ],
    [
        'label' => 'Voice',
        'title' => 'Streaming robotic English TTS',
        'text' => 'Pure C++ Klatt/formant synthesizer streaming robotic English speech at 22050 Hz directly from the local machine with mid-tag abort recovery.',
    ],
];

$specs = [
    ['Full name', 'Yunus’s Agent for Verification, Execution and Research'],
    ['Binaries', '2.2 MB stripped pure C++20 <code>yaver</code> + 52 KB ephemeral WebKitGTK 4.1 <code>yaver-popup</code> (zero OpenMP/libgomp)'],
    ['Inference', 'AVX2/FMA/F16C Q4_0/Q8_0 <code>.yvr</code> engine with fused QKV/Gate+Up kernels and hybrid spin/futex <code>ComputePool</code>'],
    ['Model', '<code>YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext</code> (1.74 GiB <code>.yvr</code>, 343 tensors, built on <code>SmolLM3-3B</code> with 6-layer Looped Core)'],
    ['Knowledge base', '<code>library04Kn0wledge.ykb</code> (12.96 MB LZMA2, 4,920 entries, BM25F + 96-d INT8 AVX2 distilled semantic encoder, 8.80 ms avg query, 8/8 top-1 recall) + always-on self-healing <code>BackgroundMLSupervisor</code>'],
    ['Training (Colab T4)', 'Looped Core val NLL 2.2444 → 2.1942 (−0.0502); 4 rank-16 <code>.ylora</code> adapters (47.7 MiB each); Router 100% / LoopController 100% / Telemetry MSE 0.00013'],
    ['Ryzen 5 7530U', '0.00% idle &amp; post-turn CPU · active CPU cut 50–55% (242.7% eco / 274.7% balanced vs 544.2% prior baseline) · 18.69/2.63 tok/s (T=1), 14.03/1.80 tok/s (T=2) · 2.16–2.25 GiB RSS'],
    ['Adaptation', '4 parallel rank-16 <code>.ylora</code> adapters, 3 built-in neural engines, 6 C++ DynamicML plugins, online reranker MLP, and evolving background supervisor'],
    ['Popups &amp; TUI', 'Ephemeral WebKitGTK 4.1 rendered HTML popups (zero disk files unless saved; preserved in Jarvis memory) + eventfd TUI with non-blocking live follow-up merging'],
    ['Memory', 'Continuous single-entity Jarvis SQLite/FTS5/vector memory + popup history + 7 living Markdown docs'],
    ['Tools &amp; guards', '24 tools, Bubblewrap sandbox, DeleteShield never-delete guard, explicit permission diffs'],
    ['Speech', 'Pure C++ Klatt/formant robotic English streaming TTS at 22050 Hz'],
    ['License', 'MIT code + Apache-2.0 SmolLM3-3B &amp; MIT/Apache-2.0 library notices'],
    ['Platform', 'Linux x86_64'],
];

ui_render_head($title, $description, [
    'yaver' => true,
    'og_image' => $origin . '/' . $shotFile . '?v=' . (@filemtime($root . '/' . $shotFile) ?: 1),
    'og_image_alt' => 'YAVER TrueColor C++20 terminal assistant screenshot showing the mascot rail, tool call trace, DeleteShield card, DynamicLoRA weights and DynamicML plugins.',
    seo_script([
        [
            '@type' => 'SoftwareApplication',
            '@id' => $pageUrl . '#software',
            'name' => 'YAVER',
            'alternateName' => 'Yunus’s Agent for Verification, Execution and Research',
            'url' => $pageUrl,
            'description' => $description,
            'applicationCategory' => 'DeveloperApplication',
            'operatingSystem' => 'Linux x86_64',
            'programmingLanguage' => 'C++20',
            'license' => 'https://spdx.org/licenses/MIT.html',
            'isAccessibleForFree' => true,
            'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'USD'],
            'codeRepository' => $githubUrl,
            'sameAs' => [$githubUrl, $hfUrl, $modelScopeUrl],
            'image' => $origin . '/' . $shotFile,
            'screenshot' => $origin . '/' . $shotFile,
            'featureList' => [
                '2.2 MB stripped pure C++20 binary + 52 KB ephemeral WebKitGTK 4.1 popup helper',
                'Zero-OpenMP hybrid spin/futex ComputePool with 0.00% idle CPU and 50–55% lower active CPU',
                '12.96 MB library04Kn0wledge LZMA2 archive (4,920 entries) with distilled 96-d INT8 AVX2 semantic search and always-on self-healing BackgroundMLSupervisor',
                'Ephemeral rendered HTML popups (zero disk files unless saved) and SOTA non-blocking live follow-up merging',
                'YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext built on SmolLM3-3B with 6-layer Looped Core',
                '24 tools with Bubblewrap sandbox, DeleteShield never-delete guard and explicit permission diffs',
                'Pure C++ Klatt/formant robotic English streaming TTS at 22050 Hz',
            ],
            'author' => seo_person(),
            'about' => seo_things(['llm', 'cpp']),
            'mentions' => seo_things(['linux', 'sqlite', 'hugging_face']),
        ],
        seo_breadcrumbs([['Home', $origin . '/'], ['YAVER', $pageUrl]]),
    ]),
]);
?>
<body class="ui-yaver-page">
<div class="ui-page">
    <?php ui_render_navbar('more'); ?>

    <main class="ui-main yv" id="main-content" tabindex="-1">
        <a class="yv-back" data-sk="box" href="<?= FULL_BASE_PATH ?>downloads">← Downloads</a>

        <header class="yv-hero">
            <div class="yv-intro">
                <h1 class="yv-title" data-splash>YAVER</h1>
                <p class="yv-lead">Yunus’s Agent for Verification, Execution and Research — a 2.2 MB offline-first pure C++20 terminal assistant running a looped 3B model, library04Kn0wledge, ephemeral HTML popups, live follow-up merging, and 0% idle CPU.</p>
                <div class="yv-actions">
                    <a class="yv-btn yv-btn-primary" data-sk="box" href="<?= htmlspecialchars($githubUrl) ?>" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
                    <a class="yv-btn" data-sk="box" href="<?= htmlspecialchars($hfUrl) ?>" target="_blank" rel="noopener noreferrer">Hugging Face ↗</a>
                    <a class="yv-btn" data-sk="box" href="<?= htmlspecialchars($modelScopeUrl) ?>" target="_blank" rel="noopener noreferrer">ModelScope ↗</a>
                    <a class="yv-btn" data-sk="box" href="<?= htmlspecialchars($downloadsUrl) ?>">Downloads</a>
                </div>
                <pre class="yv-quickstart"><code>git clone <?= htmlspecialchars($githubUrl) ?>.git
cd yaver
./run.sh</code></pre>
            </div>

            <div class="yv-media">
                <figure class="yv-mascot-frame sk-tape">
                    <img class="yv-mascot" src="<?= htmlspecialchars($mascotUrl) ?>" width="256" height="256" alt="YAVER mascot: a one-eyed neon green alien with pink spiky hair and an orange eye." decoding="async">
                    <figcaption>YAVER mascot</figcaption>
                </figure>
                <figure class="yv-shot-frame sk-tape">
                    <img class="yv-shot" src="<?= htmlspecialchars($shotUrl) ?>" width="1200" height="740" alt="YAVER TrueColor C++20 terminal UI showing the mascot rail, tool call trace, DeleteShield block card, DynamicLoRA weights, DynamicML plugins and context meter." decoding="async">
                    <figcaption>TrueColor C++20 terminal UI</figcaption>
                </figure>
            </div>
        </header>

        <section class="yv-section" aria-labelledby="yvArchTitle">
            <h2 class="yv-h2" id="yvArchTitle">How it fits together</h2>
            <ol class="yv-ledger">
                <?php foreach ($architecture as $idx => $item): ?>
                <li class="yv-ledger-row">
                    <span class="yv-ledger-num"><?= sprintf('%02d', $idx + 1) ?></span>
                    <div class="yv-ledger-body">
                        <h3 class="yv-ledger-title"><?= htmlspecialchars($item['title']) ?></h3>
                        <p class="yv-ledger-text"><?= htmlspecialchars($item['text']) ?></p>
                    </div>
                </li>
                <?php endforeach; ?>
            </ol>
        </section>

        <section class="yv-section yv-section-split" aria-labelledby="yvSpecsTitle">
            <h2 class="yv-h2" id="yvSpecsTitle">Specs &amp; licensing</h2>
            <dl class="yv-facts">
                <?php foreach ($specs as [$term, $detail]): ?>
                <div>
                    <dt><?= htmlspecialchars($term) ?></dt>
                    <dd><?= $detail ?></dd>
                </div>
                <?php endforeach; ?>
                <div>
                    <dt>Links</dt>
                    <dd>
                        <a href="<?= htmlspecialchars($githubUrl) ?>" target="_blank" rel="noopener noreferrer">GitHub</a> ·
                        <a href="<?= htmlspecialchars($hfUrl) ?>" target="_blank" rel="noopener noreferrer">Hugging Face</a> ·
                        <a href="<?= htmlspecialchars($modelScopeUrl) ?>" target="_blank" rel="noopener noreferrer">ModelScope</a> ·
                        <a href="<?= htmlspecialchars($downloadsUrl) ?>">Downloads</a>
                    </dd>
                </div>
            </dl>
        </section>
    </main>

    <?php ui_render_footer(); ?>
</div>
<?php ui_render_tracker_codes($root); ?>
</body>
</html>
