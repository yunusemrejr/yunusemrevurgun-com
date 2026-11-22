#!/usr/bin/env python3
"""Rebuild the favicon and app icons from the hand-drawn mark.

The source of truth is assets/images/brand/logo-mark.svg: a birch trunk forking into a Y on a pine
knoll, drawn by hand in the ink palette (ink #17201B, pine #2C4434 / #1B2B22, fog #A9C3DC /
#CDDCEA, bark #F1EEE4, birch gold #E3A227 / #B9781A). The drawing lives in the #art group inside
<defs>; this script copies it, so the mark is edited there and never traced here.

Outputs (assets/images/):
  favicon.svg               the plate mark, tuned for 16-32 px
  favicon-32.png, favicon.ico (16/32/48)
  apple-touch-icon.png      180 px, full-bleed drawing (iOS fills alpha black)
  pwa-icon-192|512.png      transparent corners, purpose "any"
  pwa-maskable-512.png      fog field, the plate inside the 80 % safe zone
The Open Graph cards are built separately by build-og-image.sh.
Needs google-chrome (headless) and Pillow. Dev-only. Run: python3 dev/scripts/build-brand-assets.py
"""
import pathlib
import re
import subprocess
import tempfile

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
IMG = ROOT / "assets" / "images"
SOURCE = IMG / "brand" / "logo-mark.svg"

FOG = "#a9c3dc"
FOG_SOFT = "#cddcea"


def source_parts():
    """The drawing group and plate radius, taken from the hand-drawn logo-mark.svg."""
    svg = SOURCE.read_text()
    art = re.search(r'<g id="art">(.*)</g>\s*</defs>', svg, re.S)
    radius = re.search(r'<clipPath id="plate-clip"><rect [^>]*rx="([\d.]+)"', svg)
    if not art or not radius:
        raise SystemExit(f"{SOURCE} is missing the #art group or the plate clip")
    return art.group(1).strip(), float(radius.group(1))


def mark(size=64, plate=True, rx=14, scale=1.0):
    """The hand-drawn plate. `scale` shrinks it toward the centre of a 64 unit field."""
    art, _ = source_parts()
    clip = f'<rect x="1" y="1" width="62" height="62" rx="{rx}"/>'
    body = [
        f'<defs><clipPath id="pl">{clip}</clipPath></defs>',
        f'<g clip-path="url(#pl)">{art}</g>',
    ]
    if plate:
        body.append(
            f'<rect x="1.55" y="1.55" width="60.9" height="60.9" rx="{rx - 0.6}" '
            f'fill="none" stroke="#17201B" stroke-width="2.1"/>'
        )
    if scale != 1.0:
        offset = (64 - 64 * scale) / 2
        body = [f'<g transform="translate({offset:.2f} {offset:.2f}) scale({scale})">' + "".join(body) + "</g>"]
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 64 64">'
        + "".join(body)
        + "</svg>\n"
    )


def full_bleed(size):
    """Square drawing without rounded corners: apple-touch and maskable icons."""
    art, _ = source_parts()
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 64 64">'
        + art
        + "</svg>\n"
    )


def maskable(size):
    """The plate at 64 % on a fog field, wholly inside the 80 % circular safe zone."""
    inner = mark(64, rx=14, scale=0.64)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 64 64">'
        f'<rect width="64" height="64" fill="{FOG}"/>'
        + inner
        + "</svg>\n"
    )


def render(svg: str, size: int) -> Image.Image:
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        page = tmp / "m.html"
        page.write_text(
            "<!doctype html><html><body style='margin:0;background:transparent'>"
            f"<img src='data:image/svg+xml;utf8,{svg.replace('#', '%23').strip()}' width='{size}' height='{size}' style='display:block'>"
            "</body></html>"
        )
        out = tmp / "o.png"
        subprocess.run(
            [
                "google-chrome", "--headless=new", "--disable-gpu", "--hide-scrollbars",
                "--default-background-color=00000000", f"--window-size={size},{size}",
                f"--user-data-dir={tmp / 'prof'}", f"--screenshot={out}", f"file://{page}",
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        return Image.open(out).convert("RGBA").crop((0, 0, size, size))


def main():
    svg, rx = source_parts()
    (IMG / "favicon.svg").write_text(mark(64, rx=14))

    big = render(mark(64, rx=14), 512)
    big.save(IMG / "pwa-icon-512.png", optimize=True)
    big.resize((192, 192), Image.LANCZOS).save(IMG / "pwa-icon-192.png", optimize=True)
    fav = render(mark(64, rx=14), 256)
    fav.resize((32, 32), Image.LANCZOS).save(IMG / "favicon-32.png", optimize=True)
    fav.save(IMG / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    render(full_bleed(180), 180).convert("RGB").save(IMG / "apple-touch-icon.png", optimize=True)
    render(maskable(512), 512).convert("RGB").save(IMG / "pwa-maskable-512.png", optimize=True)
    print("brand icons written to", IMG, "from", SOURCE)


if __name__ == "__main__":
    main()
