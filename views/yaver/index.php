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
$description = 'Yunus’s Agent for Verification, Execution and Research — a 1.5 MB offline-first pure C++20 terminal assistant running a looped 3B model.';

$architecture = [
    [
        'label' => 'Runtime',
        'title' => '1.5 MB pure C++20 binary',
        'text' => 'Stripped Linux x86_64 executable driving an AVX2/FMA/F16C Q4_0/Q8_0 .yvr inference engine with zero Python runtime or cloud dependency.',
    ],
    [
        'label' => 'Model',
        'title' => 'Looped 3B core',
        'text' => 'YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext, built on SmolLM3-3B with a 6-layer Looped Core.',
    ],
    [
        'label' => 'Adapters & ML',
        'title' => 'DynamicLoRA & DynamicML',
        'text' => 'Four parallel rank-16 .ylora adapters, three built-in neural engines and six parallel C++ DynamicML plugins working alongside decoding.',
    ],
    [
        'label' => 'Memory',
        'title' => 'Continuous Jarvis context',
        'text' => 'Single-entity SQLite, FTS5 and vector memory paired with seven living Markdown documents carried across sessions.',
    ],
    [
        'label' => 'Safety & tools',
        'title' => '19 tools & DeleteShield',
        'text' => 'Bubblewrap sandboxing, explicit permission diffs before mutations and a DeleteShield never-delete guard that blocks file removal.',
    ],
    [
        'label' => 'Voice',
        'title' => 'Streaming robotic English TTS',
        'text' => 'Pure C++ Klatt/formant synthesizer streaming robotic English speech at 22050 Hz directly from the local machine.',
    ],
];

$specs = [
    ['Full name', 'Yunus’s Agent for Verification, Execution and Research'],
    ['Binary', '1.5 MB stripped pure C++20 executable'],
    ['Inference', 'AVX2/FMA/F16C Q4_0/Q8_0 <code>.yvr</code> engine'],
    ['Model', '<code>YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext</code> (1.74 GiB <code>.yvr</code>, 343 tensors, built on <code>SmolLM3-3B</code> with 6-layer Looped Core)'],
    ['Training (Colab T4)', 'Looped Core val NLL 2.2444 → 2.1942 (−0.0502); 4 rank-16 <code>.ylora</code> adapters (47.7 MiB each); Router 100% / LoopController 100% / Telemetry MSE 0.00013'],
    ['Ryzen 5 7530U', '18.69 tok/s prefill · 2.63 tok/s decode (T=1); 14.03 tok/s prefill · 1.80 tok/s decode (T=2 looped); 2.16–2.25 GiB peak RSS (F16 KV ring)'],
    ['Adaptation', '4 parallel rank-16 <code>.ylora</code> adapters, 3 built-in neural engines, 6 parallel C++ DynamicML plugins'],
    ['Memory', 'Continuous single-entity Jarvis SQLite/FTS5/vector memory + 7 living Markdown docs'],
    ['Tools & guards', '19 tools, Bubblewrap sandbox, DeleteShield never-delete guard, explicit permission diffs'],
    ['Speech', 'Pure C++ Klatt/formant robotic English streaming TTS at 22050 Hz'],
    ['License', 'MIT code + Apache-2.0 SmolLM3-3B upstream notice'],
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
                '1.5 MB stripped pure C++20 binary',
                'AVX2/FMA/F16C Q4_0/Q8_0 .yvr inference engine',
                'YAVER-Looped-3B-Q4-DynamicML-DynamicLoRA-ContinuousContext built on SmolLM3-3B with 6-layer Looped Core',
                '4 parallel rank-16 .ylora adapters, 3 built-in neural engines and 6 parallel C++ DynamicML plugins',
                'Continuous single-entity Jarvis SQLite/FTS5/vector memory and 7 living Markdown docs',
                '19 tools with Bubblewrap sandbox, DeleteShield never-delete guard and explicit permission diffs',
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
                <p class="yv-lead">Yunus’s Agent for Verification, Execution and Research — a 1.5 MB offline-first pure C++20 terminal assistant running a looped 3B model.</p>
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
