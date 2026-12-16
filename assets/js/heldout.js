/* Held-out task families and several bindings: example tiles, dot plots and tables, drawn from window.HB_HELDOUT
   (assets/data/heldout.js, generated from the saved results of the preprint figures). Plain JS, no dependencies. */
(function () {
  "use strict";
  var D = window.HB_HELDOUT;
  if (!D) return;
  var NS = "http://www.w3.org/2000/svg";
  var $ = function (sel, el) { return (el || document).querySelector(sel); };

  function h(tag, attrs, parent, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs || {}) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function f(v, d) { return v.toFixed(d).replace(/^0\./, ".").replace(/^-0\./, "-."); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- example tiles ---------- */
  function tile(parent, src, alt, cap, out) {
    var fig = h("figure", { class: "hx-tile" + (out ? " is-out" : "") }, parent);
    h("img", { src: src, alt: alt, loading: "lazy", width: 288, height: 288, decoding: "async" }, fig);
    h("figcaption", null, fig, cap);
    return fig;
  }
  function flanExamples(root) {
    D.flan.examples.forEach(function (e) {
      var row = h("div", { class: "hx-row" }, root);
      var head = h("div", { class: "hx-row-head" }, row);
      var left = h("span", { class: "hx-ins" }, head);
      h("b", null, left, e.marker);
      var phrase = e.instruction ? e.instruction.phrase : "red: " + e.cls;
      var code = h("code", { class: "hx-code", title: e.instruction ? e.instruction.head + " · " + e.instruction.phrase + " · " + e.instruction.tail : null }, left);
      h("i", { style: "background:rgb(255,0,0)" }, code);
      code.appendChild(document.createTextNode(phrase));
      h("span", { class: "hx-score" }, head, "crop mIoU " + f(e.miou, 2));
      var t = h("div", { class: "hx-tiles hx-tiles-3" }, row);
      tile(t, e.he, e.marker + " test crop, H&E", "H&E");
      tile(t, e.answer, "Zero-shot answer for " + e.marker + ", painted in red", "zero-shot answer", true);
      tile(t, e.truth, e.marker + " immunofluorescence truth, positive in red", "IF truth");
    });
  }
  function multiExamples(root) {
    D.multi.examples.forEach(function (e, r) {
      var row = h("div", { class: "hx-row" }, root);
      var head = h("div", { class: "hx-row-head" }, row);
      var ins = h("span", { class: "hx-ins" }, head);
      e.binds.forEach(function (b) {
        var code = h("code", { class: "hx-code" }, ins);
        h("i", { style: "background:rgb(" + b.rgb.join(",") + ")" }, code);
        code.appendChild(document.createTextNode(b.text));
        if (b.new) h("span", { class: "hx-new" }, code, "new pair");
      });
      var t = h("div", { class: "hx-tiles hx-tiles-4" }, row);
      var desc = e.binds.map(function (b) { return b.text; }).join(", ");
      tile(t, e.he, "Held-out item " + (r + 1) + ", H&E", "H&E");
      tile(t, e.onepass, "One pass answer for: " + desc, "one pass");
      tile(t, e.clauses, "Clause by clause answer for: " + desc, "clause by clause", true);
      tile(t, e.target, "Target for: " + desc, "target");
    });
  }

  /* ---------- dot plot ---------- */
  var R = 4.6;
  function swarm(dots, x) {
    /* Place dots at their x; offset vertically by the smallest slot that does not overlap a placed dot. */
    var placed = [], step = 2 * R + 1.4, maxOff = 0;
    dots.slice().sort(function (a, b) { return a.v - b.v; }).forEach(function (d) {
      var px = x(d.v);
      for (var k = 0; k < 40; k++) {
        var off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
        var ok = placed.every(function (p) { var dx = p.x - px, dy = p.y - off; return dx * dx + dy * dy >= step * step - .01; });
        if (ok) { d.x = px; d.y = off; placed.push({ x: px, y: off }); maxOff = Math.max(maxOff, Math.abs(off)); break; }
      }
    });
    return maxOff;
  }
  function wrapLines(lines, n) {
    /* Split a long sub-label into two lines at the last space or slash that fits. */
    var sub = lines[1];
    if (!sub || sub.length <= n) return lines;
    var cut = Math.max(sub.lastIndexOf(" ", n), sub.lastIndexOf("/", n - 1) + 1);
    if (cut <= 0) return lines;
    return [lines[0], sub.slice(0, cut).trim(), sub.slice(cut).trim()];
  }
  function diamond(cx, cy, r) { return "M" + cx + " " + (cy - r) + "L" + (cx + r) + " " + cy + "L" + cx + " " + (cy + r) + "L" + (cx - r) + " " + cy + "Z"; }

  function dotplot(box, spec) {
    var W = Math.max(260, box.clientWidth), narrow = W < 420;
    var labelW = Math.min(spec.labelW, Math.round(W * (narrow ? (spec.narrowFrac || .3) : .32)));
    var x0 = labelW + 10, x1 = W - 12, lo = spec.domain[0], hi = spec.domain[1];
    var x = function (v) { return x0 + (v - lo) / (hi - lo) * (x1 - x0); };
    var top = spec.refLine ? 20 : 4, y = top, rows = [];
    spec.groups.forEach(function (g, gi) {
      var gy = y;
      if (g.label) y += 22;
      g.rows.forEach(function (r) {
        r.lines = wrapLines(r.lines, Math.floor((labelW - 10) / 6.4));
        var dots = r.marks.filter(function (m) { return m.dot; });
        var off = swarm(dots, x);
        var hgt = Math.max(spec.minRow || 40, 2 * off + 2 * R + 16, r.lines.length > 2 ? 54 : 0);
        rows.push({ g: g, r: r, y: y + hgt / 2, h: hgt });
        y += hgt;
      });
      g._y0 = gy; g._y1 = y;
      if (gi < spec.groups.length - 1) y += 8;
    });
    var plotBottom = y, H = y + 40;
    box.innerHTML = "";
    var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": spec.aria }, box);
    spec.groups.forEach(function (g) {
      if (g.band) s("rect", { class: "group-band", x: 0, y: g._y0, width: W, height: g._y1 - g._y0, rx: 12 }, svg);
      if (g.label) s("text", { class: "group-label", x: 10, y: g._y0 + 15 }, svg, g.label);
    });
    var grid = s("g", { class: "grid" }, svg), axis = s("g", { class: "axis" }, svg);
    spec.ticks.forEach(function (t) {
      s("line", { x1: x(t), x2: x(t), y1: top - 4, y2: plotBottom }, grid);
      s("text", { x: x(t), y: plotBottom + 15, "text-anchor": "middle" }, axis, spec.tickFmt ? spec.tickFmt(t) : f(t, 1));
    });
    s("text", { class: "axis-title", x: (x0 + x1) / 2, y: plotBottom + 33, "text-anchor": "middle" }, svg, spec.axisTitle);
    rows.forEach(function (o, i) {
      var g = s("g", { class: o.g.muted ? "is-muted" : null }, svg), r = o.r, cy = o.y, half = Math.min(o.h / 2 - 5, 16);
      if (i && rows[i - 1].g === o.g) s("line", { class: "row-sep", x1: 8, x2: W - 8, y1: cy - o.h / 2, y2: cy - o.h / 2 }, g);
      var ly = cy - (r.lines.length > 2 ? 9 : r.lines[1] ? 2 : -4);
      s("text", { class: "row-label", x: 10, y: ly }, g, r.lines[0]);
      r.lines.slice(1).forEach(function (t, j) { s("text", { class: "row-sub", x: 10, y: ly + 15 + 13 * j }, g, t); });
      function tick(m) {
        var gg = s("g", { "data-tip": m.tip }, g);
        s("line", { class: m.cls, x1: x(m.v), x2: x(m.v), y1: cy - half, y2: cy + half }, gg);
        s("line", { class: "m-hit", x1: x(m.v), x2: x(m.v), y1: cy - half, y2: cy + half }, gg);
      }
      r.marks.forEach(function (m) { if (!m.dot && m.cls !== "m-chance") tick(m); });
      r.marks.forEach(function (m) {
        if (!m.dot) return;
        var cx = m.x, yy = cy + m.y;
        if (m.shape === "diamond") s("path", { class: m.cls, d: diamond(cx, yy, R + 1.4), "data-tip": m.tip }, g);
        else s("circle", { class: m.cls, cx: cx, cy: yy, r: R, "data-tip": m.tip }, g);
      });
      r.marks.forEach(function (m) { if (m.cls === "m-chance") tick(m); });   /* chance on top, visible where seeds sit at chance */
    });
    if (spec.refLine) {
      var gr = s("g", { "data-tip": spec.refLine.tip }, svg), rx = x(spec.refLine.v);
      s("line", { class: "m-chance-all", x1: rx, x2: rx, y1: top - 6, y2: plotBottom }, gr);
      s("line", { class: "m-hit", x1: rx, x2: rx, y1: top - 6, y2: plotBottom }, gr);
      s("text", { class: "chance-label", x: rx + 5, y: top - 7 }, svg, spec.refLine.label);
    }
    tips(box, svg);
  }

  function tips(box, svg) {
    var tip = h("div", { class: "hx-tip", role: "status" }, box), hot = null;
    tip.hidden = true;
    function show(target, ev) {
      var t = target.closest("[data-tip]");
      if (!t) { hide(); return; }
      if (hot) hot.classList.remove("is-hot");
      hot = t.tagName === "g" ? t.firstChild : t;
      hot.classList.add("is-hot");
      tip.innerHTML = t.getAttribute("data-tip");
      tip.hidden = false;
      var b = box.getBoundingClientRect(), m = hot.getBoundingClientRect();
      var cx = m.left + m.width / 2 - b.left, cy = m.top - b.top;
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      var left = Math.max(0, Math.min(b.width - tw, cx - tw / 2));
      var topv = cy - th - 10;
      if (topv < 0) topv = m.bottom - b.top + 10;
      tip.style.left = left + "px"; tip.style.top = topv + "px";
    }
    function hide() { tip.hidden = true; if (hot) hot.classList.remove("is-hot"); hot = null; }
    svg.addEventListener("pointerover", function (e) { if (e.pointerType !== "touch") show(e.target, e); });
    svg.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") hide(); });
    svg.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") { e.target.closest("[data-tip]") ? show(e.target, e) : hide(); } });
    box._hxHide = hide;
    if (!box._hxDoc) { box._hxDoc = true; document.addEventListener("pointerdown", function (e) { if (!box.contains(e.target) && box._hxHide) box._hxHide(); }); }
  }

  /* ---------- specs from the data ---------- */
  function flanSpec() {
    var M = D.flan.markers, groups = [{ rows: [] }, { label: "Supervised model at chance: not judged", band: true, muted: true, rows: [] }];
    M.forEach(function (m) {
      var name = "<b>" + esc(m.marker) + "</b> · “" + esc(m.cls) + "”<br>";
      var marks = [
        { cls: "m-chance", v: m.chance, tip: name + "chance (best constant map) " + f(m.chance, 3) },
        { cls: "m-sup", v: m.sup, tip: name + "supervised reference (6k updates) " + f(m.sup, 3) },
        { dot: true, shape: "diamond", cls: "m-hb", v: m.hb, tip: name + "HistoBanana, trained on the markers " + f(m.hb, 3) }
      ];
      m.seeds.forEach(function (sd) {
        var verdict = !m.gated ? "not judged" : sd.ok ? "passes" : "fails";
        marks.push({ dot: true, cls: "m-seed" + (m.gated && !sd.ok ? " is-fail" : ""), v: sd.v,
                     tip: name + "zero-shot run " + (sd.seed - 4) + ": " + f(sd.v, 3) + " · " + verdict });
      });
      var sub = /^none/.test(m.cls) ? "marker code only" : "“" + m.cls + "”";
      groups[m.gated ? 0 : 1].rows.push({ lines: [m.marker, sub], marks: marks });
    });
    return { groups: groups, domain: [.3, .8], ticks: [.3, .4, .5, .6, .7, .8], labelW: 118, minRow: 42,
             axisTitle: "test mIoU, 12,833 SegPath test tiles",
             aria: "Dot plot of zero-shot test mIoU for 8 runs per marker, against chance, the supervised reference and HistoBanana. Values are in the table below." };
  }
  function famSpec() {
    var rows = D.flan.families.map(function (fm) {
      var name = "<b>" + esc(fm.family) + "</b> · " + fm.metric + "<br>";
      var marks = [
        { cls: "m-chance", v: fm.chance, tip: name + "chance (" + fm.chance_kind + ") " + f(fm.chance, 3) },
        { cls: "m-sup", v: fm.sup, tip: name + "supervised " + f(fm.sup, 3) }
      ];
      fm.seeds.forEach(function (sd) {
        marks.push({ dot: true, cls: "m-seed" + (sd.ok ? "" : " is-fail"), v: sd.v,
                     tip: name + "zero-shot run " + (+String(sd.seed).slice(-1) - 2) + ": " + f(sd.v, 3) + " · " + (sd.ok ? "passes" : "fails") });
      });
      return { lines: [fm.family, fm.metric], marks: marks };
    });
    return { groups: [{ rows: rows }], domain: [0, .9], ticks: [0, .2, .4, .6, .8], labelW: 136, narrowFrac: .42, minRow: 40,
             tickFmt: function (t) { return t === 0 ? "0" : f(t, 1); }, axisTitle: "test score, 2 runs × 24k updates",
             aria: "Dot plot of three other held-out families: cell detection transfers, nucleus instances and Gleason grading do not." };
  }
  var MB_LINES = { F: ["One pass", "whole instruction"], R1: ["Clause-trained", "run in one pass"], R: ["Clause by clause", "one binding per pass"],
                   P: ["Parser + calls", "Qwen3-VL-8B + code"] };
  function multiSpec() {
    var groups = [{ rows: [] }, { label: "System route", band: true, rows: [] }];
    D.multi.readouts.forEach(function (r) {
      var name = "<b>" + esc(MB_LINES[r.id][0]) + "</b> · run ";
      var marks = [];
      r.seeds.forEach(function (sd) {
        marks.push({ dot: true, cls: "m-seed", v: sd.held, tip: name + (sd.seed - 2) + "<br>new colour–class pair: " + f(sd.held, 2) });
        marks.push({ dot: true, shape: "diamond", cls: "m-trained", v: sd.trained, tip: name + (sd.seed - 2) + "<br>trained pair: " + f(sd.trained, 2) });
      });
      groups[r.who === "system" ? 1 : 0].rows.push({ lines: MB_LINES[r.id], marks: marks });
    });
    return { groups: groups, domain: [.4, .9], ticks: [.4, .5, .6, .7, .8, .9], labelW: 140, minRow: 44, axisTitle: "binding accuracy",
             refLine: { v: D.multi.chance, label: "chance " + f(D.multi.chance, 2), tip: "<b>Chance</b><br>one random bound colour per region: " + f(D.multi.chance, 2) },
             aria: "Dot plot of binding accuracy per readout and run, for new and trained colour–class pairs, against chance." };
  }

  /* ---------- legends ---------- */
  function glyph(kind) {
    var g = '<svg viewBox="0 0 16 14" aria-hidden="true">';
    if (kind === "chance") g += '<line class="lg-chance" x1="8" x2="8" y1="0" y2="14"/>';
    else if (kind === "sup") g += '<line class="lg-sup" x1="8" x2="8" y1="1" y2="13"/>';
    else if (kind === "hb") g += '<path class="lg-hb" d="' + diamond(8, 7, 5.6) + '"/>';
    else if (kind === "trained") g += '<path class="lg-trained" d="' + diamond(8, 7, 5.6) + '"/>';
    else g += '<circle class="lg-' + kind + '" cx="8" cy="7" r="4.6"/>';
    return g + "</svg>";
  }
  function legend(box, items) {
    box.innerHTML = items.map(function (it) { return "<span>" + glyph(it[0]) + esc(it[1]) + "</span>"; }).join("");
  }

  /* ---------- tables (the paper's tables, from the same data) ---------- */
  var FAM_CLASS = { det: "cell types", inst: "nucleus", grade: "Gleason grades" };
  function flanTable(box) {
    function rowsOf(list, hb) {
      return list.map(function (m) {
        return "<tr><th scope=\"row\">" + esc(m.marker) + (m.gated ? "" : "*") + "</th><td class=\"txt\">" + esc(m.cls) + "</td><td>" + f(m.chance, 3) +
          "</td><td>" + f(m.sup, 3) + "</td><td>" + f(m.mean, 3) + " (" + f(m.lo, 3) + "–" + f(m.hi, 3) + ")</td><td>" +
          (m.gated ? m.passing + " / " + m.seeds.length : "–") + "</td><td>" + (hb ? f(m.hb, 3) : "–") + "</td></tr>";
      }).join("");
    }
    var fam = D.flan.families.map(function (fm) {
      var pass = fm.seeds.filter(function (x) { return x.ok; }).length;
      return "<tr><th scope=\"row\">" + esc(fm.family) + ", " + fm.metric + "</th><td class=\"txt\">" + FAM_CLASS[fm.id] + "</td><td>" + f(fm.chance, 3) +
        "</td><td>" + f(fm.sup, 3) + "</td><td>" + fm.seeds.map(function (x) { return f(x.v, 3); }).join(", ") + "</td><td>" + pass + " / " + fm.seeds.length + "</td><td>–</td></tr>";
    }).join("");
    var grp = function (t) { return "<tr class=\"group\"><th scope=\"colgroup\" colspan=\"7\">" + t + "</th></tr>"; };
    box.innerHTML = '<div class="result-table-wrap" role="region" aria-label="Held-out task families, all numbers" tabindex="0"><table class="result-table num-table">' +
      "<thead><tr><th scope=\"col\">Held-out task</th><th scope=\"col\" class=\"txt\">Cell type in the instruction</th><th scope=\"col\">Chance</th><th scope=\"col\">Supervised</th><th scope=\"col\">Zero-shot, mean (range)</th><th scope=\"col\">Runs passing</th><th scope=\"col\">HistoBanana</th></tr></thead><tbody>" +
      grp("Virtual IHC from the marker name, cell type chosen by the language model, test mIoU (8 runs × 100k updates)") + rowsOf(D.flan.markers, true) +
      grp("Ablation: cell type written by hand into the instruction") + rowsOf(D.flan.hand, false) +
      grp("Other families (2 runs × 24k updates)") + fam + "</tbody></table></div>" +
      '<p class="result-note">Chance is the best constant map (virtual IHC, grading) or haematoxylin thresholding (detection, instances). Supervised is a reference model trained on the family (virtual IHC: 6k updates). *The supervised model is at chance, so these markers are not judged. For ERG and MNDA the language model answered &ldquo;none&rdquo;, and the instruction carries the marker code alone. HistoBanana trains on the markers and is read the same way with its own instruction.</p>';
  }
  function multiTable(box) {
    var M = D.multi, two = function (a, k, d) { return a.seeds.map(function (x) { return f(x[k], d); }).join(" / "); };
    var who = { F: "network", R1: "network", R: "network, one pass per clause", P: "system (Qwen3-VL-8B and code)" };
    var rows = M.readouts.map(function (r) {
      var b = r.id === "R" ? function (t) { return "<strong>" + t + "</strong>"; } : function (t) { return t; };
      return "<tr" + (r.id === "R" ? ' class="ours"' : "") + "><th scope=\"row\">" + esc(MB_LINES[r.id][0]) + (r.id === "R1" ? " (one pass)" : "") +
        "</th><td class=\"txt\">" + who[r.id] + "</td><td>" + b(two(r, "held", 2)) + "</td><td>" + b(two(r, "trained", 2)) + "</td><td>" + two(r, "depth", 2) + "</td></tr>";
    }).join("");
    box.innerHTML = '<div class="result-table-wrap" role="region" aria-label="Several bindings, all numbers" tabindex="0"><table class="result-table num-table">' +
      "<thead><tr><th scope=\"col\">Readout</th><th scope=\"col\" class=\"txt\">Who composes</th><th scope=\"col\">New colour</th><th scope=\"col\">Trained colour</th><th scope=\"col\">Three modifiers, F1</th></tr></thead><tbody>" +
      "<tr><th scope=\"row\">Chance</th><td class=\"txt\">–</td><td>" + f(M.chance, 2) + "</td><td>" + f(M.chance, 2) + "</td><td>" + f(M.depth_chance, 2) + "</td></tr>" + rows +
      "</tbody></table></div>" +
      '<p class="result-note">Two runs. Binding accuracy: share of class regions painted in their own bound colour, over ' + M.n + " held-out items with 2 or 3 bindings, one of them in a colour never paired with that class in training (new colour), and over the same items in trained colours. Chance: one random bound colour per region. Three modifiers: " + M.depth_n + " held-out items combining a format, a filter and an operation, scored by tolerant F1 at 1 px.</p>";
  }

  /* ---------- mount ---------- */
  var flanRoot = $("[data-hx-flan]"), mbRoot = $("[data-hx-multi]");
  if (flanRoot) {
    flanExamples($("[data-hx-ex]", flanRoot));
    legend($('[data-hx-legend="flan"]', flanRoot), [["seed", "zero-shot run, passes"], ["fail", "fails"], ["muted", "not judged"],
      ["chance", "chance"], ["sup", "supervised (6k)"], ["hb", "HistoBanana, trained on the markers"]]);
    flanTable($('[data-hx-table="flan"]', flanRoot));
  }
  if (mbRoot) {
    multiExamples($("[data-hx-mbex]", mbRoot));
    legend($('[data-hx-legend="multi"]', mbRoot), [["seed", "new colour–class pair"], ["trained", "trained pair"], ["chance", "chance"]]);
    multiTable($('[data-hx-table="multi"]', mbRoot));
  }
  var charts = [[flanRoot && $('[data-hx-chart="flan"]', flanRoot), flanSpec], [flanRoot && $('[data-hx-chart="fam"]', flanRoot), famSpec],
                [mbRoot && $('[data-hx-chart="multi"]', mbRoot), multiSpec]].filter(function (c) { return c[0]; });
  function drawAll() { charts.forEach(function (c) { var w = c[0].clientWidth; if (w && w !== c[0]._w) { c[0]._w = w; dotplot(c[0], c[1]()); } }); }
  drawAll();
  var raf = 0;
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawAll); });
    charts.forEach(function (c) { ro.observe(c[0]); });
  } else window.addEventListener("resize", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawAll); });
})();
