// Counts this visit and remembers which link or site brought it, so a request can be traced back to a post. No cookies.
(() => {
  let s = new URLSearchParams(location.search).get("src") || "", n = 0;
  const ok = (x) => /^[a-z0-9-]{1,16}$/.test(x);
  try {
    if (!ok(s)) s = sessionStorage.src || "";
    if (!ok(s)) {
      const h = document.referrer ? new URL(document.referrer).hostname : "";
      if (h && h !== location.hostname) s = (["instagram", "facebook", "linkedin", "google", "bing", "duckduckgo", "kijiji", "craigslist", "tiktok"].find((k) => h.split(".").includes(k)) || "other-site");
    }
    if (ok(s)) sessionStorage.src = s;
    n = sessionStorage.seen ? 0 : 1; sessionStorage.seen = 1;
  } catch {}
  if (ok(s)) document.querySelectorAll('form input[name="from"]').forEach((i) => { if (!i.value.includes(" / ")) i.value += " / " + s; });
  if (navigator.webdriver || !/^https/.test(location.protocol)) return;
  fetch("/api/hit", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p: location.pathname, s: ok(s) ? s : "direct", n }) }).catch(() => {});
})();
