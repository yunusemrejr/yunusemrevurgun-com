/**
 * Reads a paper PDF in the browser: title, abstract (or the opening
 * paragraph when there is no abstract), page count and a picture of page 1.
 *
 * pdf.js comes pinned from jsDelivr (allowed by the site CSP); its worker is
 * cross-origin, so pdf.js wraps it in a blob: worker, which worker-src allows.
 */
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';

let pdfjsPromise = null;
function loadPdfjs() {
    if (!pdfjsPromise) {
        pdfjsPromise = import(PDFJS + 'build/pdf.min.mjs').then((lib) => {
            lib.GlobalWorkerOptions.workerSrc = PDFJS + 'build/pdf.worker.min.mjs';
            return lib;
        });
        pdfjsPromise.catch(() => { pdfjsPromise = null; });
    }
    return pdfjsPromise;
}

const COVER_WIDTH = 900;
const ABSTRACT_MAX = 3000;

const clean = (s) => String(s || '').normalize('NFKC').replace(/[\u0000-\u001f­​]/g, ' ').replace(/\s+/g, ' ').trim();

/** Placeholder titles that LaTeX, Word and converters leave in the metadata. */
function usableTitle(t) {
    return t.length >= 4 && !/^(untitled|document\d*|microsoft word\b.*|.*\.(tex|pdf|docx?|md)|main|output|paper)$/i.test(t);
}

/** Join wrapped lines, mending words hyphenated across the break. */
function joinLines(lines) {
    let out = '';
    for (const line of lines) {
        const text = line.text;
        if (!out) { out = text; continue; }
        // A word split by hyphenation joins up; "English-" + "to-German" keeps its hyphen.
        if (/[A-Za-z]-$/.test(out) && /^[a-z]/.test(text)) out = /^[^\s]*-/.test(text) ? out + text : out.slice(0, -1) + text;
        else out += ' ' + text;
    }
    return clean(out);
}

/** Text items of one page grouped into visual lines, top to bottom. */
async function pageLines(page, pageNumber) {
    const content = await page.getTextContent();
    const items = content.items
        // Rotated runs (the vertical arXiv stamp in the margin, sideways table heads) are not reading text.
        .filter((it) => typeof it.str === 'string' && it.str.trim() !== '' && Math.abs(it.transform[1]) <= Math.abs(it.transform[0]) * 0.2)
        .map((it) => {
            const [a, b, c, d, x, y] = it.transform;
            const size = Math.hypot(c, d) || Math.hypot(a, b) || it.height || 0;
            return { str: it.str, x, y, w: it.width || 0, size };
        })
        .filter((it) => it.size > 0)
        .sort((p, q) => (q.y - p.y) || (p.x - q.x));

    const lines = [];
    for (const it of items) {
        const line = lines.find((l) => Math.abs(l.y - it.y) < Math.max(l.size, it.size) * 0.45);
        if (line) line.items.push(it);
        else lines.push({ y: it.y, size: it.size, items: [it] });
    }
    const segments = [];
    for (const l of lines) {
        l.items.sort((p, q) => p.x - q.x);
        // A gap wider than about an em is a column gutter or a table cell, not a word space.
        let run = [];
        for (const it of l.items) {
            const last = run[run.length - 1];
            if (last && it.x - (last.x + last.w) > Math.max(it.size, last.size) * 1.2) { segments.push(segmentOf(run, l.y, pageNumber)); run = []; }
            run.push(it);
        }
        if (run.length) segments.push(segmentOf(run, l.y, pageNumber));
    }
    const out = segments.filter((l) => l.text !== '');
    // Two-column pages read down the left column, then the right.
    const width = page.getViewport({ scale: 1 }).width;
    const right = out.filter((l) => l.x > width * 0.5);
    const twoColumn = right.length >= 8 && right.length >= out.length * 0.25;
    const byY = (p, q) => q.y - p.y;
    return twoColumn ? out.filter((l) => l.x <= width * 0.5).sort(byY).concat(right.sort(byY)) : out.sort(byY);
}

function segmentOf(items, y, pageNumber) {
    let text = '';
    let end = null;
    let chars = 0;
    let weighted = 0;
    for (const it of items) {
        if (end !== null && it.x - end > it.size * 0.12 && !/\s$/.test(text) && !/^\s/.test(it.str)) text += ' ';
        text += it.str;
        end = it.x + it.w;
        const n = it.str.trim().length;
        chars += n;
        weighted += it.size * n;
    }
    // Superscripts and footnote marks sit a little off the line: size by the bulk of the characters.
    return { page: pageNumber, y, x: items[0].x, size: chars ? weighted / chars : items[0].size, text: clean(text) };
}

/** The font size most of the characters are set in. */
function bodySize(lines) {
    const tally = new Map();
    for (const l of lines) {
        const key = Math.round(l.size * 2) / 2;
        tally.set(key, (tally.get(key) || 0) + l.text.length);
    }
    let best = 0;
    let bestCount = -1;
    for (const [size, count] of tally) if (count > bestCount) { best = size; bestCount = count; }
    return best || 10;
}

const HEADING = /^((\d+(\.\d+)*\.?|[IVX]+\.)\s+)?(introduction|contents|table of contents|keywords|key words|index terms|msc|pacs|background|motivation|overview|preliminaries|notation|setup|the problem|problem statement|outline)\b/i;
const ABSTRACT = /^a\s?b\s?s\s?t\s?r\s?a\s?c\s?t\b\s*[.:—–-]?\s*/i;

function findTitle(lines, body, pageHeight) {
    const page1 = lines.filter((l) => l.page === 1);
    const candidates = page1.filter((l) => l.y > pageHeight * 0.35 && l.size >= body * 1.15 && /[A-Za-z]{2}/.test(l.text) && !ABSTRACT.test(l.text));
    if (!candidates.length) return { title: '', endIndex: -1 };
    const max = Math.max(...candidates.map((l) => l.size));
    const start = page1.findIndex((l) => candidates.includes(l) && l.size >= max * 0.92);
    const block = [page1[start]];
    for (let i = start + 1; i < page1.length; i++) {
        const l = page1[i];
        const prev = block[block.length - 1];
        // Small caps and mixed-case lines of one title differ by a few percent.
        if (l.size < max * 0.88 || l.size < body * 1.15 || prev.y - l.y > max * 2.2 || prev.y - l.y < 0) break;
        block.push(l);
    }
    const title = joinLines(block);
    return { title: title.length > 250 ? '' : title, endIndex: lines.indexOf(block[block.length - 1]) };
}

/** Lines into paragraphs: a paragraph breaks at a wider gap, a size change or a heading. */
function paragraphs(lines, body) {
    const gaps = [];
    for (let i = 1; i < lines.length; i++) {
        const g = lines[i - 1].y - lines[i].y;
        if (lines[i].page === lines[i - 1].page && g > 0 && g < body * 3) gaps.push(g);
    }
    gaps.sort((a, b) => a - b);
    const lead = gaps.length ? gaps[Math.floor(gaps.length / 2)] : body * 1.2;
    const out = [];
    let current = [];
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const prev = lines[i - 1];
        const breakHere = !prev || prev.page !== l.page
            ? current.length > 0 && (l.page !== prev?.page && /[.!?]$/.test(prev.text))
            : (prev.y - l.y > lead * 1.45 || Math.abs(prev.size - l.size) > 0.8 || HEADING.test(l.text));
        if (breakHere && current.length) { out.push(current); current = []; }
        current.push(l);
    }
    if (current.length) out.push(current);
    return out;
}

function findAbstract(lines, body, titleEnd) {
    // 1. A labelled abstract: "Abstract" on its own line or run in ("Abstract. We show ...").
    const at = lines.findIndex((l) => l.page <= 2 && ABSTRACT.test(l.text) && l.text.length < 400);
    if (at !== -1) {
        const first = lines[at];
        const rest = first.text.replace(ABSTRACT, '');
        const collected = rest ? [{ ...first, text: rest }] : [];
        const after = lines.slice(at + 1);
        for (const para of paragraphs(after, body)) {
            if (HEADING.test(para[0].text) || para[0].size > body * 1.12) break;
            collected.push(...para);
            // One paragraph is the usual abstract; a second is kept only when the first was short.
            if (joinLines(collected).length > 600) break;
        }
        const text = joinLines(collected);
        if (text.length >= 40) return text.slice(0, ABSTRACT_MAX);
    }
    // 2. Otherwise the first real body paragraph after the title block:
    // skips authors, dates and affiliations (short lines) and contents pages (lines ending in numbers).
    const after = lines.slice(titleEnd + 1).filter((l) => Math.abs(l.size - body) <= Math.max(0.8, body * 0.08));
    for (const para of paragraphs(after, body)) {
        const text = joinLines(para);
        const numbered = para.filter((l) => /(\.{3,}|\s)\d{1,4}$/.test(l.text)).length;
        if (text.length >= 160 && para.length >= 2 && numbered / para.length < 0.4 && !HEADING.test(text)) {
            return text.replace(HEADING, '').slice(0, ABSTRACT_MAX);
        }
    }
    return '';
}

async function renderCover(page) {
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: COVER_WIDTH / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.min(Math.round(viewport.height), 3800);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const toBlob = (type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));
    let blob = await toBlob('image/webp', 0.82);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.85);
    return blob;
}

/**
 * @param {File} file
 * @returns {Promise<{title: string, abstract: string, pages: number, cover: Blob|null, warnings: string[]}>}
 */
export async function extractPaper(file) {
    const lib = await loadPdfjs();
    const data = new Uint8Array(await file.arrayBuffer());
    const task = lib.getDocument({
        data,
        cMapUrl: PDFJS + 'cmaps/',
        cMapPacked: true,
        standardFontDataUrl: PDFJS + 'standard_fonts/',
        wasmUrl: PDFJS + 'wasm/',
        isEvalSupported: false,
    });
    const doc = await task.promise;
    const warnings = [];
    try {
        const first = await doc.getPage(1);
        const pageHeight = first.getViewport({ scale: 1 }).height;
        let lines = await pageLines(first, 1);
        if (doc.numPages > 1) lines = lines.concat(await pageLines(await doc.getPage(2), 2));

        let meta = '';
        try {
            const info = await doc.getMetadata();
            meta = clean(info?.metadata?.get('dc:title') || info?.info?.Title || '');
        } catch (e) { /* metadata is optional */ }

        const body = bodySize(lines);
        let { title, endIndex } = findTitle(lines, body, pageHeight);
        if (!title && usableTitle(meta)) title = meta;
        if (!title && lines.length) {
            const firstLine = lines.find((l) => l.page === 1 && l.text.length >= 8 && l.text.length <= 200);
            if (firstLine) { title = firstLine.text; endIndex = lines.indexOf(firstLine); }
        }
        if (!lines.length) warnings.push('No text layer: the PDF may be scanned images. Type the title and summary yourself.');

        const abstract = lines.length ? findAbstract(lines, body, endIndex) : '';
        if (lines.length && !abstract) warnings.push('No abstract or opening paragraph was found. Add a short summary for search results.');

        let cover = null;
        try {
            cover = await renderCover(first);
        } catch (e) {
            warnings.push('Page 1 could not be drawn, so the paper will list without its first-page picture.');
        }
        return { title, abstract, pages: doc.numPages, cover, warnings };
    } finally {
        task.destroy();
    }
}
