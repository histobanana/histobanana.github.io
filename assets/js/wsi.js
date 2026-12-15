/* One whole slide, every layer: tiled H&E, one prediction layer per prompt, the pathologists' references. Per-slide data load on
   first use (assets/tasks/wsi/<id>/meta.js); images load when they are first drawn. */
(function () {
  "use strict";
  var root = document.querySelector("[data-wsi]");
  if (!root || !window.HBWSI_INDEX) return;
  var $ = function (s) { return root.querySelector(s); };
  var tabs = $("[data-wsi-tabs]"), stage = $("[data-wsi-stage]"), canvas = $("[data-wsi-canvas]"), ctx = canvas.getContext("2d");
  var sel = $("[data-wsi-sel]"), typed = $("[data-wsi-typed]"), score = $("[data-wsi-score]"), gtsBox = $("[data-wsi-gts]");
  var nucBox = $("[data-wsi-nuclei]"), opIn = $("[data-wsi-op]"), legend = $("[data-wsi-legend]"), note = $("[data-wsi-note]");
  var headL = $("[data-wsi-headL]"), headR = $("[data-wsi-headR]"), notice = $("[data-wsi-notice]"), allBtn = $("[data-wsi-all]");
  var bar = $("[data-wsi-scale] span"), barText = $("[data-wsi-scale] em");
  var base = "assets/tasks/wsi/", M = null, cur = null, view = { x: 0, y: 0, z: 1 }, minZ = 0.05, W = 0, H = 0, dpr = 1, pending = false;
  var imgs = {}, states = {}, st = null, mode = "layers", typer = null;
  window.HBWSI = window.HBWSI || {};

  function image(url) {
    var t = imgs[url];
    if (!t) { t = imgs[url] = { img: new Image(), ok: false }; t.img.onload = function () { t.ok = true; draw(); }; t.img.src = url; }
    return t;
  }
  function load(id, cb) {
    if (window.HBWSI[id]) return cb(window.HBWSI[id]);
    var s = document.createElement("script"); s.src = base + id + "/meta.js"; s.onload = function () { cb(window.HBWSI[id]); }; document.head.appendChild(s);
  }
  function layer(k) { return M.layers.filter(function (l) { return l.key === k; })[0]; }
  function gtOf(k) { return M.gts.filter(function (g) { return g.key === k; })[0]; }
  function resize() {
    var r = stage.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (M) { minZ = fitZ() * 0.9; clamp(); draw(); }
  }
  function paneW() { return mode === "cmp" ? W / 2 : W; }
  function fitZ() { return Math.min(paneW() / M.w, H / M.h) * 0.96; }
  function fit() { view.z = fitZ(); view.x = M.w / 2; view.y = M.h / 2; }
  function clamp() { view.z = Math.max(minZ, Math.min(4, view.z)); view.x = Math.max(0, Math.min(M.w, view.x)); view.y = Math.max(0, Math.min(M.h, view.y)); }
  function draw() { if (!pending) { pending = true; requestAnimationFrame(paint); } }
  function overlay(url, x, y, w, h, alpha, px0, pw) {
    var t = image(base + cur + "/" + url); if (!t.ok) return;
    var x0 = view.x - pw / 2 / view.z, y0 = view.y - H / 2 / view.z;
    ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(t.img, px0 + (x - x0) * view.z, (y - y0) * view.z, w * view.z, h * view.z);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  }
  function pane(px0, pw, which) {
    ctx.save(); ctx.beginPath(); ctx.rect(px0, 0, pw, H); ctx.clip();
    ctx.fillStyle = "#f3f1ec"; ctx.fillRect(px0, 0, pw, H);
    var L = M.levels, T = M.tile, want = L - 1 + Math.ceil(Math.log2(view.z * dpr) - 0.15);
    want = Math.max(0, Math.min(L - 1, want));
    var x0 = view.x - pw / 2 / view.z, y0 = view.y - H / 2 / view.z, x1 = view.x + pw / 2 / view.z, y1 = view.y + H / 2 / view.z;
    for (var l = 0; l <= want; l++) {
      var s = Math.pow(2, L - 1 - l), lw = Math.ceil(M.w / s), lh = Math.ceil(M.h / s);
      var a = Math.max(0, Math.floor(x0 / s / T)), b = Math.max(0, Math.floor(y0 / s / T)), c = Math.min(Math.ceil(lw / T) - 1, Math.floor(x1 / s / T)), d = Math.min(Math.ceil(lh / T) - 1, Math.floor(y1 / s / T));
      for (var ty = b; ty <= d; ty++) for (var tx = a; tx <= c; tx++) {
        var t = image(base + cur + "/he/" + l + "/" + tx + "_" + ty + ".webp"); if (!t.ok) continue;
        ctx.drawImage(t.img, px0 + (tx * T * s - x0) * view.z, (ty * T * s - y0) * view.z, t.img.naturalWidth * s * view.z + 0.6, t.img.naturalHeight * s * view.z + 0.6);
      }
    }
    var a2 = layer(st.active) || M.layers[0], tls = false;
    if (which === "pred") {
      if (mode === "cmp") { overlay(a2.file, 0, 0, M.w, M.h, 0.75, px0, pw); tls = a2.key === "tcga_tls"; }
      else {
        M.layers.forEach(function (l) { if (st.on[l.key]) { overlay(l.file, 0, 0, M.w, M.h, st.op[l.key], px0, pw); if (l.key === "tcga_tls") tls = true; } });
        var anyG = false;
        M.gts.forEach(function (g) { if (st.gt[g.key]) { if (!anyG && M.na) overlay(M.na, 0, 0, M.w, M.h, 1, px0, pw); anyG = true; drawGt(g, px0, pw, 0.6); } });
        if (st.nuclei) overlay(M.nuclei.file, 0, 0, M.w, M.h, 1, px0, pw);
      }
      if (tls) {
        var tl = layer("tcga_tls");
        (tl.tls || []).forEach(function (c) {
          ctx.beginPath(); ctx.arc(px0 + (c[0] - x0) * view.z, (c[1] - y0) * view.z, Math.max(c[2] * view.z, 14), 0, 2 * Math.PI);
          ctx.fillStyle = "rgba(245,180,0,.25)"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#ff2d95"; ctx.stroke();
        });
      }
    } else {
      var g = gtOf(a2.key);
      if (g) { if (M.na && g.crop) overlay(M.na, 0, 0, M.w, M.h, 1, px0, pw); drawGt(g, px0, pw, 0.75); }
    }
    ctx.restore();
  }
  function drawGt(g, px0, pw, alpha) {
    if (g.crop) overlay(g.file, g.crop[0], g.crop[1], g.crop[2], g.crop[3], alpha, px0, pw);
    else overlay(g.file, 0, 0, M.w, M.h, alpha, px0, pw);
  }
  function paint() {
    pending = false; if (!M) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (mode === "cmp") { pane(0, W / 2, "pred"); pane(W / 2, W / 2, "gt"); ctx.fillStyle = "#fff"; ctx.fillRect(W / 2 - 1.5, 0, 3, H); }
    else pane(0, W, "pred");
    var umPerPx = M.mpp / view.z, target = 110 * umPerPx, nice = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000], um = nice[0];
    for (var i = 0; i < nice.length; i++) if (nice[i] <= target) um = nice[i];
    bar.style.width = um / umPerPx + "px"; barText.textContent = um >= 1000 ? um / 1000 + " mm" : um + " µm";
  }
  function zoomAt(f, cx, cy) {
    var pw = paneW(); if (mode === "cmp" && cx > pw) cx -= pw;
    var wx = view.x + (cx - pw / 2) / view.z, wy = view.y + (cy - H / 2) / view.z;
    view.z = Math.max(minZ, Math.min(4, view.z * f)); view.x = wx - (cx - pw / 2) / view.z; view.y = wy - (cy - H / 2) / view.z; clamp(); draw();
  }
  function legendHtml(cls) { return cls.map(function (c) { return '<span class="legend-chip"><i style="background:rgb(' + c[1].join(",") + ')"></i>' + c[0] + "</span>"; }).join(""); }
  function labels() {
    var a = layer(st.active), g = gtOf(st.active), tl = st.on.tcga_tls && !(layer("tcga_tls").tls || []).length;
    headL.textContent = mode === "cmp" ? "Prediction" : (M.layers.filter(function (l) { return st.on[l.key]; }).length > 1 ? "Prediction · all prompts" : "Prediction");
    headR.hidden = mode !== "cmp"; headR.textContent = g ? "Reference: " + g.label : "Reference: none for this prompt";
    notice.hidden = !(tl && (mode !== "cmp" || st.active === "tcga_tls"));
    notice.textContent = "no TLS predicted on this slide";
    var cls = (a.classes || []).slice(), have = {};
    cls.forEach(function (c) { have[c[0]] = 1; });
    var gs = mode === "cmp" ? (g ? [g] : []) : M.gts.filter(function (x) { return st.gt[x.key]; });
    gs.forEach(function (x) { x.classes.forEach(function (c) { if (!have[c[0]]) { have[c[0]] = 1; cls.push(c); } }); });
    if (st.nuclei && mode !== "cmp") cls = cls.concat(M.nuclei.classes);
    legend.innerHTML = legendHtml(cls);
    score.textContent = [a.score, g && g.score && g.key !== a.key ? g.label + " " + g.score : ""].filter(Boolean).join(" · ");
  }
  function typeOut(s) {
    if (typer) clearInterval(typer); var n = 0; typed.textContent = "";
    typer = setInterval(function () { n += 2; typed.textContent = s.slice(0, n); if (n >= s.length) { clearInterval(typer); typer = null; } }, 16);
  }
  function reveal(i) {
    var l = M.layers[i]; if (!l) return;
    M.layers.forEach(function (x) { st.on[x.key] = x.key === l.key; st.op[x.key] = 0.6; });
    st.active = l.key; st.all = false; sel.value = String(i); allBtn.classList.remove("is-active");
    typeOut(l.instruction || l.label); labels(); draw();
  }
  function controls() {
    sel.innerHTML = M.layers.map(function (l, i) { return '<option value="' + i + '">' + (i + 1) + ". " + l.label + "</option>"; }).join("");
    gtsBox.innerHTML = M.gts.map(function (g, i) { return '<label class="check"><input type="checkbox" data-gt="' + g.key + '"' + (st.gt[g.key] ? " checked" : "") + "> " + g.label + (g.score ? ' <span class="muted">' + g.score + "</span>" : "") + "</label>"; }).join("");
    gtsBox.querySelectorAll("input").forEach(function (el) { el.addEventListener("change", function () { st.gt[el.dataset.gt] = el.checked; labels(); draw(); }); });
    nucBox.checked = st.nuclei; note.textContent = M.note;
    var i = Math.max(0, M.layers.map(function (l) { return l.key; }).indexOf(st.active)); sel.value = String(i);
    typed.textContent = (M.layers[i] || {}).instruction || ""; labels();
  }
  function open(id) {
    Array.prototype.forEach.call(tabs.children, function (b) { var on = b.dataset.id === id; b.classList.toggle("is-active", on); b.setAttribute("aria-selected", String(on)); });
    load(id, function (meta) {
      cur = id; M = meta;
      if (!states[id]) { var s = { on: {}, op: {}, gt: {}, nuclei: false, active: M.first, all: false }; M.layers.forEach(function (l) { s.on[l.key] = l.key === M.first; s.op[l.key] = 0.6; }); states[id] = s; }
      st = states[id]; resize(); fit(); minZ = view.z * 0.9; controls(); draw();
    });
  }
  window.HBWSI_INDEX.forEach(function (s, k) {
    var b = document.createElement("button"); b.type = "button"; b.className = "task-tab"; b.dataset.id = s.id; b.setAttribute("role", "tab"); b.textContent = s.tab;
    b.addEventListener("click", function () { open(s.id); }); tabs.appendChild(b);
  });
  sel.addEventListener("change", function () { reveal(+sel.value); });
  $("[data-wsi-prev]").addEventListener("click", function () { reveal((+sel.value - 1 + M.layers.length) % M.layers.length); });
  $("[data-wsi-next]").addEventListener("click", function () { reveal((+sel.value + 1) % M.layers.length); });
  allBtn.addEventListener("click", function () {
    st.all = !st.all; allBtn.classList.toggle("is-active", st.all);
    M.layers.forEach(function (x) { st.on[x.key] = st.all || x.key === st.active; st.op[x.key] = st.all ? 0.45 : 0.6; });
    typed.textContent = st.all ? "All " + M.layers.length + " prompts at once" : (layer(st.active) || {}).instruction || ""; labels(); draw();
  });
  nucBox.addEventListener("change", function () { st.nuclei = nucBox.checked; labels(); draw(); });
  opIn.addEventListener("input", function () { M.layers.forEach(function (x) { st.op[x.key] = opIn.value / 100; }); draw(); });
  root.querySelectorAll("[data-wsi-view]").forEach(function (b) {
    b.addEventListener("click", function () {
      mode = b.dataset.wsiView; root.querySelectorAll("[data-wsi-view]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
      if (M) { var c = [view.x, view.y]; minZ = fitZ() * 0.9; view.x = c[0]; view.y = c[1]; clamp(); labels(); draw(); }
    });
  });
  // pointers: drag to pan; wheel after a click; buttons
  var pts = {}, pinch = 0;
  stage.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) return; stage.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; stage.classList.add("is-dragging", "is-active"); });
  stage.addEventListener("pointermove", function (e) {
    if (!pts[e.pointerId] || !M) return; var ids = Object.keys(pts), p = pts[e.pointerId];
    if (ids.length === 1) { view.x -= (e.clientX - p[0]) / view.z; view.y -= (e.clientY - p[1]) / view.z; }
    pts[e.pointerId] = [e.clientX, e.clientY];
    if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], dist = Math.hypot(a[0] - b[0], a[1] - b[1]), r = stage.getBoundingClientRect(); if (pinch) zoomAt(dist / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = dist; }
    clamp(); draw();
  });
  function up(e) { delete pts[e.pointerId]; pinch = 0; if (!Object.keys(pts).length) stage.classList.remove("is-dragging"); }
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  stage.addEventListener("wheel", function (e) { if (!stage.classList.contains("is-active") && !e.ctrlKey) return; e.preventDefault(); var r = stage.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  document.addEventListener("pointerdown", function (e) { if (!stage.contains(e.target)) stage.classList.remove("is-active"); });
  stage.addEventListener("dblclick", function (e) { var r = stage.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top); });
  root.querySelectorAll("[data-wsi-zoom]").forEach(function (b) { b.addEventListener("click", function () { if (!M) return; var z = b.dataset.wsiZoom; if (z === "reset") { fit(); draw(); } else zoomAt(z === "in" ? 1.6 : 1 / 1.6, W / 2, H / 2); }); });
  window.addEventListener("resize", resize);
  window.HBWSIViewer = { state: function () { return { id: cur, z: view.z, mode: mode, active: st && st.active, loaded: Object.keys(imgs).filter(function (k) { return imgs[k].ok; }).length }; } };
  var started = false;
  function start() { if (!started) { started = true; open(window.HBWSI_INDEX[0].id); } }
  if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { start(); io.disconnect(); } }); }, { rootMargin: "400px" }); io.observe(root); }
  else start();
})();
