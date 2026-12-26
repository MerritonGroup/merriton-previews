#!/usr/bin/env python3
"""Check that netlify/lib/render.mjs draws the same pages as build_site.py, for every demo lead, Standard and Premium. Needs node."""
import json, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_site as b, export_data  # noqa: E402

export_data.main()
JS = """import D from "./netlify/lib/site-data.mjs"; import * as R from "./netlify/lib/render.mjs";
const out={}; for (const [k,L] of Object.entries(D.LEADS)) { const o={premium:true,maxPages:99}; out[k]={"index.html":R.homePage(L)}; out[k+"+"]={"index.html":R.homePage(L,o)};
 for (const s of L.services) { const g=R.serviceSlug(s[0]); out[k+"+"][`services/${g}/index.html`]=R.servicePage(L,g,o); } }
console.log(JSON.stringify(out))"""
js = json.loads(subprocess.run(["node", "--input-type=module", "-e", JS], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
bad = n = 0
for L in b.all_leads():
    for key, prem in ((L["slug"], False), (L["slug"] + "+", True)):
        for path, want in b.build_pages(L, premium=prem).items():
            n += 1; got = js[key].get(path)
            if got != want:
                bad += 1
                i = next((i for i, (x, y) in enumerate(zip(got or "", want)) if x != y), 0)
                if bad < 5: print(key, path, "\n  js:", repr((got or "")[i - 40:i + 80]), "\n  py:", repr(want[i - 40:i + 80]))
print(f"{n} pages compared, {bad} different")
sys.exit(bool(bad))
