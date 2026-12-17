#!/usr/bin/env python3
"""Rebuild every existing preview demo from its lead data after a template change.

Only rebuilds demos that already exist (it never creates new ones), then refresh social images with:
  python3 tools/og.py .
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_site

n = 0
for L in build_site.all_leads():
    out = build_site.ROOT / L["slug"]
    if not (out / "index.html").exists():
        continue
    build_site.write_site(L, out)
    n += 1
print("rebuilt", n, "demos")
