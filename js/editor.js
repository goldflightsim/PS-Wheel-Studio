// Editor 2D (vista frontal): caneta tipo Photoshop, seleção, edição de pontos e alças,
// imagem de referência, e as cópias de cada forma desenhadas ao vivo (simetria).
(function (root) {
  "use strict";

  // círculo que melhor passa pelos pontos (mínimos quadrados, método de Kasa)
  function fitCircle(pts) {
    if (!pts || pts.length < 3) return null;
    let mx = 0, my = 0;
    for (const p of pts) { mx += p[0]; my += p[1]; }
    mx /= pts.length; my /= pts.length;
    let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
    for (const p of pts) {
      const u = p[0] - mx, v = p[1] - my;
      suu += u * u; svv += v * v; suv += u * v;
      suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
    }
    const det = suu * svv - suv * suv;
    if (Math.abs(det) < 1e-9) return null;
    const b1 = (suuu + suvv) / 2, b2 = (svvv + svuu) / 2;
    const uc = (b1 * svv - b2 * suv) / det, vc = (suu * b2 - suv * b1) / det;
    const cx = uc + mx, cy = vc + my;
    let r = 0;
    for (const p of pts) r += Math.hypot(p[0] - cx, p[1] - cy);
    r /= pts.length;
    let err = 0;
    for (const p of pts) err += Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - r);
    return { cx, cy, r, err: err / pts.length };
  }
  const G = root.WS.G;
  const HIT = 8; // px
  const T = (s) => (root.WS.I18n ? root.WS.I18n.t(s) : s); // idioma da interface (i18n.js)

  const COLORS = {
    hole: { fill: "rgba(235,80,80,0.28)", line: "#ff6b6b" },
    raise: { fill: "rgba(90,200,120,0.25)", line: "#6fdc8c" },
    pocket: { fill: "rgba(255,170,60,0.25)", line: "#ffb347" },
    fill: { fill: "rgba(120,170,255,0.22)", line: "#8fb8ff" },
  };
  function kind(sh) { return sh.type === "fill" ? "fill" : sh.type === "hole" ? "hole" : (+sh.height >= 0 ? "raise" : "pocket"); }
  const layerOf = (sh) => Math.round(+sh.layer || 0);
  // contornos editáveis de uma forma: [buraco/cavidade] e, na edição avançada, [borda do chanfro]
  function paths(sh) { return sh.adv && sh.outerNodes ? [sh.nodes, sh.outerNodes] : [sh.nodes]; }
  const ADV_LINE = "#ff8a3d";

  function Editor(canvas, app) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.app = app;          // { state, onChange(commit), onSelect() }
    this.view = { zoom: 1.4, ox: 0, oy: 0 };
    this.tool = "select";
    this.sel = null;         // id da forma principal (a que mostra pontos e propriedades)
    this.multi = new Set();  // todas as formas selecionadas (inclui a principal)
    this.selNode = -1;
    this.pen = null;         // nós da forma em construção
    this.mouse = [0, 0];
    this.drag = null;
    this.space = false;
    this._bind();
    const loop = () => { this.draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- coordenadas
  Editor.prototype.toWorld = function (sx, sy) {
    const v = this.view, cx = this.cv.clientWidth / 2 + v.ox, cy = this.cv.clientHeight / 2 + v.oy;
    return [(sx - cx) / v.zoom, -(sy - cy) / v.zoom];
  };
  Editor.prototype.toScreen = function (x, y) {
    const v = this.view, cx = this.cv.clientWidth / 2 + v.ox, cy = this.cv.clientHeight / 2 + v.oy;
    return [cx + x * v.zoom, cy - y * v.zoom];
  };
  Editor.prototype.fit = function () {
    const d = root.WS.Wheel.dims(Object.assign({}, root.WS.Wheel.DEFAULTS, this.app.state.params));
    const r = Math.max(d.Rf, d.Rface) * 1.08;
    this.view.zoom = Math.min(this.cv.clientWidth, this.cv.clientHeight) / (2 * r);
    this.view.ox = 0; this.view.oy = 0;
  };

  Editor.prototype.shapes = function () { return this.app.state.shapes; };
  Editor.prototype.selected = function () { return this.shapes().find(s => s.id === this.sel) || null; };
  // ---------------------------------------------------------------- seleção múltipla e grupos
  Editor.prototype.selectedIds = function () {
    const ids = this.shapes().map(s => s.id);
    const out = ids.filter(id => this.multi.has(id));
    if (this.sel && ids.includes(this.sel) && !out.includes(this.sel)) out.unshift(this.sel);
    return out;
  };
  // forma + as do mesmo grupo
  Editor.prototype.withGroup = function (id) {
    const sh = this.shapes().find(s => s.id === id);
    return sh && sh.group ? this.shapes().filter(s => s.group === sh.group).map(s => s.id) : [id];
  };
  // mode: "set" (só esta), "toggle" (Ctrl/Shift), "add"; group: puxa o grupo junto
  Editor.prototype.select = function (id, mode, group) {
    const ids = id == null ? [] : group ? this.withGroup(id) : [id];
    if (mode === "toggle" && id != null && this.selectedIds().includes(id)) {
      ids.forEach(i => this.multi.delete(i));
      if (ids.includes(this.sel)) { const rest = this.selectedIds().filter(i => !ids.includes(i)); this.sel = rest.length ? rest[0] : null; }
    } else {
      if (mode !== "toggle" && mode !== "add") this.multi.clear();
      ids.forEach(i => this.multi.add(i));
      if (id != null) this.sel = id; else this.sel = null;
    }
    if (!this.sel) this.multi.clear();
    this.selNode = -1; this.selPath = 0;
    this.app.onSelect();
  };
  Editor.prototype.angleStep = function () { return (2 * Math.PI) / this.app.state.params.spokes; };

  // ---------------------------------------------------------------- desenho
  Editor.prototype.draw = function () {
    const cv = this.cv, ctx = this.ctx, dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#121214";
    ctx.fillRect(0, 0, w, h);
    // grade de pontos de fundo (10 mm, ou 50 mm se ficar densa demais), presa ao centro da roda
    {
      let g = 10 * this.view.zoom;
      while (g < 9) g *= 5;
      const o = this.toScreen(0, 0), x0 = ((o[0] % g) + g) % g, y0 = ((o[1] % g) + g) % g;
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      for (let x = x0; x < w; x += g) for (let y = y0; y < h; y += g) ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
    const st = this.app.state, p = Object.assign({}, root.WS.Wheel.DEFAULTS, st.params);
    const d = root.WS.Wheel.dims(p);

    // imagem de referência
    const im = st.image;
    if (im && im.el && im.el.complete) {
      ctx.save();
      const c = this.toScreen(im.x, im.y);
      ctx.translate(c[0], c[1]);
      ctx.rotate((-im.rot * Math.PI) / 180);
      const s = im.scale * this.view.zoom;
      ctx.globalAlpha = im.opacity;
      ctx.drawImage(im.el, (-im.el.naturalWidth * s) / 2, (-im.el.naturalHeight * s) / 2, im.el.naturalWidth * s, im.el.naturalHeight * s);
      ctx.restore();
    }

    const circle = (r, stroke, dash, width) => {
      const c = this.toScreen(0, 0);
      ctx.beginPath();
      ctx.arc(c[0], c[1], r * this.view.zoom, 0, 2 * Math.PI);
      ctx.setLineDash(dash || []);
      ctx.lineWidth = width || 1;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    // face
    const c0 = this.toScreen(0, 0);
    ctx.beginPath();
    ctx.arc(c0[0], c0[1], d.Rface * this.view.zoom, 0, 2 * Math.PI);
    ctx.fillStyle = im ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.05)";
    ctx.fill();
    circle(d.Rface, "rgba(255,255,255,0.75)", null, 1.5);
    circle(d.R, "rgba(90,160,255,0.8)", [6, 4]);
    if (!d.flush) circle(d.Rf, "rgba(90,160,255,0.8)");
    circle(Math.min(p.hubR, d.rDishEnd - 5), "rgba(255,255,255,0.18)", [3, 5]);
    circle(p.pcd / 2, "rgba(255,255,255,0.15)", [2, 4]);
    if (p.boreD > 0) circle(p.boreD / 2, "rgba(255,255,255,0.5)");
    for (let i = 0; i < p.lugN; i++) {
      const a = (p.lugAngle * Math.PI) / 180 + (2 * Math.PI * i) / p.lugN;
      const s = this.toScreen((p.pcd / 2) * Math.cos(a), (p.pcd / 2) * Math.sin(a));
      ctx.beginPath(); ctx.arc(s[0], s[1], (p.lugD / 2) * this.view.zoom, 0, 2 * Math.PI);
      ctx.setLineDash(p.lugCovered ? [2, 3] : []);
      ctx.strokeStyle = p.lugCovered ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.5)"; ctx.stroke(); ctx.setLineDash([]);
    }
    if (p.capOn && p.lugCovered) circle(root.WS.Wheel.capDiam(p) / 2, "rgba(255,110,90,0.55)", [6, 3]);
    // linhas dos raios
    const N = p.spokes, step = this.angleStep();
    for (let k = 0; k < N; k++) {
      const a = Math.PI / 2 + k * step;
      const e = this.toScreen(Math.cos(a) * d.Rface * 1.04, Math.sin(a) * d.Rface * 1.04);
      ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(e[0], e[1]);
      ctx.strokeStyle = k === 0 ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)";
      ctx.stroke();
    }

    // formas: cópias primeiro (fracas), depois as originais
    const bad = new Set((this.app.lastWarnIds || []));
    for (const sh of this.shapes().slice().sort((a, b) => layerOf(a) - layerOf(b))) {
      if (!sh.nodes || sh.nodes.length < 2) continue;
      const col = COLORS[kind(sh)];
      const pts = G.samplePath(sh.nodes, 2 / this.view.zoom + 0.5);
      for (let k = 1; k < N; k++) this._poly(G.rotate(pts, k * step), col.fill, col.line, 0.45, 1);
      const isSel = sh.id === this.sel || this.multi.has(sh.id);
      if (sh.adv && sh.outerNodes && sh.outerNodes.length >= 2) {
        const op = G.samplePath(sh.outerNodes, 2 / this.view.zoom + 0.5);
        for (let k = 1; k < N; k++) this._poly(G.rotate(op, k * step), "rgba(0,0,0,0)", ADV_LINE, 0.4, 1);
        this._poly(op, "rgba(255,138,61,0.10)", bad.has(sh.id) ? "#ff2d2d" : ADV_LINE, 1, isSel ? 2 : 1.4, bad.has(sh.id) ? [5, 4] : null);
      }
      this._poly(pts, col.fill, bad.has(sh.id) ? "#ff2d2d" : col.line, 1, isSel ? 2 : 1.3, bad.has(sh.id) ? [5, 4] : (sh.type === "fill" ? [6, 3] : null));
      // camada diferente de 0: número perto do primeiro ponto
      if (layerOf(sh)) {
        const s0 = this.toScreen(sh.nodes[0].x, sh.nodes[0].y);
        ctx.font = "11px sans-serif"; ctx.fillStyle = col.line;
        ctx.fillText((layerOf(sh) > 0 ? "+" : "") + layerOf(sh), s0[0] + 7, s0[1] - 7);
      }
    }
    // contorno que de fato vira malha quando a forma foi unida, contornou parafusos ou foi cortada na borda
    for (const ol of this.app.lastOutlines || []) this._poly(ol, "rgba(0,0,0,0)", "#ffffff", 0.9, 1.2, [4, 3]);
    // pontos e alças da forma selecionada
    const sel = this.selected();
    if (sel && this.tool !== "pen") paths(sel).forEach((pa, j) => this._handles(pa, true, j === (this.selPath || 0)));
    // caneta em andamento
    if (this.pen && this.pen.length) {
      ctx.beginPath();
      const nodes = this.pen;
      const s0 = this.toScreen(nodes[0].x, nodes[0].y);
      ctx.moveTo(s0[0], s0[1]);
      for (let i = 1; i < nodes.length; i++) this._seg(nodes[i - 1], nodes[i]);
      if (!this.drag) {
        const m = this.toScreen(this.mouse[0], this.mouse[1]);
        ctx.lineTo(m[0], m[1]);
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      this._handles(nodes, false);
      const f = this.toScreen(nodes[0].x, nodes[0].y);
      if (nodes.length > 2 && this._near(this.mouse, nodes[0])) {
        ctx.beginPath(); ctx.arc(f[0], f[1], 9, 0, 2 * Math.PI); ctx.strokeStyle = "#ffd84d"; ctx.stroke();
      }
    }
    // círculo em andamento (ferramenta Círculo): contorno, centro e o Ø
    if (this.circ && this.circ.r > 0) {
      const c = this.toScreen(this.circ.cx, this.circ.cy);
      ctx.beginPath(); ctx.arc(c[0], c[1], this.circ.r * this.view.zoom, 0, 2 * Math.PI);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.setLineDash([]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[0] - 6, c[1]); ctx.lineTo(c[0] + 6, c[1]); ctx.moveTo(c[0], c[1] - 6); ctx.lineTo(c[0], c[1] + 6); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.font = "12px Segoe UI, sans-serif";
      ctx.fillText("Ø " + (2 * this.circ.r).toFixed(1) + " mm", c[0] + 10, c[1] - 10);
    }
    // calibração da foto: pontos clicados na borda e o círculo ajustado
    if (this.tool === "calib") {
      const pts = this.calib;
      const fit = fitCircle(pts);
      if (fit) {
        const c = this.toScreen(fit.cx, fit.cy);
        ctx.beginPath(); ctx.arc(c[0], c[1], fit.r * this.view.zoom, 0, 2 * Math.PI);
        ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 1.5; ctx.setLineDash([]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(c[0] - 8, c[1]); ctx.lineTo(c[0] + 8, c[1]); ctx.moveTo(c[0], c[1] - 8); ctx.lineTo(c[0], c[1] + 8); ctx.stroke();
        const t = this.app.calibTargetMM ? this.app.calibTargetMM() : 0;
        ctx.fillStyle = "#ffd84d"; ctx.font = "12px Segoe UI, sans-serif";
        ctx.fillText(T(`${pts.length} pontos · erro médio ${(fit.err * this.view.zoom).toFixed(1)} px · vira Ø ${t.toFixed(1)} mm`), c[0] + 10, c[1] - 10);
      }
      for (const q of pts) {
        const s = this.toScreen(q[0], q[1]);
        ctx.strokeStyle = "#ffd84d"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(s[0] - 6, s[1]); ctx.lineTo(s[0] + 6, s[1]); ctx.moveTo(s[0], s[1] - 6); ctx.lineTo(s[0], s[1] + 6); ctx.stroke();
      }
    }
    // rodapé
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "12px Segoe UI, sans-serif";
    const hint = {
      select: "Selecionar (V): clique numa forma, arraste pontos/alças · Alt+arrasto separa a alça · duplo clique alterna canto/curva · Del apaga",
      pen: "Caneta (P): clique = ponto de canto · clique e arraste = curva · clique no 1º ponto ou Enter fecha · Esc cancela · Backspace desfaz ponto",
      image: "Imagem (I): arraste = mover · setas = 0,5 mm (Shift 5 mm) · Shift+roda = escala 1% (Ctrl 0,1%) · Alt+roda = girar 0,5° (Ctrl 0,05°)",
      circle: "Círculo (O): clique no centro e arraste até o raio · depois ajuste o Ø e o centro no painel",
      calib: "Calibrar (C): clique 3 ou mais pontos na borda do aro da foto (espalhados) · arraste um ponto para corrigir · Enter aplica · Backspace desfaz · Esc cancela",
    }[this.tool];
    const tgtHint = this.tool === "pen" && this.app.penTarget ? (this.app.penTarget.which === "outer" ? "REDESENHANDO a borda do chanfro · " : "REDESENHANDO o contorno interno · ") : "";
    ctx.fillText((tgtHint ? T(tgtHint) + " " : "") + T(hint) + "   " + T("· roda = zoom · botão do meio ou Espaço+arrasto = mover vista"), 10, h - 10);
    const wm = this.toWorld(this.mouse[2] || 0, this.mouse[3] || 0);
    ctx.fillText(`x ${wm[0].toFixed(1)}  y ${wm[1].toFixed(1)} mm   r ${Math.hypot(wm[0], wm[1]).toFixed(1)} mm`, 10, h - 28); // acima da dica (o topo tem o título flutuante)
  };

  Editor.prototype._poly = function (pts, fill, line, alpha, width, dash) {
    const ctx = this.ctx;
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    pts.forEach((q, i) => { const s = this.toScreen(q[0], q[1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.setLineDash(dash || []);
    ctx.lineWidth = width; ctx.strokeStyle = line; ctx.stroke();
    ctx.restore();
  };
  Editor.prototype._seg = function (a, b) {
    const c = G.segmentControls(a, b).map(q => this.toScreen(q[0], q[1]));
    this.ctx.bezierCurveTo(c[1][0], c[1][1], c[2][0], c[2][1], c[3][0], c[3][1]);
  };
  Editor.prototype._handles = function (nodes, closed, active) {
    const ctx = this.ctx;
    nodes.forEach((n, i) => {
      const s = this.toScreen(n.x, n.y);
      for (const [hx, hy] of [[n.ix, n.iy], [n.ox, n.oy]]) {
        if (!hx && !hy) continue;
        const e = this.toScreen(n.x + hx, n.y + hy);
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]);
        ctx.strokeStyle = "rgba(120,190,255,0.9)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.beginPath(); ctx.arc(e[0], e[1], 3.5, 0, 2 * Math.PI); ctx.fillStyle = "#78beff"; ctx.fill();
      }
      if (n.h != null && n.h !== "" && isFinite(+n.h)) {
        ctx.font = "11px sans-serif"; ctx.fillStyle = "#ffd84d";
        ctx.fillText((+n.h > 0 ? "+" : "") + (+n.h) + " mm", s[0] + 7, s[1] + 14);
      }
      ctx.fillStyle = closed && active !== false && i === this.selNode ? "#ffd84d" : "#ffffff";
      ctx.strokeStyle = "#111"; ctx.lineWidth = 1;
      ctx.fillRect(s[0] - 3.5, s[1] - 3.5, 7, 7); ctx.strokeRect(s[0] - 3.5, s[1] - 3.5, 7, 7);
    });
  };
  Editor.prototype._near = function (w, n, hx, hy) {
    const a = this.toScreen(w[0], w[1]), b = this.toScreen(n.x + (hx || 0), n.y + (hy || 0));
    return Math.hypot(a[0] - b[0], a[1] - b[1]) <= HIT;
  };

  // ---------------------------------------------------------------- entrada
  Editor.prototype._bind = function () {
    const cv = this.cv;
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("mousedown", e => this._down(e));
    window.addEventListener("mousemove", e => this._move(e));
    window.addEventListener("mouseup", e => this._up(e));
    cv.addEventListener("dblclick", e => this._dbl(e));
    cv.addEventListener("wheel", e => this._wheel(e), { passive: false });
    window.addEventListener("keydown", e => this._key(e));
    window.addEventListener("keyup", e => { if (e.code === "Space") this.space = false; });
  };
  Editor.prototype._pos = function (e) {
    const r = this.cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  Editor.prototype._down = function (e) {
    const sp = this._pos(e), w = this.toWorld(sp[0], sp[1]);
    this.cv.focus();
    if (e.button === 1 || e.button === 2 || this.space) { this.drag = { mode: "pan", sx: e.clientX, sy: e.clientY }; return; }
    if (this.tool === "calib") {
      const i = this.calib.findIndex(q => this._near(w, { x: q[0], y: q[1] }));
      if (i >= 0) this.drag = { mode: "calibPt", i };
      else { this.calib.push([w[0], w[1]]); this.drag = { mode: "calibPt", i: this.calib.length - 1 }; }
      return;
    }
    if (this.tool === "image") {
      const im = this.app.state.image;
      if (im) this.drag = { mode: "image", w0: w, x0: im.x, y0: im.y };
      return;
    }
    if (this.tool === "circle") { this.circ = { cx: w[0], cy: w[1], r: 0 }; this.drag = { mode: "circle" }; return; }
    if (this.tool === "pen") {
      if (!this.pen) this.pen = [];
      if (this.pen.length > 2 && this._near(w, this.pen[0])) { this._finishPen(); return; }
      const n = { x: w[0], y: w[1], ix: 0, iy: 0, ox: 0, oy: 0 };
      this.pen.push(n);
      this.drag = { mode: "penHandle", node: n };
      return;
    }
    // seleção
    const sel = this.selected();
    if (sel) {
      const ps = paths(sel);
      for (let j = 0; j < ps.length; j++) for (let i = 0; i < ps[j].length; i++) {
        const n = ps[j][i];
        if ((n.ox || n.oy) && this._near(w, n, n.ox, n.oy)) { this.drag = { mode: "handle", node: n, which: "o", free: e.altKey }; this.selNode = i; this.selPath = j; return; }
        if ((n.ix || n.iy) && this._near(w, n, n.ix, n.iy)) { this.drag = { mode: "handle", node: n, which: "i", free: e.altKey }; this.selNode = i; this.selPath = j; return; }
      }
      for (let j = 0; j < ps.length; j++) for (let i = 0; i < ps[j].length; i++) {
        if (this._near(w, ps[j][i])) {
          this.selNode = i; this.selPath = j;
          this.app.onSelect();
          this.drag = { mode: "node", node: ps[j][i], w0: w, x0: ps[j][i].x, y0: ps[j][i].y };
          return;
        }
      }
    }
    // clique numa forma (original ou cópia)
    const N = this.app.state.params.spokes, step = this.angleStep();
    const list = this.shapes().slice().reverse().sort((a, b) => layerOf(b) - layerOf(a));
    for (const sh of list) {
      if (!sh.nodes || sh.nodes.length < 3) continue;
      const pts = G.samplePath(sh.adv && sh.outerNodes && sh.outerNodes.length >= 3 ? sh.outerNodes : sh.nodes, 2);
      for (let k = 0; k < N; k++) {
        const q = G.rotate([w], -k * step)[0];
        if (G.pointInPoly(q, pts)) {
          if (e.shiftKey || e.ctrlKey) { this.select(sh.id, "toggle", true); return; }
          // clicar numa forma já selecionada mantém a seleção (para arrastar todas juntas)
          if (this.selectedIds().includes(sh.id)) { this.sel = sh.id; this.selNode = -1; this.selPath = 0; this.app.onSelect(); }
          else this.select(sh.id, "set", true);
          const moving = this.selectedIds().map(id => this.shapes().find(s => s.id === id)).filter(Boolean);
          this.drag = { mode: "shape", shape: sh, k, w0: w, list: moving.map(s => ({ s, orig: paths(s).map(pa => pa.map(n => ({ x: n.x, y: n.y }))) })) };
          return;
        }
      }
    }
    if (!e.shiftKey && !e.ctrlKey) this.select(null);
  };

  Editor.prototype._move = function (e) {
    const sp = this._pos(e), w = this.toWorld(sp[0], sp[1]);
    this.mouse = [w[0], w[1], sp[0], sp[1]];
    const d = this.drag;
    if (!d) return;
    if (d.mode === "pan") {
      this.view.ox += e.clientX - d.sx; this.view.oy += e.clientY - d.sy;
      d.sx = e.clientX; d.sy = e.clientY;
      return;
    }
    if (d.mode === "calibPt") { this.calib[d.i] = [w[0], w[1]]; return; }
    if (d.mode === "image") {
      const im = this.app.state.image;
      im.x = d.x0 + (w[0] - d.w0[0]); im.y = d.y0 + (w[1] - d.w0[1]);
      this.app.onImage();
      return;
    }
    if (d.mode === "circle") { this.circ.r = Math.hypot(w[0] - this.circ.cx, w[1] - this.circ.cy); return; }
    if (d.mode === "penHandle") {
      const n = d.node, hx = w[0] - n.x, hy = w[1] - n.y;
      if (Math.hypot(hx, hy) * this.view.zoom > 3) { n.ox = hx; n.oy = hy; n.ix = -hx; n.iy = -hy; }
      return;
    }
    if (d.mode === "handle") {
      const n = d.node, hx = w[0] - n.x, hy = w[1] - n.y;
      if (d.which === "o") { n.ox = hx; n.oy = hy; } else { n.ix = hx; n.iy = hy; }
      if (!d.free && !e.altKey) {
        // mantém a outra alça alinhada (curva suave), preservando o comprimento dela
        const ox = d.which === "o" ? "ix" : "ox", oy = d.which === "o" ? "iy" : "oy";
        const L = Math.hypot(n[ox], n[oy]), l = Math.hypot(hx, hy) || 1;
        if (L > 0) { n[ox] = (-hx / l) * L; n[oy] = (-hy / l) * L; }
      }
      this.app.onChange(false);
      return;
    }
    if (d.mode === "node") {
      d.node.x = d.x0 + (w[0] - d.w0[0]); d.node.y = d.y0 + (w[1] - d.w0[1]);
      this.app.onChange(false);
      return;
    }
    if (d.mode === "shape") {
      // arrastar uma cópia move a original no referencial dela
      const delta = G.rotate([[w[0] - d.w0[0], w[1] - d.w0[1]]], -d.k * this.angleStep())[0];
      for (const { s, orig } of d.list) paths(s).forEach((pa, j) => pa.forEach((n, i) => { n.x = orig[j][i].x + delta[0]; n.y = orig[j][i].y + delta[1]; }));
      d.moved = true;
      this.app.onChange(false);
    }
  };

  Editor.prototype._up = function () {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.mode === "handle" || d.mode === "node" || (d.mode === "shape" && d.moved)) this.app.onChange(true);
    if (d.mode === "image") this.app.onImage(true);
    if (d.mode === "circle") {
      const c = this.circ;
      this.circ = null;
      if (c && c.r * this.view.zoom > 4) {
        const sh = this.app.newShape(circleNodes(c.cx, c.cy, c.r));
        this.sel = sh.id; this.multi = new Set([sh.id]); this.selNode = -1;
        this.app.setTool("select");
        this.app.onSelect();
        this.app.onChange(true);
      }
    }
  };

  Editor.prototype._dbl = function (e) {
    if (this.tool !== "select") return;
    const sel = this.selected();
    if (!sel) return;
    const sp = this._pos(e), w = this.toWorld(sp[0], sp[1]);
    const pa = paths(sel).find(q => q.some(n => this._near(w, n)));
    if (!pa) return;
    const i = pa.findIndex(n => this._near(w, n));
    const n = pa[i];
    if (n.ix || n.iy || n.ox || n.oy) { n.ix = n.iy = n.ox = n.oy = 0; }
    else {
      const a = pa[(i - 1 + pa.length) % pa.length], b = pa[(i + 1) % pa.length];
      const tx = (b.x - a.x) / 6, ty = (b.y - a.y) / 6;
      n.ox = tx; n.oy = ty; n.ix = -tx; n.iy = -ty;
    }
    this.app.onChange(true);
  };

  Editor.prototype._wheel = function (e) {
    e.preventDefault();
    const im = this.app.state.image;
    if (this.tool === "image" && im && (e.shiftKey || e.altKey)) {
      const fine = e.ctrlKey, dir = e.deltaY > 0 ? -1 : 1;
      if (e.shiftKey) im.scale *= 1 + dir * (fine ? 0.001 : 0.01);
      else im.rot = Math.round((im.rot + dir * (fine ? 0.05 : 0.5)) * 1000) / 1000;
      this.app.onImage(true);
      return;
    }
    const sp = this._pos(e), before = this.toWorld(sp[0], sp[1]);
    this.view.zoom = Math.max(0.1, Math.min(40, this.view.zoom * Math.exp(-e.deltaY * 0.0012)));
    const after = this.toScreen(before[0], before[1]);
    this.view.ox += sp[0] - after[0]; this.view.oy += sp[1] - after[1];
  };

  Editor.prototype._key = function (e) {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName)) return;
    if (e.code === "Space") { this.space = true; e.preventDefault(); return; }
    const k = e.key.toLowerCase();
    if (e.ctrlKey && k === "z") { e.preventDefault(); this.app.undo(); return; }
    if (e.ctrlKey && (k === "y" || (e.shiftKey && k === "z"))) { e.preventDefault(); this.app.redo(); return; }
    if (e.ctrlKey && k === "d") { e.preventDefault(); this.app.duplicate(e.shiftKey ? "single" : "selection"); return; }
    if ((k === "[" || k === "]" || e.code === "BracketLeft" || e.code === "BracketRight") && this.selectedIds().length && !this.pen) {
      e.preventDefault();
      const dir = k === "]" || e.code === "BracketRight" ? -1 : 1; // ] = horário
      this.app.rotateSelection(dir * (e.shiftKey ? 15 : e.altKey ? 0.1 : 1));
      return;
    }
    if (e.ctrlKey && k === "g") { e.preventDefault(); if (e.shiftKey) this.app.ungroup(); else this.app.group(); return; }
    if (e.ctrlKey && k === "a") { e.preventDefault(); this.multi = new Set(this.shapes().map(s => s.id)); this.sel = this.shapes().length ? this.shapes()[0].id : null; this.app.onSelect(); return; }
    if (k === "v") this.app.setTool("select");
    else if (k === "p") this.app.setTool("pen");
    else if (k === "o") this.app.setTool("circle");
    else if (k === "i") this.app.setTool("image");
    else if (k === "c" && this.app.state.image) this.app.setTool("calib");
    else if (this.tool === "calib" && k === "enter") this.app.applyCalib();
    else if (this.tool === "calib" && k === "backspace") { this.calib.pop(); e.preventDefault(); }
    else if (this.tool === "calib" && k === "escape") this.app.setTool("image");
    else if (this.tool === "image" && this.app.state.image && /^arrow/.test(k)) {
      const im = this.app.state.image, st = e.shiftKey ? 5 : 0.5;
      if (k === "arrowleft") im.x -= st; if (k === "arrowright") im.x += st;
      if (k === "arrowup") im.y += st; if (k === "arrowdown") im.y -= st;
      e.preventDefault();
      this.app.onImage(true);
    }
    else if (k === "f") this.fit();
    else if (k === "enter" && this.pen) this._finishPen();
    else if (k === "escape") { this.circ = null; this.pen = null; this.drag = null; this.app.penTarget = null; }
    else if (k === "backspace" && this.pen) { this.pen.pop(); if (!this.pen.length) this.pen = null; e.preventDefault(); }
    else if (k === "delete" || k === "backspace") {
      const sel = this.selected();
      if (!sel) return;
      const pa = paths(sel)[this.selPath || 0] || sel.nodes;
      if (this.selNode >= 0 && pa.length > 3) { pa.splice(this.selNode, 1); this.selNode = -1; }
      else if (this.selNode >= 0) return; // contorno com 3 pontos: não apaga a forma por engano
      else { const del = new Set(this.selectedIds()); this.app.state.shapes = this.shapes().filter(s => !del.has(s.id)); this.select(null); }
      this.app.onChange(true);
      e.preventDefault();
    }
  };

  Editor.prototype._finishPen = function () {
    const nodes = this.pen;
    this.pen = null;
    this.drag = null;
    if (!nodes || nodes.length < 3) return;
    // redesenhar um contorno de uma forma avançada (botões do painel)
    const tgt = this.app.penTarget;
    if (tgt) {
      this.app.penTarget = null;
      const sh0 = this.shapes().find(s => s.id === tgt.id);
      if (sh0) { if (tgt.which === "outer") sh0.outerNodes = nodes; else sh0.nodes = nodes; this.sel = sh0.id; }
      this.app.setTool("select");
      this.app.onSelect();
      this.app.onChange(true);
      return;
    }
    const sh = this.app.newShape(nodes);
    this.sel = sh.id; this.multi = new Set([sh.id]);
    this.app.setTool("select");
    this.app.onSelect();
    this.app.onChange(true);
  };

  // círculo exato com 4 pontos de curva (alças de 0,5523·r), sentido anti-horário
  const KAPPA = 0.5522847498;
  function circleNodes(cx, cy, r) {
    const k = KAPPA * r, out = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      out.push({ x: cx + r * c, y: cy + r * s, ix: k * s, iy: -k * c, ox: -k * s, oy: k * c });
    }
    return out;
  }
  // a forma ainda é um desses círculos (4 pontos à mesma distância, alças tangentes de 0,5523·r)?
  // Vale também girado ou movido. Devolve {cx, cy, r} ou null.
  function asCircle(nodes) {
    if (!nodes || nodes.length !== 4) return null;
    const cx = nodes.reduce((a, n) => a + n.x, 0) / 4, cy = nodes.reduce((a, n) => a + n.y, 0) / 4;
    const r = Math.hypot(nodes[0].x - cx, nodes[0].y - cy);
    if (r < 0.01) return null;
    const k = KAPPA * r, tol = 0.002 * r + 0.002;
    for (const n of nodes) {
      const a = Math.atan2(n.y - cy, n.x - cx), s = Math.sin(a), c = Math.cos(a);
      if (Math.abs(Math.hypot(n.x - cx, n.y - cy) - r) > tol) return null;
      const ccw = Math.hypot(n.ox + k * s, n.oy - k * c) <= tol && Math.hypot(n.ix - k * s, n.iy + k * c) <= tol;
      const cw = Math.hypot(n.ix + k * s, n.iy - k * c) <= tol && Math.hypot(n.ox - k * s, n.oy + k * c) <= tol;
      if (!ccw && !cw) return null;
    }
    return { cx, cy, r };
  }
  Editor.circleNodes = circleNodes;
  Editor.asCircle = asCircle;
  Editor.fitCircle = fitCircle;
  root.WS.Editor = Editor;
})(window);
