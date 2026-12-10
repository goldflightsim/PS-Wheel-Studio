// Editor do perfil da face (corte do centro até a borda), no painel "Face" quando o formato é "Desenhado".
// O gráfico mostra a frente da face de verdade (concavidade automática + o perfil); o que fica salvo é só o
// que o perfil soma (params.profile). Arrastar ponto = mover; arrastar o meio de um trecho = curvar;
// clique num trecho = pintura / buraco / dividir / reto; clique num ponto = apagar.
// Âncoras de Bézier: duplo clique num ponto = ponto suave com alças (hi/ho, [du, dz] relativos ao ponto) ou
// volta a canto; arrastar uma alça curva os dois lados juntos (Alt: só ela, o ponto vira canto com curva).
(function (root) {
  "use strict";
  const SLOT_CSS = ["#d1d4d9", "#2a2a2e", "#9ea3ad", "#6b6e73", "#c0392b", "#dba029"];
  const PAINTS = [["auto", "Pintura da face"], [0, "Primária"], [1, "Secundária"], [2, "Lip"], [3, "Bolts"], [4, "CenterCap"], [5, "Misc1 (extra)"], ["hole", "Buraco (vazado)"]];
  // modelos: z = mm somados à concavidade automática
  const PRESETS = {
    plain: { n: "Prato liso", pts: [[0, 0], [0.5, 0], [1, 0]], segs: [["auto", 0], ["auto", 0]] },
    floating: { n: "Disco flutuante", pts: [[0, -6], [0.2, -6], [0.24, 1], [0.6, -2], [0.64, 0], [1, 0]],
      segs: [[4, 0], [1, 0], [1, -1.5], ["hole", 0], ["auto", 0]] },
    cup: { n: "Copo central", pts: [[0, -8], [0.2, -8], [0.26, 0], [1, 0]], segs: [[4, 0], ["auto", 0], ["auto", 0]] },
  };
  const pk = (sg) => Math.max(0.1, Math.min(0.9, sg && sg.m != null ? +sg.m : 0.5));
  const mk = (pr) => ({ pts: pr.pts.map(([u, z]) => ({ u, z })), segs: pr.segs.map(([paint, b]) => ({ paint, b })) });
  const defaultProfile = () => mk(PRESETS.plain);

  // cfg: onde o perfil fica e como desenhar. face(app) = perfil da roda; shape(app, sh) = perfil próprio da peça
  function faceCfg(app) {
    const p = app.state.params, W = root.WS.Wheel;
    if (!p.profile) p.profile = defaultProfile();
    return {
      pr: () => p.profile, set: (x) => { p.profile = x; }, presets: PRESETS, paint: true, lockLast: true,
      info: "Arraste os pontos; arraste o meio de um trecho para curvar. Duplo clique num ponto: curva suave com alças (Bézier); de novo, volta a canto. Arraste as alças; com Alt, cada alça anda sozinha. Clique num trecho para pintura, buraco ou dividir; clique num ponto para apagar.",
      geo: () => { const C = W.profileCurves(p); const P = C.norm(p);
        return { r0: 0, r1: C.Rface, off: (u) => (P ? C.eval(P, u)[0] : 0), base: (r) => C.base(r), floor: C.back, ref: C.base, boreR: C.boreR, pcdR: C.pcdR,
          left: "centro", right: "borda", slot: (sg) => (sg.paint === "auto" || sg.paint == null ? (+p.paintFace || 0) : +sg.paint) }; },
    };
  }
  function shapeCfg(app, sh) {
    const p = app.state.params, W = root.WS.Wheel;
    if (!sh.profile) sh.profile = { pts: [{ u: 0, z: 0 }, { u: 1, z: 0 }], segs: [{ b: 0 }] };
    return {
      pr: () => sh.profile, set: (x) => { sh.profile = x; }, presets: null, paint: false, lockLast: false,
      info: "Topo da peça do ponto mais perto do centro (esquerda) ao mais longe (direita). Arraste os pontos; arraste o meio de um trecho para curvar. Duplo clique num ponto: curva suave com alças (Bézier); de novo, volta a canto. Arraste as alças; com Alt, cada alça anda sozinha. Clique num trecho para dividir.",
      geo: () => {
        const C = W.profileCurves(p), rg = W.shapeRange(p, sh) || [0, C.Rface], SP = W.shapeProfileOf(Object.assign({}, sh, { profOn: true }));
        const H = +sh.height || 0, fromEdge = sh.fromEdge && p.faceProfile === "drawn";
        return { r0: rg[0], r1: rg[1], off: (u) => (SP ? C.eval(SP, u)[0] : 0), base: (r) => (fromEdge ? C.base(r) : C.front(r)) + H, floor: null, ref: C.front,
          left: "ponta de dentro", right: "ponta de fora", slot: () => +p.paintFace || 0 };
      },
    };
  }

  function mount(box, app, hooks, cfg) {
    cfg = cfg || faceCfg(app);
    const T = (t) => (root.WS.I18n ? root.WS.I18n.t(t) : t);
    const pr = cfg.pr();
    const PRESETS = cfg.presets;
    box.innerHTML = (PRESETS ? `<div class="row"><label>Modelo</label><select class="pfPre"><option value="">—</option>${Object.keys(PRESETS).map(k => `<option value="${k}">${PRESETS[k].n}</option>`).join("")}</select></div>` : "") + `
      <div class="pfWrap" style="position:relative"><canvas class="pfCv" style="display:block;width:100%;height:160px;flex:none;border-radius:8px;background:#151518;cursor:default;touch-action:none"></canvas>
      <div class="pfTip" style="position:absolute;left:8px;top:6px;font-size:10.5px;color:var(--dim);pointer-events:none"></div><div class="pfMenu" style="display:none"></div>
      <i class="tip" style="position:absolute;right:6px;top:5px;margin:0" data-tip="${cfg.info.replace(/"/g, "&quot;")}">i</i></div>`;
    const cv = box.querySelector(".pfCv"), tip = box.querySelector(".pfTip"), menu = box.querySelector(".pfMenu");
    if (PRESETS) box.querySelector(".pfPre").onchange = (e) => {
      const k = e.target.value; if (!k) return;
      cfg.set(mk(PRESETS[k])); hooks.change(); hooks.commit(); mount(box, app, hooks, cfg);
    };
    let C, view;
    // rr(u) = raio em mm do ponto u do gráfico
    const rr = (u) => C.r0 + u * (C.r1 - C.r0);
    const geo = () => {
      C = cfg.geo();
      const w = cv.clientWidth || 280, h = 160, dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= 80; i++) { const u = i / 80, r = rr(u), f = C.base(r) + C.off(u); lo = Math.min(lo, f, C.ref(r), C.floor ? C.floor(r) : f); hi = Math.max(hi, f, C.ref(r)); }
      lo -= 3; hi += 4;
      const padL = 8, padR = 10, padT = 18, padB = 16;
      view = { w, h, dpr, R: C.r1 - C.r0, X: (u) => padL + u * (w - padL - padR), Y: (z) => padT + ((hi - z) / (hi - lo)) * (h - padT - padB),
        U: (x) => (x - padL) / (w - padL - padR), Z: (y) => hi - ((y - padT) / (h - padT - padB)) * (hi - lo) };
    };
    const off = (u) => C.off(u);
    const frontAt = (u) => C.base(rr(u)) + off(u);
    // a frente nunca passa do fundo (+ espessura mínima): o gráfico mostra a frente como ela sai
    const minAt = (u) => (C.floor ? C.floor(rr(u)) + (C.minT || 0) : -Infinity);
    const shownAt = (u) => Math.max(frontAt(u), minAt(u));
    // alças: o trecho de cada lado do ponto; a alça usada é a mesma da malha (dentro do trecho, mínimo de 10%)
    const W = root.WS.Wheel, HU = (h, du, out) => W.profileCurves(app.state.params).handleUse(h, du, out);
    const duOf = (i, out) => (out ? pr.pts[i + 1].u - pr.pts[i].u : pr.pts[i].u - pr.pts[i - 1].u);
    const holeSide = (i, out) => { const sg = pr.segs[out ? i : i - 1]; return !sg || sg.paint === "hole"; };
    const hasH = (i, out) => { const q = pr.pts[i], h = out ? q.ho : q.hi; return Array.isArray(h) && Math.abs(h[0]) + Math.abs(h[1]) > 1e-6 && !holeSide(i, out); };
    const hUse = (i, out) => HU(out ? pr.pts[i].ho : pr.pts[i].hi, duOf(i, out), out);
    // posição da alça no gráfico (a mesma soma da concavidade que o ponto leva)
    const hXY = (i, out) => { const q = pr.pts[i], h = hUse(i, out), u = q.u + h[0]; return [view.X(u), view.Y(C.base(rr(u)) + q.z + h[1])]; };
    const isCub = (i) => hasH(i, true) || hasH(i + 1, false);
    const segCurve = (i, n) => { const a = pr.pts[i], b = pr.pts[i + 1], out = []; for (let k = 0; k <= n; k++) { const u = a.u + ((b.u - a.u) * k) / n; out.push([view.X(u), view.Y(shownAt(u))]); } return out; };
    const draw = () => {
      geo();
      const ctx = cv.getContext("2d"), { w, h, dpr, X, Y } = view;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      // fundo da face (não dá para afundar além dele)
      if (C.floor) {
        ctx.beginPath(); ctx.moveTo(X(0), h);
        for (let i = 0; i <= 80; i++) { const u = i / 80; ctx.lineTo(X(u), Y(C.floor(rr(u)))); }
        ctx.lineTo(X(1), h); ctx.closePath(); ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fill();
        // trechos onde o desenho passaria do fundo: linha vermelha no limite
        let any = false; ctx.beginPath();
        for (let i = 0, on = false; i <= 160; i++) { const u = i / 160, si = pr.segs[Math.max(0, pr.pts.findIndex((q) => q.u > u) - 1)] || {};
          const lim = frontAt(u) < minAt(u) - 0.05 && si.paint !== "hole";
          if (lim) { ctx[on ? "lineTo" : "moveTo"](X(u), Y(minAt(u))); on = true; any = true; } else on = false; }
        if (any) { ctx.strokeStyle = "#ff6b5b"; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = "#ff6b5b"; ctx.font = "10px sans-serif"; ctx.fillText(T("limitado pelo fundo"), X(0) + 2, 11); }
      }
      // furo central e furação
      const ux = (r) => (r - C.r0) / (C.r1 - C.r0);
      if (C.boreR) { ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(X(0), 0, X(ux(C.boreR)) - X(0), h); }
      ctx.setLineDash([2, 3]); ctx.strokeStyle = "rgba(255,255,255,0.15)";
      if (C.pcdR) { ctx.beginPath(); ctx.moveTo(X(ux(C.pcdR)), 0); ctx.lineTo(X(ux(C.pcdR)), h); ctx.stroke(); }
      // referência: concavidade automática (roda) ou a face embaixo (peça)
      ctx.beginPath(); for (let i = 0; i <= 80; i++) { const u = i / 80; ctx[i ? "lineTo" : "moveTo"](X(u), Y(C.ref(rr(u)))); } ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.font = "10px sans-serif";
      ctx.fillText(T(C.left), X(0) + 2, h - 4); const bt = T(C.right); ctx.fillText(bt, X(1) - ctx.measureText(bt).width, h - 4);
      // trechos
      pr.segs.forEach((sg, i) => {
        const pts = segCurve(i, 24);
        ctx.beginPath(); pts.forEach(([x, y], k) => ctx[k ? "lineTo" : "moveTo"](x, y));
        if (sg.paint === "hole") { ctx.setLineDash([3, 4]); ctx.strokeStyle = "#ff6b5b"; ctx.lineWidth = 2; }
        else { const sl = C.slot(sg); ctx.strokeStyle = SLOT_CSS[sl] || SLOT_CSS[0]; ctx.lineWidth = 4; }
        ctx.lineCap = "round"; ctx.stroke(); ctx.setLineDash([]);
        if (sg.paint !== "hole") { ctx.beginPath(); pts.forEach(([x, y], k) => ctx[k ? "lineTo" : "moveTo"](x, y)); ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 0.8; ctx.stroke(); }
        if (sg.paint !== "hole" && !isCub(i)) { const a = pr.pts[i], b = pr.pts[i + 1], uk = a.u + (b.u - a.u) * (0.25 + pk(sg) / 2); ctx.beginPath(); ctx.arc(X(uk), Y(frontAt(uk)), hover && hover.seg === i ? 4 : 2.5, 0, 2 * Math.PI); ctx.fillStyle = hover && hover.seg === i ? "#fff" : "rgba(255,255,255,0.35)"; ctx.fill(); }
      });
      // alças de Bézier: linha fina do ponto até um losango
      pr.pts.forEach((q, i) => {
        for (const out of [false, true]) {
          if (!hasH(i, out)) continue;
          const [hx, hy] = hXY(i, out), x = X(q.u), y = Y(frontAt(q.u)), on = hover && hover.h && hover.h.i === i && hover.h.out === out;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(hx, hy); ctx.strokeStyle = "rgba(91,140,255,0.7)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hx, hy - 4.5); ctx.lineTo(hx + 4.5, hy); ctx.lineTo(hx, hy + 4.5); ctx.lineTo(hx - 4.5, hy); ctx.closePath();
          ctx.fillStyle = on ? "#fff" : "#5b8cff"; ctx.fill(); ctx.strokeStyle = "#151518"; ctx.lineWidth = 1; ctx.stroke();
        }
      });
      pr.pts.forEach((q, i) => {
        const x = X(q.u), y = Y(frontAt(q.u)), last = cfg.lockLast && i === pr.pts.length - 1;
        ctx.beginPath();
        if (last) ctx.rect(x - 4, y - 4, 8, 8); else ctx.arc(x, y, 5, 0, 2 * Math.PI);
        ctx.fillStyle = hover && hover.pt === i ? "#5b8cff" : "#e8e8ea"; ctx.fill();
        ctx.strokeStyle = "#151518"; ctx.lineWidth = 1.5; ctx.stroke();
      });
    };
    // trecho reto: sem arco e sem as alças das pontas dele
    const straight = (i) => { const sg = pr.segs[i]; sg.b = 0; sg.m = 0.5; delete pr.pts[i].ho; delete pr.pts[i + 1].hi; };
    // ponto suave (alças na direção dos vizinhos, 1/3 de cada trecho) <-> canto (sem alças)
    const toggleSmooth = (i) => {
      const q = pr.pts[i], n = pr.pts.length;
      if (q.hi || q.ho) { delete q.hi; delete q.ho; delete q.brk; return; }
      const A = pr.pts[Math.max(0, i - 1)], B = pr.pts[Math.min(n - 1, i + 1)];
      const s = (B.z - A.z) / Math.max(1e-6, B.u - A.u);
      if (i > 0 && !holeSide(i, false)) { const du = q.u - pr.pts[i - 1].u; q.hi = [-du / 3, Math.round((-s * du) / 3 * 100) / 100]; pr.segs[i - 1].b = 0; pr.segs[i - 1].m = 0.5; }
      if (i < n - 1 && !holeSide(i, true)) { const du = pr.pts[i + 1].u - q.u; q.ho = [du / 3, Math.round((s * du) / 3 * 100) / 100]; pr.segs[i].b = 0; pr.segs[i].m = 0.5; }
    };
    // controles (u, z) do trecho i como cúbica: alças, arco antigo convertido (exato) ou reta
    const cubicOf = (i) => {
      const a = pr.pts[i], b = pr.pts[i + 1], sg = pr.segs[i], du = b.u - a.u;
      if (isCub(i)) {
        const ho = hasH(i, true) ? hUse(i, true) : [0, 0], hi = hasH(i + 1, false) ? hUse(i + 1, false) : [0, 0];
        let x1 = a.u + ho[0], x2 = b.u + hi[0]; if (x1 > x2) x1 = x2 = (x1 + x2) / 2;
        return [[a.u, a.z], [x1, a.z + ho[1]], [x2, b.z + hi[1]], [b.u, b.z]];
      }
      const m = sg.b ? pk(sg) : 0.5, Cq = [a.u + du * m, a.z + (b.z - a.z) * m + 2 * (sg.b || 0)];
      return [[a.u, a.z], [a.u + (2 / 3) * (Cq[0] - a.u), a.z + (2 / 3) * (Cq[1] - a.z)], [b.u + (2 / 3) * (Cq[0] - b.u), b.z + (2 / 3) * (Cq[1] - b.z)], [b.u, b.z]];
    };
    // dividir no u dado sem mudar a curva: de Casteljau; o ponto novo nasce suave
    const splitAt = (i, uWant) => {
      const a = pr.pts[i], b = pr.pts[i + 1], sg = pr.segs[i], u = Math.max(a.u + 0.01, Math.min(b.u - 0.01, uWant));
      if (sg.paint === "hole" || (!sg.b && !isCub(i))) {
        pr.pts.splice(i + 1, 0, { u, z: Math.round(off(u) * 10) / 10 }); pr.segs.splice(i + 1, 0, { paint: sg.paint, b: 0 }); return;
      }
      const P = cubicOf(i), L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const X = (t) => { const s = 1 - t; return s * s * s * P[0][0] + 3 * s * s * t * P[1][0] + 3 * s * t * t * P[2][0] + t * t * t * P[3][0]; };
      let lo = 0, hi = 1; for (let k = 0; k < 50; k++) { const t = (lo + hi) / 2; if (X(t) < u) lo = t; else hi = t; }
      const t = (lo + hi) / 2, p01 = L(P[0], P[1], t), p12 = L(P[1], P[2], t), p23 = L(P[2], P[3], t), p012 = L(p01, p12, t), p123 = L(p12, p23, t), M = L(p012, p123, t);
      const r2 = (v) => Math.round(v * 100) / 100, r4 = (v) => Math.round(v * 10000) / 10000;
      // alça que sai zero (ponta sem alça) continua sem alça
      const hv = (v) => (Math.abs(v[0]) + Math.abs(v[1]) > 1e-6 ? v : undefined);
      a.ho = hv([r4(p01[0] - a.u), r2(p01[1] - a.z)]); b.hi = hv([r4(p23[0] - b.u), r2(p23[1] - b.z)]);
      if (!a.ho) delete a.ho; if (!b.hi) delete b.hi;
      const nq = { u: M[0], z: r2(M[1]), hi: [r4(p012[0] - M[0]), r2(p012[1] - M[1])], ho: [r4(p123[0] - M[0]), r2(p123[1] - M[1])] };
      sg.b = 0; sg.m = 0.5;
      pr.pts.splice(i + 1, 0, nq); pr.segs.splice(i + 1, 0, { paint: sg.paint, b: 0 });
    };
    // o que está embaixo do ponteiro
    let hover = null, drag = null;
    const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const hit = (x, y) => {
      for (let i = 0; i < pr.pts.length; i++) for (const out of [true, false]) {
        if (!hasH(i, out)) continue;
        const [hx, hy] = hXY(i, out);
        if (Math.hypot(hx - x, hy - y) < 7) return { h: { i, out } };
      }
      for (let i = 0; i < pr.pts.length; i++) { const q = pr.pts[i]; if (Math.hypot(view.X(q.u) - x, view.Y(frontAt(q.u)) - y) < 8) return { pt: i }; }
      for (let i = 0; i < pr.segs.length; i++) {
        const pts = segCurve(i, 24);
        for (let k = 0; k < pts.length - 1; k++) {
          const [ax, ay] = pts[k], [bx, by] = pts[k + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
          if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < 7) return { seg: i, u: view.U(x) };
        }
      }
      return null;
    };
    const say = (x) => {
      const u = Math.max(0, Math.min(1, view.U(x)));
      tip.textContent = `r ${rr(u).toFixed(0)} mm · z ${frontAt(u).toFixed(1)} mm`;
    };
    // o menu de um clique espera o tempo de um duplo clique: senão o 2º clique cai num botão do menu (apagava o ponto)
    let menuTimer = 0;
    const closeMenu = () => { clearTimeout(menuTimer); menu.style.display = "none"; };
    const openMenu = (x, y, items) => {
      menu.innerHTML = items.map((it, k) => it.sep ? `<div class="pfSep"></div>` : `<button data-k="${k}" class="${it.on ? "on" : ""}">${it.l}</button>`).join("");
      menu.className = "pfMenu";
      menu.style.cssText = `display:block;position:absolute;left:${Math.min(x, view.w - 150)}px;top:${Math.min(y + 8, 40)}px;z-index:5;background:#232327;border:1px solid var(--line2);border-radius:8px;padding:4px;min-width:140px;box-shadow:0 6px 18px rgba(0,0,0,.45)`;
      menu.querySelectorAll("button").forEach(b => { b.onclick = () => { closeMenu(); items[+b.dataset.k].f(); hooks.change(); hooks.commit(); draw(); }; });
    };
    cv.addEventListener("pointermove", (e) => {
      const [x, y] = pos(e);
      if (!drag) { hover = hit(x, y); cv.style.cursor = hover ? (hover.pt != null || hover.h ? "grab" : "pointer") : "default"; say(x); draw(); return; }
      if (Math.hypot(x - drag.x0, y - drag.y0) > 3) drag.moved = true;
      if (!drag.moved) return;
      if (drag.h) {
        // alça: segue o ponteiro (no mesmo trecho em u); a do outro lado gira junto (mesma reta, comprimento dela)
        const { i, out } = drag.h, q = pr.pts[i], u = view.U(x);
        const h = HU([u - q.u, view.Z(y) - C.base(rr(u)) - q.z], duOf(i, out), out);
        h[1] = Math.round(h[1] * 100) / 100; h[0] = Math.round(h[0] * 10000) / 10000;
        if (out) q.ho = h; else q.hi = h;
        if (e.altKey) q.brk = true;
        const other = !out;
        if (!q.brk && hasH(i, other)) {
          const o = hUse(i, other), k = Math.abs(o[0]) / Math.max(1e-9, Math.abs(h[0]));
          const oh = HU([-h[0] * k, -h[1] * k], duOf(i, other), other);
          oh[1] = Math.round(oh[1] * 100) / 100;
          if (other) q.ho = oh; else q.hi = oh;
        }
      } else if (drag.pt != null) {
        const i = drag.pt, q = pr.pts[i], n = pr.pts.length;
        if (i > 0 && i < n - 1) q.u = Math.max(pr.pts[i - 1].u + 0.004, Math.min(pr.pts[i + 1].u - 0.004, view.U(x)));
        if (i < n - 1 || !cfg.lockLast) q.z = Math.round((view.Z(y) - C.base(rr(q.u))) * 10) / 10;
      } else if (isCub(drag.seg)) {
        return;
      } else {
        // curvar: o ponteiro vira o pico da curva (para os lados = onde fica o pico; para cima/baixo = quanto curva)
        const i = drag.seg, a = pr.pts[i], b = pr.pts[i + 1], sv = Math.max(0.3, Math.min(0.7, (view.U(x) - a.u) / (b.u - a.u)));
        const u = a.u + (b.u - a.u) * sv, lin = a.z + (b.z - a.z) * sv;
        pr.segs[i].m = Math.round((2 * sv - 0.5) * 100) / 100;
        pr.segs[i].b = Math.round((view.Z(y) - C.base(rr(u)) - lin) * 10) / 10;
      }
      say(x); hooks.change(); draw();
    });
    cv.addEventListener("pointerdown", (e) => {
      closeMenu();
      const [x, y] = pos(e), h = hit(x, y);
      if (!h) return;
      cv.setPointerCapture(e.pointerId);
      drag = Object.assign({ x0: x, y0: y, moved: false }, h);
    });
    cv.addEventListener("pointerup", (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.moved) { hooks.commit(); return; }
      const [x, y] = pos(e);
      if (d.h) return;
      if (d.pt != null) {
        const i = d.pt;
        if (i === 0 || i === pr.pts.length - 1) return;
        menuTimer = setTimeout(() => openMenu(x, y, [{ l: T("Apagar ponto"), f: () => { pr.pts.splice(i, 1); pr.segs.splice(i, 1); } }]), 280);
      } else {
        const i = d.seg, sg = pr.segs[i];
        const items = !cfg.paint ? [] : PAINTS.map(([v, l]) => ({ l: T(l), on: String(sg.paint == null ? "auto" : sg.paint) === String(v), f: () => { sg.paint = v; if (v === "hole") sg.b = 0; } }));
        if (items.length) items.push({ sep: true });
        items.push({ l: T("Dividir aqui"), f: () => splitAt(i, d.u) });
        if (sg.b || isCub(i)) items.push({ l: T("Deixar reto"), f: () => straight(i) });
        menuTimer = setTimeout(() => openMenu(x, y, items), 280);
      }
    });
    cv.addEventListener("dblclick", (e) => {
      const [x, y] = pos(e), h = hit(x, y);
      if (!h) return;
      if (h.seg != null) straight(h.seg);
      else if (h.pt != null) toggleSmooth(h.pt);
      else return;
      closeMenu(); hooks.change(); hooks.commit(); draw();
    });
    cv.addEventListener("pointerleave", () => { if (!drag) { hover = null; tip.textContent = ""; draw(); } });
    new ResizeObserver(() => draw()).observe(cv);
    draw();
    return { redraw: draw };
  }
  root.WS = root.WS || {};
  root.WS.ProfileEd = { mount, defaultProfile, PRESETS, faceCfg, shapeCfg };
})(typeof window !== "undefined" ? window : globalThis);
