#!/usr/bin/env python3
"""Draw the Merriton logo files in brand/ (SVG). Needs fonttools and brotli. PNGs and the link picture: node tools/brand_png.js

The mark is an M made of two sheets that meet in the middle: the website and what happens behind it.
"""
import pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = pathlib.Path(__file__).resolve().parent.parent
BLUE, INK, YELLOW, WHITE = "#2238e6", "#0c1240", "#ffdd33", "#ffffff"
font = instantiateVariableFont(TTFont(ROOT / "assets/fonts/funnel-display.woff2"), {"wght": 750})
glyphs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm

def word(text, x, y, size, track=0):
    s, out = size / upm, []
    for ch in text:
        g = cmap[ord(ch)]; pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        glyphs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, y))); out.append(pen.getCommands()); x += glyphs[g].width * s + track
    return "".join(out), x

LEFT, RIGHT = "M16 17L48.5 44V70L37 60.5V84H16Z", "M84 17L51.5 44V70L63 60.5V84H84Z"
def mark(a, b): return f'<path d="{LEFT}" fill="{a}"/><path d="{RIGHT}" fill="{b}"/>'
def svg(w, h, body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}">{body}</svg>\n'
tile = f'<rect width="100" height="100" rx="20" fill="{BLUE}"/>' + mark(WHITE, YELLOW)

def logo(a, b, ink):
    d, end = word("Merriton", 82, 73, 74, -1)
    return svg(round(end + 2), 100, f'<g transform="translate(-16 -1)">{mark(a, b)}</g><path d="{d}" fill="{ink}"/>')

B = ROOT / "brand"
(B / "merriton-mark.svg").write_text(svg(100, 100, tile))
(B / "merriton-mark-transparent.svg").write_text(svg(100, 100, mark(BLUE, INK)))
(B / "merriton-mark-white.svg").write_text(svg(100, 100, mark(WHITE, YELLOW)))
(B / "merriton-logo.svg").write_text(logo(BLUE, INK, INK))
(B / "merriton-logo-white.svg").write_text(logo(WHITE, YELLOW, WHITE))
print((B / "merriton-logo.svg").read_text()[:90])
