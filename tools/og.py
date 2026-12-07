import asyncio, sys, pathlib
from playwright.async_api import async_playwright
async def main(root, check):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for d in sorted(pathlib.Path(root).iterdir()):
            f = d/"index.html"
            if not f.exists(): continue
            pg = await b.new_page(viewport={"width":1200,"height":630})
            await pg.goto(f"file://{f.resolve()}"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelector('.demo')?.remove(); document.querySelector('iframe')?.remove()")
            await pg.screenshot(path=str(d/"og.png"))
            if d.name in check:
                await pg.set_viewport_size({"width":1366,"height":900}); await pg.reload(); await pg.wait_for_timeout(300)
                await pg.screenshot(path=f"/tmp/{d.name}-desk.png", full_page=True)
                m = await b.new_page(viewport={"width":390,"height":844}, device_scale_factor=1)
                await m.goto(f"file://{f.resolve()}"); await m.wait_for_timeout(300)
                await m.screenshot(path=f"/tmp/{d.name}-mob.png")
        await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2:]))
