// Runs the client CRM against the server: sign-in, saving, and checking for new website requests.
import { start } from "./app.mjs";
const biz = JSON.parse(document.getElementById("biz").textContent), root = document.getElementById("app"), base = `/api/client-crm/${biz.slug}/`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
async function call(path, body) {
  let r;
  try { r = await fetch(base + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}); } catch { throw new Error("No connection. Check your signal and try again."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && path !== "login") signIn(); throw new Error(r.status === 429 ? "Too many tries. Wait a minute." : d.error || "Something went wrong. Please try again."); }
  return d;
}
let app;
function signIn(email = "", sent = false) {
  app = null; document.body.style.overflow = "";
  const name = biz.logo ? `<img src="${esc(biz.logo)}" alt="${esc(biz.name)}">` : `<span class="mark">${esc(biz.letter)}</span>${esc(biz.name)}`;
  root.onclick = root.oninput = root.onkeydown = null;
  root.innerHTML = `<div class="in"><form><div class="brand">${name}</div>${sent ? `<div><h1>Check your email</h1><p>If ${esc(email)} has a login, a 6-digit code is on its way. It works for 10 minutes.</p></div><input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required aria-label="6-digit code"><p class="err"></p><button class="btn p">Sign in</button><button class="btn q" type="button">Use a different email</button>`
    : `<div><h1>Sign in</h1><p>We'll email you a code. No password needed.</p></div><input name="email" type="email" autocomplete="email" required placeholder="you@example.com" aria-label="Email" value="${esc(email)}"><p class="err"></p><button class="btn p">Email me a code</button>`}</form></div>`;
  const f = root.querySelector("form"), box = f.querySelector(".err"), b = f.querySelector(".p");
  f.querySelector("input").focus(); f.querySelector(".q")?.addEventListener("click", () => signIn(email));
  root.onsubmit = async (ev) => { ev.preventDefault(); b.disabled = true; box.textContent = "";
    try { if (sent) { await call("login", { email, code: f.code.value }); await boot(); } else { const m = f.email.value.trim().toLowerCase(); await call("code", { email: m }); signIn(m, true); } }
    catch (e) { box.textContent = e.message; b.disabled = false; } };
}
const api = { op: (o) => call("op", o), logout: async () => { await call("logout", {}); signIn(); },
  download: (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };
async function boot() { const d = await call("data"); app = start(root, biz, api); app.set(d.doc, d.me); }
async function check() { if (!app || document.hidden) return; try { const d = await call(`data?rev=${app.rev()}`); if (!d.same) app?.set(d.doc, d.me); } catch { /* try again next time */ } }
setInterval(check, 12e4); document.addEventListener("visibilitychange", check);
boot().catch(() => { if (!root.innerHTML) signIn(); });
