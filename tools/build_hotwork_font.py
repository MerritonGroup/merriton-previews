#!/usr/bin/env python3
"""Make assets/fonts/hotwork.woff2, the font for Austin's Hot Work tab: a stencil face (like the markings on pipe)
plus our own welding-helmet icon at U+E000. Source: Big Shoulders Stencil ExtraBold, SIL Open Font License (see assets/fonts/OFL-hotwork.txt).
Run: pip install fonttools brotli; python3 tools/build_hotwork_font.py <BigShouldersStencil-ExtraBold.ttf>
"""
import sys, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/fonts/hotwork.woff2"
f = TTFont(sys.argv[1])
p = TTGlyphPen(None)
p.moveTo((850, 1740))  # helmet shell, clockwise
p.qCurveTo((1560, 1740), (1600, 1040)); p.lineTo((1640, 1000)); p.lineTo((1640, 700)); p.lineTo((1540, 640))
p.qCurveTo((1500, 150), (1120, -80)); p.lineTo((580, -80)); p.qCurveTo((200, 150), (160, 640))
p.lineTo((60, 700)); p.lineTo((60, 1000)); p.lineTo((100, 1040)); p.qCurveTo((140, 1740), (850, 1740)); p.closePath()
p.moveTo((340, 720)); p.lineTo((1360, 720)); p.lineTo((1360, 1220)); p.lineTo((340, 1220)); p.closePath()  # lens, cut out
for y in (420, 220):  # breathing slots, cut out
    p.moveTo((600, y - 55)); p.lineTo((1100, y - 55)); p.lineTo((1100, y + 55)); p.lineTo((600, y + 55)); p.closePath()
g = p.glyph()
f.setGlyphOrder(f.getGlyphOrder() + ["helmet"])
f["glyf"]["helmet"] = g
g.recalcBounds(f["glyf"])
# drawn clockwise outside; TrueType fills by winding, so the cut-outs must run the other way
f["hmtx"]["helmet"] = (1700, g.xMin)
for t in f["cmap"].tables:
    if t.isUnicode(): t.cmap[0xE000] = "helmet"
f["maxp"].numGlyphs += 1
o = subset.Options(flavor="woff2", layout_features=["kern"], name_IDs=[0, 1, 2, 3, 4, 6, 13, 14], notdef_outline=True)
s = subset.Subsetter(o)
s.populate(unicodes=[*range(0x20, 0x7F), 0x2019, 0xE000])
s.subset(f)
for n in f["name"].names:
    if n.nameID in (1, 3, 4, 6): n.string = "MerritonHotWork"
f.flavor = "woff2"
f.save(OUT)
print(OUT, OUT.stat().st_size, "bytes")
