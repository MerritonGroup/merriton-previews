// Big play button on each video, and only one video plays at a time. Without this script the normal controls still work.
document.querySelectorAll(".vid").forEach((box) => {
  const v = box.querySelector("video"), b = document.createElement("button");
  b.type = "button"; b.className = "play"; b.setAttribute("aria-label", "Play video: " + v.getAttribute("aria-label"));
  b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
  v.controls = false; box.append(b);
  b.onclick = () => { v.controls = true; v.play(); v.focus(); };
  v.onplay = () => { b.hidden = true; v.controls = true; document.querySelectorAll(".vid video").forEach((o) => o !== v && o.pause()); };
  v.onended = () => { v.controls = false; v.load(); b.hidden = false; };
});
