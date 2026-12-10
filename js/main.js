// Estado do app, painel de parâmetros, histórico, salvar/abrir e exportação.
(function () {
  "use strict";
  const { Wheel, Sample, MeshOut, Viewer, Editor } = window.WS;
  const STORE = "ps-wheel-studio-v1";
  const $ = (id) => document.getElementById(id);

  const app = {
    state: { params: Object.assign({}, Wheel.DEFAULTS), shapes: Sample.shapes(), image: null },
    history: [], future: [],
    lastWarnIds: [],
  };

  // ---------------------------------------------------------------- campos do painel
  const flushOnly = (p) => p.rimStyle !== "lip", lipOnly = (p) => p.rimStyle === "lip";
  const PAINT = [["0", "Primária"], ["1", "Secundária"], ["2", "Lip"]];
  const PAINT5 = PAINT.concat([["3", "Bolts"], ["4", "CenterCap"], ["5", "Misc1 (extra)"]]);
  const AUTO = [["auto", "Automática"]].concat(PAINT5);
  const paintSel = (id, label, val) => `<div class="row"><label>${label}</label><select id="${id}">${AUTO.map(([v, t]) => `<option value="${v}" ${String(val == null ? "auto" : val) === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>`;
  const isLock = (p) => p.capOn && p.capStyle === "lock";
  const SECTIONS = [
    { title: "Roda", tab: "wheel", fields: [
      { k: "size", l: "Medida", t: "combo", h: "Aro (pol) × tala (pol) e ET (offset, mm).", parts: [
        { k: "aro", t: "num", step: 0.5, min: 10, max: 26 }, "×",
        { k: "tala", t: "num", step: 0.5, min: 4, max: 13 }, "ET",
        { k: "et", t: "num", step: 1, min: -60, max: 80 }] },
      { k: "spokes", l: "Raios", h: "Quantas vezes o desenho de um raio se repete em volta da roda.", t: "num", step: 1, min: 2, max: 24 },
      { k: "rimStyle", l: "Borda", t: "select", opts: [["flush", "Face até a borda (sem aba)"], ["lip", "Face dentro do aro (com aba)"]] },
      { k: "faceRecess", l: "Recuo da face", u: "mm", t: "num", step: 1, min: -50, max: 150, show: lipOnly, h: "Quanto a face fica para dentro do aro, medido da frente da aba. Face funda e plana pede ET menor: a linha de baixo diz qual." },
    ], info: true, sum: (p) => `${p.aro}×${p.tala} ET${p.et} · ${p.spokes} ${T("raios")}` },
    { title: "Face", tab: "wheel", sum: (p) => `${p.faceThick} mm · ${T(p.faceProfile === "drawn" ? "desenhada" : "automática")}`, fields: [
      { k: "faceThick", l: "Espessura dos raios", u: "mm", t: "num", step: 1, min: 6, max: 60 },
      { k: "edgeChamfer", l: "Chanfro da borda", u: "mm", t: "num", step: 0.5, min: 0, max: 6 },
      { k: "faceProfile", l: "Formato da face", t: "select", opts: [["auto", "Automático"], ["drawn", "Desenhado"]] },
      { k: "autoDish", l: "Concavidade pelo ET", t: "check" },
      { k: "dish", l: "Concavidade", u: "mm", t: "num", step: 1, min: -40, max: 120, show: (p) => !p.autoDish },
      { k: "dishCurve", l: "Curva da concavidade", t: "num", step: 0.1, min: 0.5, max: 4 },
      { k: "hubR", l: "Raio do cubo plano", u: "mm", t: "num", step: 1, min: 30, max: 160, h: "Até esse raio a face fica plana (onde encosta no cubo); dali para fora começa a concavidade." },
    ] },
    { title: "Furação e furo central", tab: "wheel", sum: (p) => `${p.lugN}×${p.pcd} · Ø ${p.boreD}`, fields: [
      { k: "lugN", l: "Parafusos", t: "num", step: 1, min: 0, max: 10 },
      { k: "pcd", l: "PCD (diâmetro)", u: "mm", t: "num", step: 0.5, min: 60, max: 220 },
      { k: "lugD", l: "Ø furo do parafuso", u: "mm", t: "num", step: 0.5, min: 0, max: 40 },
      { k: "lugChamfer", l: "Chanfro dos furos", u: "mm", t: "num", step: 0.5, min: 0, max: 10 },
      { k: "lugAngle", l: "Ângulo da furação", u: "°", t: "num", step: 1, min: -180, max: 180 },
      { k: "boreD", l: "Ø furo central", u: "mm", t: "num", step: 0.1, min: 0, max: 150 },
    ] },
    { title: "Pintura (slots do Automation)", tab: "build", grid: true, sum: (p) => ["paintFace", "paintWalls", "paintWindows", "paintBack", "paintEdge", "paintBarrel"].map(k => `<i class="sw" style="background:${slotCss(p[k])}"></i>`).join(""), fields: [
      { k: "paintFace", l: "Superfície da face", t: "select", num: true, opts: PAINT },
      { k: "paintWalls", l: "Paredes e chanfros", t: "select", num: true, opts: PAINT },
      { k: "paintWindows", l: "Dentro das janelas", t: "select", num: true, opts: PAINT },
      { k: "paintBack", l: "Traseira da face", t: "select", num: true, opts: PAINT },
      { k: "paintEdge", l: "Borda externa da face", t: "select", num: true, opts: PAINT },
      { k: "paintBarrel", l: "Tala", t: "select", num: true, opts: PAINT },
    ], tip: "Rebaixos ficam na Secundária e relevos na mesma pintura da face, a menos que a forma escolha outra. Abas da tala vão no Lip; parafusos no Bolts e a calota no CenterCap. No FBX cada slot vira um material: Primary, Secondary, Lip, Bolts, CenterCap." },
    { title: "Tala (barril)", tab: "build", sum: (p) => `${T("aba")} ${p.flangeH} · ${T("parede")} ${p.wall} · ${T("poço")} ${p.wellDepth}`, fields: [
      { k: "flangeH", l: "Altura da aba", u: "mm", t: "num", step: 0.5, min: 5, max: 40 },
      { k: "lipW", l: "Espessura da aba", u: "mm", t: "num", step: 0.5, min: 3, max: 30 },
      { k: "wall", l: "Parede", u: "mm", t: "num", step: 0.5, min: 1, max: 20 },
      { k: "wellDepth", l: "Fundo do poço", u: "mm", t: "num", step: 0.5, min: 0, max: 60 },
      { k: "wellPos", l: "Posição do poço", h: "0 = do lado de fora, 1 = do lado de dentro.", t: "num", step: 0.05, min: 0, max: 1 },
    ] },
    { title: "Parafusos e calota", tab: "wheel", sum: (p) => [p.lugCovered ? T("parafusos cobertos") : p.boltOn ? T("parafusos") : "", !p.capOn ? T("sem calota") : p.capStyle === "lock" ? `center lock Ø ${p.capD}` : `${T("calota")} Ø ${p.capD}`].filter(Boolean).join(" · "), fields: [
      { k: "lugCovered", l: "Parafusos cobertos pela calota", t: "check", h: "Sem furos nem parafusos na malha (a furação fica guardada) e a calota pode crescer por cima deles." },
      { k: "boltOn", l: "Gerar parafusos", t: "check", show: (p) => !p.lugCovered },
      { k: "boltHex", l: "Sextavado (chave)", u: "mm", t: "num", step: 0.5, min: 8, max: 30, show: (p) => p.boltOn && !p.lugCovered },
      { k: "boltHeadH", l: "Altura da cabeça", u: "mm", t: "num", step: 0.5, min: 3, max: 30, show: (p) => p.boltOn && !p.lugCovered },
      { k: "boltDepth", l: "Recuo da cabeça", u: "mm", h: "A cabeça do parafuso fica dentro do furo: aumente o Ø do furo do parafuso (ex.: 23 mm) para caber o sextavado.", t: "num", step: 0.5, min: -10, max: 40, show: (p) => p.boltOn && !p.lugCovered },
      { k: "capOn", l: "Gerar calota central", t: "check" },
      { k: "capStyle", l: "Estilo do centro", t: "select", opts: [["cap", "Calota abaulada"], ["lock", "Center lock (decorativo)"]], show: (p) => p.capOn },
      { k: "capLink", l: "Ø ligado ao furo central", t: "check", show: (p) => p.capOn },
      { k: "capD", l: "Ø da calota / center lock", u: "mm", t: "num", step: 0.5, min: 20, max: 300, show: (p) => p.capOn },
      { k: "capDome", l: "Abaulado (calota / emblema)", u: "mm", t: "num", step: 0.5, min: 0, max: 20, show: (p) => p.capOn },
      { k: "clH", l: "Altura da porca", u: "mm", t: "num", step: 0.5, min: 2, max: 60, show: isLock },
      { k: "clNotches", l: "Entalhes na borda", t: "num", step: 1, min: 0, max: 24, show: isLock },
      { k: "clNotchW", l: "Largura do entalhe", u: "mm", t: "num", step: 0.5, min: 1, max: 40, show: (p) => isLock(p) && p.clNotches > 0 },
      { k: "clNotchD", l: "Profundidade do entalhe", u: "mm", t: "num", step: 0.5, min: 0.5, max: 30, show: (p) => isLock(p) && p.clNotches > 0 },
      { k: "clRingD", l: "Ø do anel", u: "mm", t: "num", step: 0.5, min: 10, max: 280, show: isLock },
      { k: "clRingW", l: "Largura do anel", u: "mm", t: "num", step: 0.5, min: 1, max: 40, show: isLock },
      { k: "clRingH", l: "Altura do anel", u: "mm", t: "num", step: 0.5, min: 0, max: 10, show: isLock },
      { k: "paintClNut", l: "Pintura da porca", t: "select", num: true, opts: PAINT5, show: isLock },
      { k: "paintClRing", l: "Pintura do anel", t: "select", num: true, opts: PAINT5, show: isLock },
      { k: "paintClEmblem", l: "Pintura do emblema", t: "select", num: true, opts: PAINT5, show: isLock },
    ], tip: "Saem junto com a roda: parafusos no slot Bolts, calota no slot CenterCap." },
    { title: "Malha", tab: "build", sum: (p) => T(QNAME[p.meshQuality] || p.meshQuality), cmp: ["meshQuality"], fields: [
      { k: "meshQuality", l: "Qualidade", t: "select", opts: [["high", "Alta (render)"], ["medium", "Média"], ["game", "Jogo (low poly)"], ["custom", "Personalizada"]] },
      { k: "sampleStep", l: "Passo máximo do contorno", u: "mm", t: "num", step: 0.5, min: 1, max: 40, mesh: true },
      { k: "curveTol", l: "Ângulo por segmento de curva", u: "°", t: "num", step: 1, min: 1, max: 45, mesh: true },
      { k: "curveErr", l: "Desvio máximo das curvas", u: "mm", t: "num", step: 0.05, min: 0, max: 3, mesh: true },
      { k: "cornerR", l: "Raio mínimo das pontas (chanfro avançado)", u: "mm", t: "num", step: 0.5, min: 0, max: 20 },
      { k: "circleSegs", l: "Segmentos dos furos redondos", t: "num", step: 2, min: 8, max: 96, mesh: true },
      { k: "maxEdge", l: "Aresta máxima (face)", u: "mm", t: "num", step: 1, min: 4, max: 300, mesh: true },
      { k: "barrelSegs", l: "Segmentos da tala", t: "num", step: 8, min: 24, max: 512, mesh: true },
    ] },
  ];
  void flushOnly;
  const T = (t) => WS.I18n.t(t);
  const QNAME = { high: "Alta", medium: "Média", game: "Jogo", custom: "Personalizada" };
  const slotCss = (k) => { const c = SLOT_COLORS[+k] || SLOT_COLORS[0]; return `rgb(${c.map(v => Math.round(v * 255)).join(",")})`; };
  // ⓘ: o texto de ajuda aparece ao passar o mouse (caixa única, js no fim do arquivo)
  const tipI = (t) => (t ? ` <i class="tip" data-tip="${String(t).replace(/"/g, "&quot;")}">i</i>` : "");
  // seção mudou algo do padrão? (bolinha no título)
  const changed = (sec, p) => (sec.cmp || sec.fields.flatMap(f => (f.parts ? f.parts.filter(q => q.k).map(q => q.k) : [f.k])))
    .some(k => p[k] !== undefined && JSON.stringify(p[k]) !== JSON.stringify(Wheel.DEFAULTS[k]));

  // seções recolhíveis: clicar no título recolhe/expande; fica lembrado no navegador.
  // Chave = id da seção (shapeSec, elemSec, warnSec), senão o título dela.
  const FOLD = "ps-wheel-studio-folded";
  let folded;
  try { folded = new Set(JSON.parse(localStorage.getItem(FOLD) || "[]")); } catch (e) { folded = new Set(); }
  try {
    if (!localStorage.getItem(FOLD + "-v2")) {
      ["Tala (barril)", "Pintura (slots do Automation)", "Malha"].forEach(k => folded.add(k));
      localStorage.setItem(FOLD, JSON.stringify([...folded])); localStorage.setItem(FOLD + "-v2", "1");
    }
  } catch (e) { /* sem storage */ }
  // data-key = título em português (o texto na tela pode estar traduzido)
  const secKey = (sec) => sec.id || sec.dataset.key || (sec.querySelector(":scope > h3") || {}).textContent || "";
  function applyFolds() {
    const I = window.WS.Icons;
    document.querySelectorAll("#panel > .sec").forEach(sec => {
      const k = secKey(sec);
      sec.classList.toggle("folded", folded.has(k));
      // ícone do título: máscara CSS na própria seção, então sobrevive quando o conteúdo é redesenhado
      const ic = I && I.SECTION[k];
      if (ic) sec.style.setProperty("--ico", I.uri(ic));
    });
  }
  $("panel").addEventListener("click", (e) => {
    const h = !e.target.closest(".tip") && e.target.closest(".sec > h3");
    if (!h) return;
    const sec = h.parentElement, k = secKey(sec);
    if (folded.has(k)) folded.delete(k); else folded.add(k);
    sec.classList.toggle("folded", folded.has(k));
    try { localStorage.setItem(FOLD, JSON.stringify([...folded])); } catch (err) { /* sem storage: só nesta sessão */ }
  });

  // abas: Forma (forma selecionada + lista), Roda (o que se mexe sempre), Montagem (o que se acerta uma vez por roda)
  const TABS = [["shape", "Forma"], ["wheel", "Roda"], ["build", "Montagem"]];
  function buildPanel() {
    const panel = $("panel");
    panel.innerHTML = "";
    queueMicrotask(applyFolds);
    const p = app.state.params;
    if (!TABS.some(([k]) => k === app.panelTab)) app.panelTab = "wheel";
    const hn = $("hName"); if (hn && document.activeElement !== hn) hn.value = p.wheelName || "";
    syncQuality();
    const tabs = document.createElement("div");
    tabs.className = "tabs";
    tabs.innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${app.panelTab === k ? "on" : ""}">${l}${k === "shape" ? ` <span class="cnt">${app.state.shapes.length}</span>` : ""}</button>`).join("");
    tabs.querySelectorAll("button").forEach(b => { b.onclick = () => { app.panelTab = b.dataset.tab; buildPanel(); }; });
    panel.appendChild(tabs);
    const addSec = (id) => { const el = document.createElement("div"); el.className = "sec"; el.id = id; panel.appendChild(el); return el; };
    if (app.panelTab === "shape") {
      if (app.svgBatch) { addSec("svgSec"); renderSvgSec(); }
      addSec("shapeSec"); renderShapeSec();
      addSec("elemSec"); renderElements();
    }
    for (const sec of SECTIONS) {
      if (sec.tab !== app.panelTab) continue;
      const el = document.createElement("div");
      el.className = "sec" + (sec.grid ? " grid" : "");
      el.innerHTML = `<h3><span class="ttl">${sec.title}</span>${tipI(sec.tip)}${changed(sec, p) ? `<i class="mod" title="Mudou do padrão"></i>` : ""}<span class="sum" data-notr>${sec.sum ? sec.sum(p) : ""}</span></h3>`;
      el.dataset.key = sec.title;
      const mkInput = (f) => {
        let input;
        if (f.t === "select") {
          input = document.createElement("select");
          for (const [v, txt] of f.opts) input.add(new Option(txt, v, false, String(p[f.k]) === v));
        } else {
          input = document.createElement("input");
          input.type = f.t === "check" ? "checkbox" : f.t === "text" ? "text" : "number";
          if (f.t === "check") input.checked = !!p[f.k];
          else if (f.t === "text") { input.value = p[f.k] || ""; input.placeholder = f.ph || ""; }
          else { input.step = f.step; input.min = f.min; input.max = f.max; input.value = p[f.k]; }
        }
        input.id = "p_" + f.k;
        const read = () => (f.t === "check" ? input.checked : f.t === "text" ? input.value : f.t === "select" ? (f.num ? +input.value : input.value) : parseFloat(input.value));
        input.addEventListener("input", () => {
          const v = read();
          if (f.t === "num" && !isFinite(v)) return;
          p[f.k] = f.k === "spokes" || f.k === "clNotches" || f.k === "lugN" || f.k === "barrelSegs" || f.k === "circleSegs" ? Math.round(v) : v;
          if (f.k === "meshQuality" && Wheel.QUALITY[v]) Object.assign(p, Wheel.QUALITY[v]);
          if (f.k === "lugCovered" && v) { p.capOn = true; if (!p.capLink) p.capD = Math.max(p.capD, Math.ceil(Wheel.capCoverD(p))); }
          if (f.k === "capD") { p.capLink = false; const c = $("p_capLink"); if (c) c.checked = false; }
          else if (p.capLink) { p.capD = Wheel.capAutoD(p); const c = $("p_capD"); if (c) c.value = p.capD; }
          if (f.mesh) { p.meshQuality = "custom"; const q = $("p_meshQuality"); if (q) q.value = "custom"; syncQuality(); }
          rebuildSoon();
        });
        input.addEventListener("change", () => {
          commit();
          if (f.t !== "num") buildPanel(); // campos que mostram/escondem outros
          else refreshSum();
        });
        return input;
      };
      for (const f of sec.fields) {
        if (f.show && !f.show(p)) continue;
        const row = document.createElement("div");
        row.className = "row";
        const sw = sec.grid && f.t === "select" ? `<i class="sw" style="background:${slotCss(p[f.k])}"></i>` : "";
        row.innerHTML = `<label for="p_${f.k}">${sw}${f.l}${f.u ? ` <span class="unit">(${f.u})</span>` : ""}${tipI(f.h)}</label>`;
        if (f.t === "combo") {
          const box = document.createElement("span"); box.className = "combo";
          for (const q of f.parts) {
            if (typeof q === "string") { const sp = document.createElement("span"); sp.className = "unit"; sp.textContent = q; box.appendChild(sp); }
            else box.appendChild(mkInput(q));
          }
          row.classList.add("wide"); row.appendChild(box);
        } else row.appendChild(mkInput(f));
        el.appendChild(row);
      }
      // perfil desenhado: o gráfico entra logo abaixo do seletor "Formato da face"
      if (sec.title === "Face" && p.faceProfile === "drawn") {
        const box = document.createElement("div"); box.className = "pfBox";
        const sel = el.querySelector("#p_faceProfile");
        if (sel) sel.closest(".row").after(box); else el.appendChild(box);
        WS.ProfileEd.mount(box, app, { change: () => rebuildSoon(true), commit: () => { commit(); rebuildSoon(); } });
      }
      if (sec.info) { const info = document.createElement("div"); info.className = "info"; info.id = "dimInfo"; el.appendChild(info); }
      panel.appendChild(el);
    }
    const im = app.state.image, imTool = editor.tool === "image" || editor.tool === "calib";
    if (im && (imTool || app.panelTab === "wheel")) {
      const el = document.createElement("div");
      el.className = "sec";
      el.dataset.key = "Foto de referência";
      el.innerHTML = `<h3>Foto de referência</h3>
        <div class="row"><label>Opacidade</label><input type="range" id="imOp" min="0.05" max="1" step="0.05" value="${im.opacity}"></div>
        <div class="row"><label>Calibrar por</label><select id="imTgt">
          <option value="edge"${app.calib.target === "edge" ? " selected" : ""}>Borda externa da roda</option>
          <option value="seat"${app.calib.target === "seat" ? " selected" : ""}>Assento do pneu (aro)</option>
          <option value="mm"${app.calib.target === "mm" ? " selected" : ""}>Diâmetro medido (mm)</option></select></div>
        <div class="row" id="imMmRow" style="display:${app.calib.target === "mm" ? "" : "none"}"><label>Diâmetro <span class="unit">(mm)</span></label><input type="number" id="imMm" step="0.1" value="${app.calib.mm}"></div>
        <div class="row"><button id="bCalib" class="${editor.tool === "calib" ? "active" : ""}" style="width:100%">${editor.tool === "calib" ? "Aplicar calibração (Enter)" : "Calibrar: clicar na borda da foto (C)"}</button></div>
        <div class="row"><label>Centro X <span class="unit">(mm)</span></label><input type="number" id="imX" step="0.1" value="${im.x.toFixed(2)}"></div>
        <div class="row"><label>Centro Y <span class="unit">(mm)</span></label><input type="number" id="imY" step="0.1" value="${im.y.toFixed(2)}"></div>
        <div class="row"><label>Escala <span class="unit">(%)</span></label><input type="number" id="imSc" step="0.1" value="${(im.scale / app.calib.base(im) * 100).toFixed(2)}"></div>
        <div class="row"><label>Rotação <span class="unit">(°)</span></label><input type="number" id="imRot" step="0.05" value="${im.rot}"></div>
        <div class="info">Mais preciso: <b>Calibrar</b>, clique 4 a 8 pontos espalhados na borda do aro da foto (dê zoom), Enter. A foto é centralizada e escalada sozinha. Ajuste fino: setas movem 0,5 mm, Shift+roda escala 1% (Ctrl+Shift 0,1%).</div>`;
      // com a ferramenta Imagem/Calibrar ativa, a seção da foto sobe para o topo do painel
      if (imTool) panel.insertBefore(el, panel.children[1] || null); else panel.appendChild(el);
      $("imOp").oninput = (e) => { im.opacity = +e.target.value; saveSoon(); };
      $("imSc").oninput = (e) => { const v = +e.target.value; if (v > 0) { im.scale = (v / 100) * app.calib.base(im); saveSoon(); } };
      $("imRot").oninput = (e) => { im.rot = +e.target.value; saveSoon(); };
      $("imX").oninput = (e) => { im.x = +e.target.value; saveSoon(); };
      $("imY").oninput = (e) => { im.y = +e.target.value; saveSoon(); };
      $("imTgt").onchange = (e) => { app.calib.target = e.target.value; buildPanel(); };
      $("imMm").oninput = (e) => { app.calib.mm = +e.target.value; };
      $("bCalib").onclick = () => { if (editor.tool === "calib") app.applyCalib(); else app.setTool("calib"); };
    }
    const wsec = document.createElement("div");
    wsec.className = "sec";
    wsec.id = "warnSec";
    panel.appendChild(wsec);
    updateInfo();
    if (lastRes) showWarnings(lastRes);
  }
  function syncQuality() {
    const q = app.state.params.meshQuality;
    document.querySelectorAll("[data-q]").forEach(b => b.classList.toggle("on", b.dataset.q === q));
  }
  // resumo e bolinha dos títulos sem redesenhar o painel (campos numéricos)
  function refreshSum() {
    const p = app.state.params;
    document.querySelectorAll("#panel > .sec[data-key]").forEach(el => {
      const sec = SECTIONS.find(x => x.title === el.dataset.key); if (!sec) return;
      const sm = el.querySelector(":scope > h3 .sum"); if (sm && sec.sum) sm.innerHTML = sec.sum(p);
      const h = el.querySelector(":scope > h3"), m = h.querySelector(".mod"), c = changed(sec, p);
      if (c && !m) h.querySelector(".sum").insertAdjacentHTML("beforebegin", `<i class="mod" title="Mudou do padrão"></i>`);
      if (!c && m) m.remove();
    });
  }

  // ---------------------------------------------------------------- aba Elementos
  const KIND = (sh) => sh.type === "ref" ? ["Referência", "#9aa0aa"] : sh.type === "fill" ? ["Tampar", "#8fb8ff"] : sh.type === "hole" ? ["Furo", "#ff6b6b"] : +sh.height >= 0 ? ["Relevo", "#6fdc8c"] : ["Rebaixo", "#ffb347"];
  function renderElements() {
    const el = $("elemSec");
    if (!el) return;
    const shapes = app.state.shapes, sel = new Set(editor.selectedIds());
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const row = (sh, inGroup) => {
      const [k, col] = KIND(sh), L = Math.round(+sh.layer || 0);
      return `<div class="el-row${sel.has(sh.id) ? " on" : ""}${sh.id === editor.sel ? " main" : ""}${inGroup ? " in" : ""}" data-id="${sh.id}">
        <i style="background:${col}"></i><span class="nm">${esc(sh.name || sh.id)}</span>
        <span class="tag">${k}${sh.adv ? " · avançada" : ""}${sh.nodes.some(n => n.h != null && n.h !== "") ? " · rampa" : ""}${sh.rep != null && sh.rep !== "" && sh.type !== "ref" ? `<span>${Wheel.copyCount(app.state.params, sh) === 1 ? " · única" : " · ×" + Wheel.copyCount(app.state.params, sh)}</span>` : ""}</span>
        ${L ? `<span class="layer">${L > 0 ? "+" : ""}${L}</span>` : ""}</div>`;
    };
    // grupos primeiro (cabeçalho + membros), depois as soltas, na ordem do projeto
    const groups = [], seen = new Set();
    for (const sh of shapes) if (sh.group && !seen.has(sh.group)) { seen.add(sh.group); groups.push(sh.group); }
    let html = "";
    for (const g of groups) {
      const mem = shapes.filter(sh => sh.group === g), all = mem.every(m => sel.has(m.id));
      html += `<div class="el-group${all ? " on" : ""}" data-group="${esc(g)}">▾ ${esc(g)} <span class="tag">${mem.length} formas</span></div>` + mem.map(m => row(m, true)).join("");
    }
    html += shapes.filter(sh => !sh.group).map(sh => row(sh, false)).join("");
    const n = sel.size, prim = shapes.find(x => x.id === editor.sel);
    el.innerHTML = `<h3><span class="ttl">Elementos</span>${tipI("Clique seleciona · Ctrl/Shift+clique soma ou tira · clique no grupo seleciona ele inteiro. No desenho, clicar numa forma de um grupo pega o grupo todo.")}</h3>
      ${shapes.length ? `<div class="el-list">${html}</div>` : `<div class="empty">Nenhuma forma ainda. Desenhe com a Caneta (P).</div>`}`
      + `

      <div class="btns"><button id="eGroup" ${n < 2 ? "disabled" : ""}>Agrupar (Ctrl+G)</button><button id="eUngroup" ${shapes.some(x => sel.has(x.id) && x.group) ? "" : "disabled"}>Desagrupar</button></div>
      <div class="btns"><button id="eClone" ${n ? "" : "disabled"} title="Copia tudo o que está selecionado; grupos viram um grupo novo">Clonar seleção (Ctrl+D)</button>
        <button id="eCloneOne" ${prim ? "" : "disabled"} title="Copia só a forma principal (a destacada), fora de qualquer grupo">Clonar individual (Ctrl+Shift+D)</button></div>
      <div class="btns"><button id="eAll" ${shapes.length ? "" : "disabled"}>Selecionar tudo (Ctrl+A)</button><button id="eDel" class="danger" ${n ? "" : "disabled"}>Apagar seleção (${n})</button></div>`;
    el.querySelectorAll(".el-row").forEach(r => {
      r.onclick = (e) => { editor.select(r.dataset.id, e.ctrlKey || e.shiftKey ? "toggle" : "set", false); $("c2d").focus(); };
      r.ondblclick = () => { app.panelTab = "shape"; buildPanel(); };
    });
    el.querySelectorAll(".el-group").forEach(r => {
      r.onclick = (e) => {
        const mem = shapes.filter(sh => sh.group === r.dataset.group);
        if (!mem.length) return;
        editor.select(mem[0].id, e.ctrlKey || e.shiftKey ? "toggle" : "set", true);
      };
    });
    $("eGroup").onclick = () => app.group();
    $("eUngroup").onclick = () => app.ungroup();
    $("eClone").onclick = () => app.duplicate("selection");
    $("eCloneOne").onclick = () => app.duplicate("single");
    $("eAll").onclick = () => { editor.multi = new Set(shapes.map(x => x.id)); editor.sel = shapes[0].id; app.onSelect(); };
    $("eDel").onclick = () => app.deleteSelection();
  }

  function renderShapeSec() {
    const el = $("shapeSec");
    if (!el) return;
    const sh = app.state.shapes.find(s => s.id === editor.sel);
    const many = editor.selectedIds();
    if (sh && many.length > 1) {
      const grouped = app.state.shapes.some(x => many.includes(x.id) && x.group);
      el.innerHTML = `<h3>${many.length} formas selecionadas</h3>
        <div class="row"><label>Tipo de todas</label><select id="mType"><option value="">—</option><option value="hole">Furo (vazado)</option><option value="relief">Relevo / rebaixo</option><option value="fill">Tampar (devolve a face)</option><option value="ref">Referência (não vira malha)</option></select></div>
        ${many.length === 2 ? `<div class="btns"><button id="mAdv">Juntar como chanfro avançado</button><span class="btip">${tipI("Para duas formas, uma dentro da outra: a de dentro vira o buraco (ou o topo/fundo) e a de fora vira a borda laranja onde o chanfro começa. A de fora deixa de existir como forma.")}</span></div>` : ""}
        <div class="row"><label>Camada <span class="unit">(soma em todas)</span></label><span class="stepper"><button id="mLayerDn">−</button><input type="text" value="±" disabled><button id="mLayerUp">+</button></span></div>
        ${rotHtml()}
        <div class="btns"><button id="mGroup">Agrupar (Ctrl+G)</button>${grouped ? `<button id="mUngroup">Desagrupar</button>` : ""}</div>
        <div class="btns"><button id="mClone">Clonar seleção (Ctrl+D)</button><button id="mOne">Editar só "${(sh.name || sh.id).replace(/</g, "&lt;")}"</button></div>
        <div class="btns"><button id="mDel" class="danger">Apagar seleção</button></div>
        <div class="info">Arraste qualquer uma no desenho para mover todas juntas.</div>`;
      const bump = (d) => { for (const x of app.state.shapes) if (many.includes(x.id)) x.layer = Math.round(+x.layer || 0) + d; rebuildSoon(); commit(); if ($("elemSec")) renderElements(); };
      bindRot();
      $("mType").onchange = (e) => {
        const t = e.target.value; if (!t) return;
        for (const x of app.state.shapes) if (many.includes(x.id)) { x.type = t; if (t === "relief" && !x.height) x.height = 4; if (t === "fill") { x.adv = false; if (!(+x.layer > 0)) x.layer = 1; } }
        rebuildSoon(); commit(); renderShapeSec(); if ($("elemSec")) renderElements();
      };
      if ($("mAdv")) $("mAdv").onclick = () => app.joinAdvanced(many);
      $("mLayerDn").onclick = () => bump(-1);
      $("mLayerUp").onclick = () => bump(1);
      $("mGroup").onclick = () => app.group();
      if ($("mUngroup")) $("mUngroup").onclick = () => app.ungroup();
      $("mClone").onclick = () => app.duplicate("selection");
      $("mOne").onclick = () => editor.select(sh.id, "set", false);
      $("mDel").onclick = () => app.deleteSelection();
      return;
    }
    if (!sh) {
      el.innerHTML = `<h3>Forma</h3><div class="empty">Nenhuma forma selecionada. Use a Caneta (P) para desenhar
        o contorno de um furo ou de um relevo dentro de UM raio; as outras cópias aparecem sozinhas.</div>`;
      return;
    }
    const isFill = sh.type === "fill", isRef = sh.type === "ref";
    const circ = WS.Editor.asCircle(sh.nodes);
    const ni = editor.selNode, node = ni >= 0 && (editor.selPath || 0) === 0 ? sh.nodes[ni] : null;
    const nRamp = sh.nodes.filter(n => n.h != null && n.h !== "" && isFinite(+n.h)).length;
    // valor por ponto: altura (relevo simples, ou avançado sem topo plano) ou profundidade do chanfro (furo avançado)
    const advHole = sh.adv && sh.type === "hole";
    const ptOk = sh.type === "relief" ? !(sh.adv && sh.flat) : advHole;
    const ptDef = advHole ? (sh.chamferDepth == null ? (sh.chamfer || 3) : sh.chamferDepth) : sh.height;
    const rel = sh.type === "relief", drawn = app.state.params.faceProfile === "drawn";
    const rampTip = !ptOk ? "" : advHole
      ? (nRamp ? `Rampa: ${nRamp} ponto(s) vermelho(s) com profundidade própria; o chanfro muda aos poucos entre eles.` : "Rampa: clique num ponto vermelho para dar uma profundidade só para ele (ex.: fundo perto da borda, raso perto do centro).")
      : (nRamp ? `Rampa: ${nRamp} ponto(s) com altura própria; o topo é interpolado entre eles.` : "Rampa: clique num ponto da forma para dar uma altura só para ele; o topo inclina entre os pontos.");
    const ptHtml = ptOk && node
      ? `<div class="row"><label>${advHole ? `Profundidade no ponto ${ni + 1}` : `Altura do ponto ${ni + 1}`} <span class="unit">(mm)</span>${tipI("Vazio = usa o valor da forma.")}</label><input type="number" id="sPtH" step="0.5" ${advHole ? 'min="0"' : ""} placeholder="${ptDef}" value="${node.h != null && node.h !== "" ? node.h : ""}"></div>
        <div class="btns"><button id="sPtClear">${advHole ? "Usar a profundidade da forma" : "Usar a altura da forma"}</button>${nRamp ? `<button id="sRampClear">Tirar a rampa (todos)</button>` : ""}</div>`
      : nRamp ? `<div class="btns"><button id="sRampClear">Tirar a rampa (todos)</button></div>` : "";
    // ajustes opcionais: só aparecem ligados (com ×); os desligados ficam no menu "+ Ajuste"
    const openKey = (k) => sh.id + ":" + k;
    app.openOpts = app.openOpts || new Set();
    const repN = Wheel.copyCount(app.state.params, sh);
    const repInfo = (n) => (n === 1 ? "Só onde foi desenhada." : `A cada ${+(360 / n).toFixed(1)}°, a partir da posição desenhada.`);
    const OPTS = [
      { k: "rep", l: "Repetir em menos raios", h: "Desligado, a forma se repete em todos os raios. Ligado, escolha quantas vezes ela aparece em volta da roda (1 = forma única). Ex.: 12 raios finos e 3 grossos por cima: os grossos numa camada acima, com 3.",
        ok: true, on: sh.rep != null && sh.rep !== "", set: (v) => { sh.rep = v ? 1 : null; },
        body: `<div class="row"><label>Quantas vezes</label><span class="stepper"><button id="sRepDn">−</button><input type="number" id="sRep" step="1" min="1" max="72" value="${repN}"><button id="sRepUp">+</button></span></div><div class="info" id="sRepInfo">${repInfo(repN)}</div>` },
      { k: "skip", l: "Não repetir no raio", h: "A forma se repete em todos os raios menos neste. Raio 1 = onde ela foi desenhada, contando no sentido anti-horário; os números aparecem no desenho.",
        ok: !isFill && sh.type !== "ref" && repN > 1, on: sh.skip != null && sh.skip !== "", set: (v) => { sh.skip = v ? 2 : null; },
        body: `<div class="row"><label>Raio</label><span class="stepper"><button id="sSkipDn">−</button><input type="number" id="sSkip" step="1" min="1" max="${repN}" value="${+sh.skip || 2}"><button id="sSkipUp">+</button></span></div>` },
      { k: "join", l: "Unir com as cópias vizinhas", ok: rel && !sh.adv, on: !!sh.join, set: (v) => { sh.join = v; } },
      { k: "fit", l: "Encaixar na forma de baixo", h: "Sem folga: o rebaixo/relevo de baixo cresce e engole esta peça; a altura vale a partir do fundo dele. Na faixa do chanfro de um furo, acompanha a rampa (sem a opção, segue só a curvatura da roda).", ok: rel && !sh.adv, on: !!sh.fit, set: (v) => { sh.fit = v; } },
      { k: "fromEdge", l: "Altura medida a partir da borda", h: "O topo ignora os degraus e o buraco do perfil da face e segue só a concavidade da roda. Desligado, a altura vale a partir da face embaixo.", ok: rel && !sh.flat && drawn, on: !!sh.fromEdge, set: (v) => { sh.fromEdge = v; } },
      { k: "prof", l: "Perfil próprio", h: "Curva do topo, da ponta de dentro até a de fora.", ok: rel && !sh.flat, on: !!sh.profOn, set: (v) => { sh.profOn = v; }, body: `<div class="pfBox" id="sProfBox"></div>` },
      { k: "flat", l: sh.height < 0 ? "Fundo plano" : "Topo plano", h: "Não acompanha o que está embaixo.", ok: rel, on: !!sh.flat, set: (v) => { sh.flat = v; } },
      { k: "flatBase", l: "Ajustar altura da base", ok: rel, on: !!sh.flatBase, set: (v) => { sh.flatBase = v; },
        body: `<div class="row"><label>Altura da base <span class="unit">(mm)</span>${tipI(sh.flat ? `0 = ponto ${sh.height < 0 ? "mais baixo" : "mais alto"} embaixo, negativo afunda.` : "Negativo afunda o topo inteiro, que continua acompanhando o que está embaixo.")}</label><input type="number" id="sFBaseH" step="0.5" value="${+sh.flatBaseH || 0}"></div><div class="info" id="sFBaseInfo"></div>` },
      { k: "paint", l: "Pintura própria", h: "Slots só para esta forma, no lugar da pintura automática.", ok: !isFill, on: sh.paint != null || sh.paintWalls != null || sh.paintInside != null || app.openOpts.has(openKey("paint")),
        set: (v) => { if (v) app.openOpts.add(openKey("paint")); else { app.openOpts.delete(openKey("paint")); sh.paint = null; sh.paintWalls = null; sh.paintInside = null; } },
        body: `${rel ? paintSel("sPaint", sh.height < 0 ? "Fundo" : "Topo", sh.paint) : ""}${paintSel("sPaintW", "Chanfro / paredes", sh.paintWalls)}${sh.type === "hole" ? paintSel("sPaintIn", "Dentro do furo", sh.paintInside) : ""}` },
      { k: "keepHub", l: "Preservar parafusos e cubo", h: "Recorta só o que pode: o miolo (cubo, furação e furo central) fica inteiro. As cópias da forma viram uma peça só, então dá para fazer um recorte centrado que pega quase a roda toda. Num furo, desenhe raios numa camada acima atravessando ele para segurar o centro.",
        ok: !sh.adv && !isFill, on: !!sh.keepHub, set: (v) => { sh.keepHub = v; },
        body: `<div class="row"><label>Raio preservado <span class="unit">(mm)</span>${tipI("Vazio = automático: furação + folga (num furo, mais o chanfro). O círculo verde tracejado no desenho mostra o miolo que fica.")}</label><input type="number" id="sKeepR" step="1" min="0" placeholder="${Math.round(Wheel.keepHubR(app.state.params, Object.assign({}, sh, { keepR: 0 })))}" value="${+sh.keepR > 0 ? sh.keepR : ""}"></div><div class="warn" id="sKeepWarn" style="display:none"><span>O centro ficou solto: desenhe os raios (Relevo, numa camada acima desta) atravessando o recorte, do miolo até a borda, para segurar ele.</span><button class="mini wIgn" id="sKeepIgn">Ignorar</button></div>` },
      { k: "avoid", l: "Contornar parafusos", ok: !sh.adv && !isFill, on: !!sh.avoidLugs, set: (v) => { sh.avoidLugs = v; },
        body: `<div class="row"><label>Folga em volta do furo <span class="unit">(mm)</span></label><input type="number" id="sGap" step="0.5" min="0" value="${sh.lugGap == null ? 4 : sh.lugGap}"></div>` },
    ].filter(o => o.ok && !isRef);
    const onOpts = OPTS.filter(o => o.on), offOpts = OPTS.filter(o => !o.on);
    // caixa "Ajustes": os ligados sempre à mostra (chave + campos deles); os desligados só com a caixa aberta
    const optRow = (o) => `<div class="row"><label>${o.l}${tipI(o.h)}</label><input type="checkbox" data-opt="${o.k}" ${o.on ? "checked" : ""}></div>${o.on && o.body ? `<div class="optBody">${o.body}</div>` : ""}`;
    const optOpen = !!app.optsOpen;
    const optHtml = OPTS.length ? `<div class="optBox${optOpen ? " open" : ""}">
      <button id="sOptAdd" class="optToggle"><span>Ajustes</span>${onOpts.length ? `<span class="cnt">${onOpts.length}</span>` : ""}<i class="chev"></i></button>
      ${onOpts.map(optRow).join("")}
      ${optOpen ? `${onOpts.length && offOpts.length ? `<div class="pfSep"></div>` : ""}${offOpts.map(optRow).join("")}` : ""}</div>` : "";
    el.innerHTML = `<h3><span class="ttl">Forma selecionada</span>${tipI(`${sh.nodes.length} pontos · arraste pontos e alças no desenho · [ e ] giram 1° (Shift 15°)`)}</h3>
      <div class="row"><label>Nome</label><input type="text" id="sName" value="${(sh.name || "").replace(/"/g, "&quot;")}"></div>
      <div class="row"><label>Tipo${isFill ? tipI("Tampar: onde esta forma passa, as formas de camadas abaixo dela somem e a face volta ao nível de base. As bordas novas do recorte ganham o chanfro da própria forma de baixo.") : ""}</label><select id="sType">
        <option value="hole" ${sh.type === "hole" ? "selected" : ""}>Furo (vazado)</option>
        <option value="relief" ${rel ? "selected" : ""}>Relevo / rebaixo</option>
        <option value="fill" ${isFill ? "selected" : ""}>Tampar (devolve a face)</option>
        <option value="ref" ${isRef ? "selected" : ""}>Referência (não vira malha)</option></select></div>
      <div class="row"><label>Camada${tipI("A maior cobre as menores.")}</label><span class="stepper"><button id="sLayerDn">−</button><input type="number" id="sLayer" step="1" value="${Math.round(+sh.layer || 0)}"><button id="sLayerUp">+</button></span></div>
      ${circ ? `<div class="row wide"><label>Círculo <span class="unit">(mm)</span>${tipI("Diâmetro, centro X e centro Y.")}</label><span class="combo"><span class="unit">Ø</span><input type="number" id="sCircD" step="0.5" min="0.5" value="${+(2 * circ.r).toFixed(2)}"><span class="unit">X</span><input type="number" id="sCircX" step="0.5" value="${+circ.cx.toFixed(2)}"><span class="unit">Y</span><input type="number" id="sCircY" step="0.5" value="${+circ.cy.toFixed(2)}"></span></div>` : ""}
      ${rel ? `<div class="row"><label>Altura <span class="unit">(mm)</span>${tipI("+ sobe, − rebaixa. " + rampTip)}</label><input type="number" id="sH" step="0.5" value="${sh.height}"></div>` : ""}
      ${ptHtml}
      ${isRef ? `<div class="info">Referência: só aparece no desenho (cinza, sem cópias) e não vira malha. Escolha o Tipo para ela virar furo, relevo/rebaixo ou tampar.</div>` : ""}
      ${isFill || isRef ? "" : sh.adv ? `<div class="optHd advHd"><span>Edição avançada do chanfro${tipI(`Vermelho = ${sh.type === "hole" ? "o buraco" : sh.height >= 0 ? "o topo do relevo" : "o fundo da cavidade"}; laranja = onde o chanfro começa. O chanfro preenche o espaço entre os dois: mais largo = mais suave. Arraste os pontos de qualquer um dos dois contornos.`)}</span><button id="sSimple" class="optX" title="Voltar ao simples">×</button></div>
        ${sh.type === "hole" ? `<div class="row"><label>Profundidade do chanfro <span class="unit">(mm)</span>${tipI(rampTip)}</label><input type="number" id="sDepth" step="0.5" min="0" value="${sh.chamferDepth == null ? (sh.chamfer || 3) : sh.chamferDepth}"></div>
        ${sh.subNodes ? `<div class="row"><label>Rampa extra no buraco <span class="unit">(mm)</span>${tipI("Profundidade a mais que o chanfro, na beira do buraco.")}</label><input type="number" id="sSubA" step="0.5" min="0" value="${sh.subDepth == null ? 4 : sh.subDepth}"></div>
        <div class="btns"><button id="sSubDraw">Redesenhar rampa extra</button><button id="sSubDel">Tirar rampa extra</button></div>` : `<div class="btns"><button id="sSubDraw">Desenhar rampa extra</button><span class="btip">${tipI("Rampa extra (amarelo): desenhe uma área que encoste ou passe por cima do buraco, dentro do laranja. Ali a superfície vira uma rampa que desce da linha amarela (quina viva, na altura do chanfro) até o buraco, mais fundo que o chanfro. Não precisa dar a volta no buraco.")}</span></div>`}` : ""}
        <div class="btns"><button id="sRedrawIn">Redesenhar ${sh.type === "hole" ? "buraco" : sh.height >= 0 ? "topo" : "fundo"}</button><button id="sRedrawOut">Redesenhar borda do chanfro</button></div>`
      : `<div class="row"><label>Chanfro <span class="unit">(mm)</span></label><span class="inbtn"><input type="number" id="sC" step="0.5" min="0" value="${sh.chamfer}"><button id="sAdv" class="mini" title="Edição avançada do chanfro: desenhar o contorno exato onde o chanfro começa">Avançado</button></span></div>`}
      ${optHtml}
      ${rotHtml()}
      ${sh.group ? `<div class="info" id="sGroupInfo">No grupo <b>${String(sh.group).replace(/</g, "&lt;")}</b>. <button id="sUngroupOne" class="mini">Tirar do grupo</button></div>` : ""}
      <div class="btns"><button id="sDup">Duplicar (Ctrl+D)</button><button id="sDel" class="danger">Apagar</button></div>`;
    const setOpt = (k, v) => { const o = OPTS.find(x => x.k === k); if (!o) return; o.set(v); rebuildSoon(); commit(); renderShapeSec(); };
    el.querySelectorAll(".optBox input[data-opt]").forEach(c => { c.onchange = () => setOpt(c.dataset.opt, c.checked); });
    if ($("sOptAdd")) $("sOptAdd").onclick = () => { app.optsOpen = !app.optsOpen; renderShapeSec(); };
    $("sName").oninput = (e) => { sh.name = e.target.value; saveSoon(); };
    if (circ) {
      // refaz o círculo (contorno de dentro); no modo avançado a borda do chanfro anda junto com o centro
      const setCirc = () => {
        const d = +$("sCircD").value, x = +$("sCircX").value, y = +$("sCircY").value;
        if (!(d > 0) || !isFinite(x) || !isFinite(y)) return;
        const dx = x - circ.cx, dy = y - circ.cy;
        for (const n of (sh.outerNodes || []).concat(sh.subNodes || [])) { n.x += dx; n.y += dy; }
        sh.nodes = WS.Editor.circleNodes(x, y, d / 2);
        circ.cx = x; circ.cy = y; circ.r = d / 2;
        editor.selNode = -1;
        app.onChange(false);
      };
      for (const id of ["sCircD", "sCircX", "sCircY"]) { $(id).oninput = setCirc; $(id).onchange = commit; }
    }
    $("sName").onchange = commit;
    $("sType").onchange = (e) => {
      sh.type = e.target.value;
      if (sh.type === "relief" && !sh.height) sh.height = 4;
      if (sh.type === "fill") { sh.adv = false; if (!(+sh.layer > 0)) sh.layer = 1; }
      rebuildSoon(); commit(); renderShapeSec();
    };
    const setLayer = (v) => { sh.layer = Math.round(v) || 0; $("sLayer").value = sh.layer; rebuildSoon(); commit(); };
    $("sLayer").onchange = (e) => setLayer(+e.target.value);
    $("sLayerUp").onclick = () => setLayer((+sh.layer || 0) + 1);
    $("sLayerDn").onclick = () => setLayer((+sh.layer || 0) - 1);
    if ($("sPtH")) {
      $("sPtH").oninput = (e) => { const t = e.target.value.trim(); node.h = t === "" ? null : +t; if (t !== "" && !isFinite(node.h)) return; rebuildSoon(); };
      $("sPtH").onchange = () => { commit(); renderShapeSec(); };
    }
    if ($("sPtClear")) $("sPtClear").onclick = () => { node.h = null; rebuildSoon(); commit(); renderShapeSec(); };
    if ($("sRampClear")) $("sRampClear").onclick = () => { sh.nodes.forEach(n => { n.h = null; }); rebuildSoon(); commit(); renderShapeSec(); };
    if ($("sH")) { $("sH").oninput = (e) => { const v = +e.target.value; if (isFinite(v)) { sh.height = v; rebuildSoon(); } }; $("sH").onchange = commit; }
    if ($("sC")) { $("sC").oninput = (e) => { const v = +e.target.value; if (isFinite(v) && v >= 0) { sh.chamfer = v; rebuildSoon(); } }; $("sC").onchange = commit; }
    if ($("sSubA")) { $("sSubA").oninput = (e) => { const v = +e.target.value; if (isFinite(v) && v >= 0) { sh.subDepth = v; rebuildSoon(); } }; $("sSubA").onchange = commit; }
    if ($("sDepth")) { $("sDepth").oninput = (e) => { const v = +e.target.value; if (isFinite(v) && v >= 0) { sh.chamferDepth = v; rebuildSoon(); } }; $("sDepth").onchange = commit; }
    if ($("sAdv")) $("sAdv").onclick = () => {
      sh.outerNodes = offsetNodes(sh.nodes, Math.max(4, 2 * (+sh.chamfer || 2)));
      if (sh.chamferDepth == null) sh.chamferDepth = +sh.chamfer || 3;
      sh.adv = true; sh.join = false; sh.avoidLugs = false;
      commit(); rebuildSoon(); renderShapeSec();
    };
    if ($("sSimple")) $("sSimple").onclick = () => { sh.adv = false; commit(); rebuildSoon(); renderShapeSec(); };
    const redraw = (which) => { app.penTarget = { id: sh.id, which }; app.setTool("pen"); $("c2d").focus(); };
    if ($("sRedrawIn")) $("sRedrawIn").onclick = () => redraw("inner");
    if ($("sRedrawOut")) $("sRedrawOut").onclick = () => redraw("outer");
    if ($("sSubDraw")) $("sSubDraw").onclick = () => redraw("sub");
    if ($("sSubDel")) $("sSubDel").onclick = () => { delete sh.subNodes; editor.selPath = 0; editor.selNode = -1; commit(); rebuildSoon(); renderShapeSec(); };
    if ($("sPaint")) $("sPaint").onchange = (e) => { sh.paint = e.target.value === "auto" ? null : +e.target.value; rebuildSoon(); commit(); };
    if ($("sProfBox")) WS.ProfileEd.mount($("sProfBox"), app, { change: () => rebuildSoon(true), commit: () => { commit(); rebuildSoon(); } }, WS.ProfileEd.shapeCfg(app, sh));
    if ($("sFBaseH")) {
      $("sFBaseH").oninput = (e) => { const v = parseFloat(e.target.value); if (isFinite(v)) { sh.flatBaseH = v; rebuildSoon(); } };
      $("sFBaseH").onchange = () => commit();
    }
    flatBaseInfo(); keepWarn();
    if ($("sPaintW")) $("sPaintW").onchange = (e) => { sh.paintWalls = e.target.value === "auto" ? null : +e.target.value; rebuildSoon(); commit(); };
    if ($("sPaintIn")) $("sPaintIn").onchange = (e) => { sh.paintInside = e.target.value === "auto" ? null : +e.target.value; rebuildSoon(); commit(); };
    if ($("sKeepR")) { $("sKeepR").oninput = (e) => { const t = e.target.value.trim(), v = +t; if (t === "") delete sh.keepR; else if (isFinite(v) && v >= 0) sh.keepR = v; else return; rebuildSoon(); editor.dirty = true; }; $("sKeepR").onchange = commit; }
    if ($("sRep")) {
      const setRep = (v, done) => {
        v = Math.round(v); if (!(v >= 1)) return;
        sh.rep = Math.min(72, v);
        if ($("sRep").value !== String(sh.rep) && done) $("sRep").value = sh.rep;
        $("sRepInfo").textContent = repInfo(sh.rep);
        editor.dirty = true; rebuildSoon();
        if (done) commit();
      };
      $("sRep").oninput = (e) => setRep(+e.target.value, false);
      $("sRep").onchange = (e) => setRep(+e.target.value, true);
      $("sRepDn").onclick = () => setRep((+sh.rep || 1) - 1, true);
      $("sRepUp").onclick = () => setRep((+sh.rep || 1) + 1, true);
    }
    if ($("sSkip")) {
      const setSkip = (v, done) => {
        const N = Wheel.copyCount(app.state.params, sh);
        v = Math.round(v); if (!(v >= 1)) return;
        sh.skip = ((v - 1) % N + N) % N + 1;
        if (done) $("sSkip").value = sh.skip;
        editor.dirty = true; rebuildSoon();
        if (done) commit();
      };
      $("sSkip").oninput = (e) => setSkip(+e.target.value, false);
      $("sSkip").onchange = (e) => setSkip(+e.target.value, true);
      $("sSkipDn").onclick = () => setSkip((+sh.skip || 1) - 1 || Wheel.copyCount(app.state.params, sh), true);
      $("sSkipUp").onclick = () => setSkip((+sh.skip || 1) + 1, true);
    }
    if ($("sGap")) { $("sGap").oninput = (e) => { const v = +e.target.value; if (isFinite(v) && v >= 0) { sh.lugGap = v; rebuildSoon(); } }; $("sGap").onchange = commit; }
    $("sDup").onclick = () => app.duplicate();
    $("sDel").onclick = () => app.deleteSelection();
    bindRot();
    if (sh.group && $("sGroupInfo")) $("sUngroupOne").onclick = () => { delete sh.group; commit(); refreshSel(); };
  }

  // ponto de partida da borda do chanfro: cada ponto anda "para fora" pela bissetriz dos vizinhos
  function offsetNodes(nodes, w) {
    const n = nodes.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const a = nodes[i], b = nodes[(i + 1) % n]; area += a.x * b.y - b.x * a.y; }
    const sg = area >= 0 ? 1 : -1;
    return nodes.map((c, i) => {
      const a = nodes[(i - 1 + n) % n], b = nodes[(i + 1) % n];
      const n1 = [(c.y - a.y), -(c.x - a.x)], n2 = [(b.y - c.y), -(b.x - c.x)];
      const l1 = Math.hypot(n1[0], n1[1]) || 1, l2 = Math.hypot(n2[0], n2[1]) || 1;
      let bx = n1[0] / l1 + n2[0] / l2, by = n1[1] / l1 + n2[1] / l2;
      const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
      const cosH = Math.max(0.5, bx * n1[0] / l1 + by * n1[1] / l1);
      return { x: c.x + (sg * bx * w) / cosH, y: c.y + (sg * by * w) / cosH, ix: c.ix || 0, iy: c.iy || 0, ox: c.ox || 0, oy: c.oy || 0 };
    });
  }

  function updateInfo() {
    const p = app.state.params, d = Wheel.dims(Object.assign({}, Wheel.DEFAULTS, p));
    const el = $("dimInfo");
    if (el) {
      el.innerHTML = `<b>${p.aro}" x ${p.tala}J ET${p.et}</b> · assento Ø ${(2 * d.R).toFixed(1)} mm · tala ${d.W.toFixed(1)} mm<br>
        Face Ø ${(2 * d.Rface).toFixed(1)} mm (${((2 * d.Rface) / 25.4).toFixed(2)}") · borda da aba Ø ${(2 * d.Rf / 25.4).toFixed(2)}"<br>
        Concavidade ${d.D.toFixed(1)} mm · ${d.flush ? "sem aba: a borda da face é o começo da tala" : `com aba: a face fica ${Math.round(d.recess)} mm dentro do aro`}` +
        (!d.flush && p.autoDish && d.D < -2 ? `<br>Face convexa (o centro fica à frente da borda): para ela ficar plana, use ET ${Math.round(p.et + d.D)}.` : "");
    }
  }

  // ---------------------------------------------------------------- geração
  let timer = 0, lastRes = null;
  // desnível do que está embaixo da forma de topo plano selecionada (ajuda a escolher a altura da base)
  // aviso dentro do ajuste "Preservar parafusos e cubo": furo que ainda soltaria o centro (faltam os raios).
  // "Ignorar" esconde este aviso aqui e na lista de Avisos (lembrado pelo texto do aviso)
  function keepWarn() {
    const el = $("sKeepWarn"); if (!el) return;
    const w = lastRes && lastRes.warnings.find(x => x.id === editor.sel && /centro ficou solto/.test(x.text));
    el.style.display = w && !ignored.has(w.text) ? "" : "none";
    $("sKeepIgn").onclick = () => { if (!w) return; ignored.add(w.text); saveIgnored(); rebuild(); };
  }
  function flatBaseInfo() {
    const el = $("sFBaseInfo"), sh = el && app.state.shapes.find(s => s.id === editor.sel);
    if (!el || !sh) return;
    const s = lastRes && lastRes.flatInfo && lastRes.flatInfo[sh.id];
    el.textContent = s == null ? "" : `O que está embaixo tem ${s.toFixed(1)} mm de desnível: com ${(sh.height < 0 ? s : -s).toFixed(1)} a base fica no ponto ${sh.height < 0 ? "mais alto" : "mais baixo"}.`;
  }
  // live = arrastando ponto/forma: gera em qualidade Jogo (mais leve) e a final vem ao soltar
  function rebuildSoon(live) {
    clearTimeout(timer);
    timer = setTimeout(() => rebuild(live === true), live === true ? 15 : 40);
    saveSoon();
  }
  function rebuild(live) {
    const t0 = performance.now();
    let res;
    const q = app.state.params.meshQuality;
    const prev = live && (q === "high" || q === "medium") ? Object.assign({}, app.state.params, Wheel.QUALITY.game) : app.state.params;
    try { res = Wheel.build(prev, app.state.shapes); } catch (err) {
      $("stats").innerHTML = `<span class="bad">Erro ao gerar: ${err.message}</span>`;
      console.error(err);
      return;
    }
    lastRes = res;
    flatBaseInfo(); keepWarn();
    showMeshes();
    app.lastOutlines = res.outlines || [];
    const f = Wheel.stats(res.face), b = Wheel.stats(res.barrel), x = Wheel.stats(res.misc);
    const closed = !f.open && !f.nonManifold && !b.open && !b.nonManifold && !x.open && !x.nonManifold;
    const fmt = (v) => v.toLocaleString(WS.I18n.locale());
    $("stats").innerHTML = `${fmt(f.tris + b.tris + x.tris)} triângulos (face ${fmt(f.tris)}, tala ${fmt(b.tris)}, parafusos/calota ${fmt(x.tris)}) · ` +
      (closed ? `<span class="ok">malha fechada, sem costuras</span>` : `<span class="bad">${f.open + b.open + x.open} bordas abertas</span>`) +
      ` · ${Math.round(performance.now() - t0)} ms` + (prev !== app.state.params ? ` · <span class="dim">prévia leve (solte para a qualidade escolhida)</span>` : "");
    editor.dirty = true;
    app.lastWarnIds = res.warnings.filter(w => !w.soft && !ignored.has(w.text)).map(w => w.id); // avisos "soft" não tracejam a forma
    showWarnings(res);
    updateInfo();
  }
  // avisos ignorados (botão "Ignorar" no ajuste da forma): somem da lista e a forma deixa de ficar tracejada de
  // vermelho; lembrados no navegador pelo texto do aviso. "Mostrar ignorados" traz de volta os da roda atual.
  const IGN = "ps-wheel-studio-ignored";
  let ignored;
  try { ignored = new Set(JSON.parse(localStorage.getItem(IGN) || "[]")); } catch (e) { ignored = new Set(); }
  const saveIgnored = () => { try { localStorage.setItem(IGN, JSON.stringify([...ignored].slice(-300))); } catch (e) { /* sem storage */ } };
  function showWarnings(res) {
    const ws = $("warnSec");
    if (!ws) return;
    const all = [...new Set(res.warnings.map(w => w.text))];
    const vis = all.filter(t => !ignored.has(t)), hid = all.length - vis.length;
    ws.innerHTML = all.length ? `<h3><span class="ttl">Avisos</span></h3>` + vis.map(t => `<div class="warn"><span>⚠ ${t}</span></div>`).join("")
      + (hid ? `<button id="wShow" class="mini wShow">Mostrar ignorados (${hid})</button>` : "") : "";
    ws.style.display = all.length ? "" : "none";
    if ($("wShow")) $("wShow").onclick = () => { all.forEach(t => ignored.delete(t)); saveIgnored(); rebuild(); };
  }

  // cores de prévia de cada slot (só para ver no app; no jogo a cor vem da pintura escolhida lá)
  const SLOT_COLORS = [[0.82, 0.83, 0.85], [0.11, 0.11, 0.12], [0.62, 0.64, 0.68], [0.42, 0.43, 0.45], [0.75, 0.16, 0.14], [0.86, 0.62, 0.16]];
  const SLOT_SPEC = [0.6, 0.5, 0.55, 0.45, 0.6, 0.6];
  let paintView = true;
  function showMeshes() {
    const res = lastRes;
    if (!res) return;
    const list = [];
    const parts = [[res.face, [0.80, 0.81, 0.83], 0.55], [res.barrel, [0.30, 0.31, 0.33], 0.45], [res.misc, [0.45, 0.46, 0.48], 0.5]];
    for (const [mesh, col, spec] of parts) {
      if (!mesh || !mesh.tris.length) continue;
      if (!paintView) { list.push({ mesh, color: col, spec }); continue; }
      for (const [k, sub] of MeshOut.splitByMat(mesh)) list.push({ mesh: sub, color: SLOT_COLORS[k] || col, spec: SLOT_SPEC[k] || spec });
    }
    viewer.setMeshes(list);
  }
  app.togglePaint = () => { paintView = !paintView; showMeshes(); return paintView; };

  // ---------------------------------------------------------------- histórico e persistência
  const snap = () => JSON.stringify({ params: app.state.params, shapes: app.state.shapes });
  function commit() {
    const s = snap();
    if (app.history[app.history.length - 1] !== s) { app.history.push(s); if (app.history.length > 200) app.history.shift(); app.future = []; }
    saveSoon();
  }
  function restore(s) {
    const o = JSON.parse(s);
    app.state.params = Object.assign({}, Wheel.DEFAULTS, o.params);
    app.state.shapes = o.shapes;
    if (!app.state.shapes.find(x => x.id === editor.sel)) editor.sel = null;
    buildPanel();
    rebuild();
    saveSoon();
  }
  app.undo = () => { if (app.history.length > 1) { app.future.push(app.history.pop()); restore(app.history[app.history.length - 1]); } };
  app.redo = () => { if (app.future.length) { const s = app.future.pop(); app.history.push(s); restore(s); } };

  let saveTimer = 0;
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); }
  function projectJSON(withImage) {
    const im = app.state.image;
    return {
      app: "PS Wheel Studio", version: 1,
      params: app.state.params, shapes: app.state.shapes,
      image: im && withImage ? { src: im.src, x: im.x, y: im.y, scale: im.scale, rot: im.rot, opacity: im.opacity } : null,
    };
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(projectJSON(true))); }
    catch (e) { try { localStorage.setItem(STORE, JSON.stringify(projectJSON(false))); } catch (e2) { /* sem espaço */ } }
  }
  function loadProject(o) {
    app.state.params = Object.assign({}, Wheel.DEFAULTS, o.params || {});
    // Alta / Média / Jogo: valores atuais do preset (campos novos de malha entram certos em projetos antigos)
    if (Wheel.QUALITY[app.state.params.meshQuality]) Object.assign(app.state.params, Wheel.QUALITY[app.state.params.meshQuality]);
    // projetos antigos (sem a ligação) mantêm o Ø da calota que tinham
    if (o.params && o.params.capLink === undefined) app.state.params.capLink = false;
    if (app.state.params.capLink) app.state.params.capD = Wheel.capAutoD(app.state.params);
    app.state.shapes = Array.isArray(o.shapes) ? o.shapes : [];
    app.state.image = null;
    if (o.image && o.image.src) setImage(o.image.src, o.image);
    editor.sel = null;
    app.history = []; app.future = [];
    commit();
    buildPanel();
    rebuild();
  }
  function setImage(src, t) {
    const el = new Image();
    el.onload = () => {
      if (!t) {
        // primeira vez: escala para a foto caber no diâmetro da face
        const d = Wheel.dims(Object.assign({}, Wheel.DEFAULTS, app.state.params));
        const s = (2 * Math.max(d.Rf, d.Rface) * 1.1) / Math.min(el.naturalWidth, el.naturalHeight);
        app.state.image.scale = s;
      }
      buildPanel();
      saveSoon();
    };
    app.state.image = Object.assign({ src, el, x: 0, y: 0, scale: 0.5, rot: 0, opacity: 0.6 }, t || {}, { el, src });
    el.src = src;
  }
  // nome dos arquivos: nome da roda (sem caracteres proibidos no Windows) + medida
  function fileBase() {
    const p = app.state.params;
    const nm = String(p.wheelName || "").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_").slice(0, 60);
    return `${nm || "roda"}_${p.aro}x${p.tala}_ET${p.et}`;
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------------------------------------------------------------- importar SVG
  // Cada contorno fechado vira uma forma "Referência" (cinza, não vira malha) até você escolher o Tipo dela.
  // Encaixe automático: se houver um círculo em volta de tudo, ele é o aro (centro na origem, raio = borda da face);
  // senão o desenho inteiro cabe na face. Depois dá para ajustar escala, giro e posição no quadro "SVG importado".
  const xfNodes = (nodes, f, lin) => nodes.map(n => {
    const q = f(n.x, n.y), a = lin(n.ix || 0, n.iy || 0), b = lin(n.ox || 0, n.oy || 0);
    return { x: q[0], y: q[1], ix: a[0], iy: a[1], ox: b[0], oy: b[1] };
  });
  app.importSvg = (text, fileName) => {
    let r;
    try { r = WS.SvgImport.parse(text); } catch (e) { alert(WS.I18n.t("Não consegui ler o SVG:") + " " + e.message); return; }
    if (!r.paths.length) { alert(WS.I18n.t("Nenhum contorno fechado encontrado no SVG (linhas abertas e textos não entram).")); return; }
    const G = WS.G, d = Wheel.dims(Object.assign({}, Wheel.DEFAULTS, app.state.params));
    // y do SVG desce; no app sobe
    const paths = r.paths.map(nd => nd.map(n => ({ x: n.x, y: -n.y, ix: n.ix, iy: -n.iy, ox: n.ox, oy: -n.oy })));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const polys = paths.map(nd => G.samplePath(nd, 1e9, 6));
    for (const P of polys) for (const q of P) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const W = Math.max(1e-9, x1 - x0, y1 - y0);
    // aro: contorno quase redondo que ocupa o desenho todo
    let rim = null;
    polys.forEach((P, i) => {
      let cx = 0, cy = 0; for (const q of P) { cx += q[0] / P.length; cy += q[1] / P.length; }
      const rs = P.map(q => Math.hypot(q[0] - cx, q[1] - cy)), m = rs.reduce((a, b) => a + b, 0) / rs.length;
      const dev = Math.max(...rs.map(v => Math.abs(v - m))) / m;
      if (dev < 0.02 && 2 * m > 0.9 * W && (!rim || m > rim.r)) rim = { i, cx, cy, r: m };
    });
    const c = rim ? [rim.cx, rim.cy] : [(x0 + x1) / 2, (y0 + y1) / 2], s = d.Rface / (rim ? rim.r : W / 2);
    // o círculo do aro só serve para encaixar: não vira forma
    const base = paths.filter((nd, i) => !rim || i !== rim.i).map(nd => xfNodes(nd, (x, y) => [(x - c[0]) * s, (y - c[1]) * s], (x, y) => [x * s, y * s]));
    if (!base.length) { alert(WS.I18n.t("O SVG só tinha o círculo do aro: nenhuma forma para importar.")); return; }
    const ids = [];
    const stem = String(fileName || "SVG").replace(/\.svg$/i, "");
    base.forEach((nd, i) => {
      const sh = app.newShape(JSON.parse(JSON.stringify(nd)));
      sh.type = "ref"; sh.name = `${stem} ${i + 1}`;
      ids.push(sh.id);
    });
    app.svgBatch = { ids, base, scale: 100, rot: 0, dx: 0, dy: 0, rim: !!rim, open: r.open, n: ids.length };
    editor.multi = new Set(ids); editor.sel = ids[0]; editor.selNode = -1;
    app.panelTab = "shape";
    commit(); buildPanel(); rebuildSoon(); editor.fit();
  };
  // aplica escala/giro/posição do quadro "SVG importado" sobre a posição original da importação
  const applySvgBatch = () => {
    const b = app.svgBatch; if (!b) return;
    const k = b.scale / 100, a = (b.rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
    const lin = (x, y) => [k * (x * c - y * sn), k * (x * sn + y * c)];
    b.ids.forEach((id, i) => {
      const sh = app.state.shapes.find(x => x.id === id); if (!sh) return;
      const q = xfNodes(b.base[i], (x, y) => { const v = lin(x, y); return [v[0] + b.dx, v[1] + b.dy]; }, lin);
      sh.nodes.splice(0, sh.nodes.length, ...q);
    });
  };
  // tira as cópias giradas de um mesmo contorno (um SVG da roda inteira traz todos os raios): fica a mais perto do topo
  app.svgDedupe = () => {
    const b = app.svgBatch; if (!b) return 0;
    const G = WS.G, N = app.state.params.spokes, step = (2 * Math.PI) / N;
    const d = Wheel.dims(Object.assign({}, Wheel.DEFAULTS, app.state.params));
    const list = b.ids.map(id => app.state.shapes.find(x => x.id === id)).filter(Boolean).map(sh => {
      const P = G.samplePath(sh.nodes, 2), A = G.signedArea(P);
      let cx = 0, cy = 0; for (const q of P) { cx += q[0] / P.length; cy += q[1] / P.length; }
      return { sh, A: Math.abs(A), c: [cx, cy], r: Math.hypot(cx, cy), ang: Math.atan2(cy, cx) };
    });
    const gone = new Set();
    const topness = (e) => Math.abs(Math.atan2(Math.sin(e.ang - Math.PI / 2), Math.cos(e.ang - Math.PI / 2)));
    for (const e of list) {
      if (gone.has(e.sh.id) || e.r < 0.02 * d.Rface) continue; // centrado: não tem cópia girada
      const cls = list.filter(f => !gone.has(f.sh.id) && Math.abs(f.A - e.A) <= 0.04 * Math.max(e.A, f.A) && Math.abs(f.r - e.r) <= 0.02 * d.Rface &&
        [...Array(N).keys()].some(k => { const q = G.rotate([e.c], k * step)[0]; return Math.hypot(q[0] - f.c[0], q[1] - f.c[1]) <= 0.02 * d.Rface; }));
      if (cls.length < 2) continue;
      cls.sort((p, q) => topness(p) - topness(q));
      for (const f of cls.slice(1)) gone.add(f.sh.id);
    }
    if (!gone.size) return 0;
    const keep = b.ids.map((id, i) => [id, b.base[i]]).filter(([id]) => !gone.has(id));
    b.ids = keep.map(x => x[0]); b.base = keep.map(x => x[1]);
    app.state.shapes = app.state.shapes.filter(x => !gone.has(x.id));
    editor.multi = new Set(b.ids.filter(id => app.state.shapes.some(x => x.id === id))); editor.sel = b.ids[0] || null;
    return gone.size;
  };
  function renderSvgSec() {
    const el = $("svgSec"), b = app.svgBatch;
    if (!el || !b) return;
    el.innerHTML = `<h3><span class="ttl">SVG importado</span>${tipI("Os contornos entraram como Referência (cinza): não viram malha até você escolher o Tipo de cada um. Acerte a posição aqui antes de editar os pontos.")}</h3>
      <div class="info"><span>${b.n} contorno(s) importado(s)${b.open ? ` · ${b.open} aberto(s) ignorado(s)` : ""}.</span> <span>${b.rim ? "O círculo de fora foi usado para encaixar na borda da face e apagado." : "O desenho inteiro foi encaixado na face."}</span></div>
      <div class="row"><label>Escala <span class="unit">(%)</span></label><input type="number" id="svS" step="0.5" min="1" value="${b.scale}"></div>
      <div class="row"><label>Girar <span class="unit">(°)</span></label><input type="number" id="svR" step="0.5" value="${b.rot}"></div>
      <div class="row wide"><label>Mover <span class="unit">(mm)</span></label><span class="combo"><span class="unit">X</span><input type="number" id="svX" step="0.5" value="${b.dx}"><span class="unit">Y</span><input type="number" id="svY" step="0.5" value="${b.dy}"></span></div>
      <div class="btns"><button id="svDup">Tirar raios repetidos</button><span class="btip">${tipI("Se o SVG traz a roda inteira, apaga as cópias giradas de cada contorno e deixa uma só (a mais perto do topo): o app já repete pelo número de raios.")}</span></div>
      <div class="info" id="svMsg" style="display:none"></div>
      <div class="btns"><button id="svDone">Concluir posição</button><button id="svDel" class="danger">Apagar importação</button></div>`;
    const bind = (id, k) => { $(id).oninput = (e) => { const v = parseFloat(String(e.target.value).replace(",", ".")); if (!isFinite(v) || (k === "scale" && v <= 0)) return; b[k] = v; applySvgBatch(); rebuildSoon(true); editor.dirty = true; }; $(id).onchange = () => { commit(); rebuildSoon(); }; };
    bind("svS", "scale"); bind("svR", "rot"); bind("svX", "dx"); bind("svY", "dy");
    $("svDup").onclick = () => {
      const n = app.svgDedupe();
      commit(); buildPanel(); rebuildSoon();
      const m = $("svMsg"); if (m) { m.style.display = ""; m.textContent = n ? `${n} cópia(s) girada(s) apagada(s).` : "Nenhuma cópia girada encontrada (confira o número de raios na aba Roda)."; }
    };
    $("svDone").onclick = () => { app.svgBatch = null; buildPanel(); };
    $("svDel").onclick = () => { const ids = new Set(b.ids); app.state.shapes = app.state.shapes.filter(x => !ids.has(x.id)); app.svgBatch = null; editor.select(null); commit(); buildPanel(); rebuildSoon(); };
  }
  // duas formas, uma dentro da outra → uma forma com chanfro avançado (de dentro = vermelho, de fora = laranja)
  app.joinAdvanced = (ids) => {
    const G = WS.G;
    const [a, b] = ids.map(id => app.state.shapes.find(x => x.id === id));
    if (!a || !b) return;
    const Pa = G.samplePath(a.nodes, 1), Pb = G.samplePath(b.nodes, 1);
    const inside = (P, Q) => P.every(q => G.pointInPoly(q, Q));
    const [inner, outer] = inside(Pa, Pb) ? [a, b] : inside(Pb, Pa) ? [b, a] : [null, null];
    if (!inner) { alert(WS.I18n.t("As duas formas precisam estar uma inteira dentro da outra, sem encostar.")); return; }
    if (inner.type === "ref" || inner.type === "fill") inner.type = outer.type !== "ref" && outer.type !== "fill" ? outer.type : "hole";
    if (inner.type === "relief" && !inner.height) inner.height = 4;
    inner.outerNodes = JSON.parse(JSON.stringify(outer.nodes));
    if (inner.chamferDepth == null) inner.chamferDepth = +inner.chamfer || 3;
    inner.adv = true; inner.join = false; inner.avoidLugs = false;
    app.state.shapes = app.state.shapes.filter(x => x.id !== outer.id);
    if (app.svgBatch) { const i = app.svgBatch.ids.indexOf(outer.id); if (i >= 0) { app.svgBatch.ids.splice(i, 1); app.svgBatch.base.splice(i, 1); } }
    editor.multi = new Set([inner.id]); editor.sel = inner.id; editor.selNode = -1;
    commit(); buildPanel(); rebuildSoon();
  };

  // ---------------------------------------------------------------- formas
  let nextId = 1;
  app.newShape = (nodes) => {
    const ids = new Set(app.state.shapes.map(s => s.id));
    let id;
    do { id = "f" + nextId++; } while (ids.has(id));
    const sh = { id, name: `${WS.I18n.lang === "en" ? "Shape" : "Forma"} ${nextId - 1}`, type: "hole", height: 0, chamfer: 2, nodes };
    app.state.shapes.push(sh);
    return sh;
  };
  const refreshSel = () => { rebuildSoon(); renderShapeSec(); if ($("elemSec")) renderElements(); updateTabCount(); };
  const updateTabCount = () => { const b = document.querySelector('.tabs [data-tab="shape"] .cnt'); if (b) b.textContent = app.state.shapes.length; };
  const newGroupName = () => {
    const used = new Set(app.state.shapes.map(s => s.group).filter(Boolean));
    const g = WS.I18n.lang === "en" ? "Group " : "Grupo ";
    let i = 1; while (used.has(g + i)) i++;
    return g + i;
  };
  // clona com tudo (avançada, rampa, camada, pintura...), deslocada 10 mm para aparecer ao lado
  const cloneShape = (sh, group) => {
    const c = JSON.parse(JSON.stringify(sh));
    const id = app.newShape([]).id;
    app.state.shapes.pop();
    c.id = id; c.name = (sh.name || "Forma") + (WS.I18n.lang === "en" ? " copy" : " cópia");
    const mv = (n) => { n.x += 10; n.y -= 10; };
    c.nodes.forEach(mv); if (c.outerNodes) c.outerNodes.forEach(mv); if (c.subNodes) c.subNodes.forEach(mv);
    if (group) c.group = group; else delete c.group;
    app.state.shapes.push(c);
    return c;
  };
  // mode "selection": tudo o que está selecionado (cada grupo vira um grupo novo); "single": só a principal, sem grupo
  app.duplicate = (mode) => {
    const ids = mode === "single" ? (editor.sel ? [editor.sel] : []) : editor.selectedIds();
    const src = app.state.shapes.filter(s => ids.includes(s.id));
    if (!src.length) return;
    const gmap = new Map();
    const copies = src.map(sh => cloneShape(sh, mode === "single" || !sh.group ? null : (gmap.get(sh.group) || (gmap.set(sh.group, newGroupName()), gmap.get(sh.group)))));
    editor.multi = new Set(copies.map(c => c.id)); editor.sel = copies[0].id; editor.selNode = -1;
    commit(); refreshSel();
  };
  // gira a seleção (pontos e alças; contorno avançado junto) em volta do centro dela ou do centro da roda
  app.rotPivot = "sel";
  app.rotateSelection = (deg) => {
    const ids = editor.selectedIds();
    const list = app.state.shapes.filter(s => ids.includes(s.id));
    if (!list.length || !deg) return;
    const all = list.flatMap(s => s.nodes.concat(s.outerNodes && s.adv ? s.outerNodes : []));
    let cx = 0, cy = 0;
    if (app.rotPivot !== "wheel") {
      // média dos pontos: gira junto com a forma, então +15 e depois −15 volta exatamente ao lugar
      for (const n of all) { cx += n.x / all.length; cy += n.y / all.length; }
    }
    const a = (deg * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
    const rv = (x, y) => [x * c - y * sn, x * sn + y * c];
    for (const s of list) for (const n of s.nodes.concat(s.outerNodes || [], s.subNodes || [])) {
      [n.x, n.y] = rv(n.x - cx, n.y - cy); n.x += cx; n.y += cy;
      [n.ix, n.iy] = rv(n.ix || 0, n.iy || 0); [n.ox, n.oy] = rv(n.ox || 0, n.oy || 0);
    }
    commit(); rebuildSoon();
  };
  // girar: − / + giram 1° (Shift 15°, Alt 0,1°); digitar um ângulo e Enter gira esse tanto
  const rotHtml = () => `<div class="row"><label>Girar <span class="unit">(°)</span>${tipI("− e + giram 1° (Shift 15°, Alt 0,1°). Digite um ângulo e Enter para girar esse tanto (+ = anti-horário). Teclas [ e ] também giram.")}</label><span class="stepper"><button id="rDn">−</button><input type="text" id="rDeg" placeholder="°"><button id="rUp">+</button></span></div>
    <div class="row"><label>Em volta</label><select id="rPivot">
      <option value="sel" ${app.rotPivot !== "wheel" ? "selected" : ""}>dela mesma</option><option value="wheel" ${app.rotPivot === "wheel" ? "selected" : ""}>do centro da roda</option></select></div>`;
  const bindRot = () => {
    if (!$("rPivot")) return;
    $("rPivot").onchange = (e) => { app.rotPivot = e.target.value; };
    const st = (e) => (e.shiftKey ? 15 : e.altKey ? 0.1 : 1);
    $("rDn").onclick = (e) => app.rotateSelection(-st(e));
    $("rUp").onclick = (e) => app.rotateSelection(st(e));
    $("rDeg").onkeydown = (e) => { if (e.key === "Enter") { const v = parseFloat(String(e.target.value).replace(",", ".")); if (isFinite(v)) app.rotateSelection(v); e.target.value = ""; } };
  };
  app.group = () => {
    const ids = editor.selectedIds();
    if (ids.length < 2) return;
    const g = newGroupName();
    for (const s of app.state.shapes) if (ids.includes(s.id)) s.group = g;
    commit(); refreshSel();
  };
  app.ungroup = () => {
    const ids = editor.selectedIds();
    for (const s of app.state.shapes) if (ids.includes(s.id)) delete s.group;
    commit(); refreshSel();
  };
  app.deleteSelection = () => {
    const ids = new Set(editor.selectedIds());
    if (!ids.size) return;
    app.state.shapes = app.state.shapes.filter(s => !ids.has(s.id));
    editor.select(null);
    commit(); refreshSel();
  };
  app.onChange = (isCommit) => { rebuildSoon(!isCommit); if (isCommit) { commit(); renderShapeSec(); if ($("elemSec")) renderElements(); updateTabCount(); } };
  app.onSelect = () => {
    if (editor.sel && app.panelTab !== "shape") { app.panelTab = "shape"; buildPanel(); return; }
    renderShapeSec(); if ($("elemSec")) renderElements();
  };
  app.onImage = (end) => { if (end) { buildPanel(); saveSoon(); } };
  // calibração da foto: o círculo ajustado aos pontos clicados vira o diâmetro alvo, centrado na origem
  app.calib = {
    target: "edge", mm: 450,
    // escala "100%" = a que a foto recebe ao ser carregada (diâmetro da face * 1,1 no menor lado)
    base(im) {
      const d = Wheel.dims(Object.assign({}, Wheel.DEFAULTS, app.state.params));
      return (2 * Math.max(d.Rf, d.Rface) * 1.1) / Math.max(1, Math.min(im.el.naturalWidth || 1, im.el.naturalHeight || 1));
    },
  };
  app.calibTargetMM = () => {
    const d = Wheel.dims(Object.assign({}, Wheel.DEFAULTS, app.state.params));
    return app.calib.target === "seat" ? 2 * d.R : app.calib.target === "mm" ? app.calib.mm : 2 * Math.max(d.Rf, d.Rface);
  };
  app.applyCalib = () => {
    const im = app.state.image, fit = Editor.fitCircle(editor.calib);
    if (!im || !fit) { alert(WS.I18n.t("Clique pelo menos 3 pontos na borda do aro da foto.")); return; }
    const k = app.calibTargetMM() / 2 / fit.r;
    // escala em torno do centro ajustado e leva esse centro para a origem
    im.x = (im.x - fit.cx) * k; im.y = (im.y - fit.cy) * k; im.scale *= k;
    app.setTool("image");
    buildPanel(); saveSoon();
  };
  app.setTool = (t) => {
    if (t === "calib" && !app.state.image) return;
    const was = editor.tool;
    editor.tool = t;
    if (t !== "pen") app.penTarget = null;
    if (t === "calib" && was !== "calib") editor.calib = [];
    if (t === "calib" || was === "calib" || t === "image" || was === "image") buildPanel();
    if (t !== "pen") editor.pen = null;
    document.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("active", b.dataset.tool === t));
    editor.snapHit = null;
  };

  // ---------------------------------------------------------------- início
  const viewer = new Viewer($("c3d"));
  const editor = new Editor($("c2d"), app);
  app.editor = editor; app.viewer = viewer;
  window.WS.app = app;
  if (!viewer.ok) $("stats").textContent = "WebGL indisponível neste navegador.";

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { saved = null; }
  if (saved && saved.params) loadProject(saved);
  else { commit(); buildPanel(); rebuild(); }
  app.setTool("select");
  setTimeout(() => editor.fit(), 0);

  // nome da roda (cabeçalho): vai no nome dos arquivos
  $("hName").oninput = (e) => { app.state.params.wheelName = e.target.value; saveSoon(); };
  $("hName").onchange = () => commit();
  // qualidade da malha na barra do 3D
  document.querySelectorAll("[data-q]").forEach(b => (b.onclick = () => {
    const p = app.state.params; p.meshQuality = b.dataset.q; Object.assign(p, Wheel.QUALITY[b.dataset.q]);
    commit(); buildPanel(); rebuild();
  }));
  // caixa da dica ⓘ (uma só, presa à tela: não é cortada pela rolagem do painel)
  const tipBox = document.createElement("div"); tipBox.id = "tipBox"; document.body.appendChild(tipBox);
  document.addEventListener("mouseover", (e) => {
    const t = e.target.closest && e.target.closest(".tip");
    if (!t) { tipBox.style.display = "none"; return; }
    tipBox.textContent = t.getAttribute("data-tip"); tipBox.style.display = "block";
    const rc = t.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight;
    let x = Math.min(window.innerWidth - w - 8, Math.max(8, rc.left + rc.width / 2 - w / 2)), y = rc.bottom + 6;
    if (y + h > window.innerHeight - 8) y = rc.top - h - 6;
    tipBox.style.left = x + "px"; tipBox.style.top = y + "px";
  });
  $("bNew").onclick = () => {
    if (!confirm(WS.I18n.t("Começar um projeto novo? (o atual some se não estiver salvo)"))) return;
    loadProject({ params: Wheel.DEFAULTS, shapes: [] });
  };
  $("bOpen").onclick = () => $("fOpen").click();
  $("fOpen").onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then(t => { try { loadProject(JSON.parse(t)); } catch (err) { alert(WS.I18n.t("Arquivo inválido: ") + err.message); } });
    e.target.value = "";
  };
  $("bSave").onclick = () => download(`${fileBase()}.wheel.json`, JSON.stringify(projectJSON(true), null, 1), "application/json");
  $("bExport").onclick = () => {
    if (!lastRes) return;
    const p = app.state.params;
    const obj = MeshOut.toOBJ([{ name: "face", mesh: lastRes.face }, { name: "tala", mesh: lastRes.barrel }, { name: "parafusos_calota", mesh: lastRes.misc }].filter(q => q.mesh.tris.length), 32);
    download(`${fileBase()}.obj`, obj, "text/plain");
  };
  $("bExportFbx").onclick = async () => {
    if (!lastRes) return;
    const res = lastRes;
    // miniatura 256×256 no estilo do Automation, embutida no FBX como "thumb_<arquivo>.png"
    let thumb = null;
    try { thumb = { name: `thumb_${fileBase()}.png`, png: await WS.Thumb.renderPNG([res.face, res.barrel, res.misc], 256) }; }
    catch (e) { console.warn("miniatura:", e); }
    const fbx = WS.FBX.toFBX([{ mesh: res.face }, { mesh: res.barrel }, { mesh: res.misc }].filter(q => q.mesh.tris.length), 32,
      { name: "Rim", slots: Wheel.slotsUsed(res).map((n, i) => ({ name: n, color: SLOT_COLORS[i] })), thumb });
    download(`${fileBase()}.fbx`, fbx, "application/octet-stream");
  };
  $("bImg").onclick = () => $("fImg").click();
  $("fImg").onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setImage(r.result, null); app.setTool("image"); };
    r.readAsDataURL(f);
    e.target.value = "";
  };
  $("bSvg").onclick = () => $("fSvg").click();
  $("fSvg").onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => app.importSvg(String(r.result), f.name);
    r.readAsText(f);
    e.target.value = "";
  };
  $("bImgDel").onclick = () => { app.state.image = null; buildPanel(); saveSoon(); };
  $("bUndo").onclick = () => app.undo();
  $("bRedo").onclick = () => app.redo();
  $("bFit").onclick = () => editor.fit();
  document.querySelectorAll("[data-tool]").forEach(b => (b.onclick = () => app.setTool(b.dataset.tool)));
  // ímãs (snap): liga/desliga
  document.querySelectorAll("[data-snap]").forEach(b => {
    b.classList.toggle("on", !!editor.snap[b.dataset.snap]);
    b.onclick = () => { editor.setSnap(b.dataset.snap, !editor.snap[b.dataset.snap]); b.classList.toggle("on", !!editor.snap[b.dataset.snap]); };
  });
  // simetria: caneta espelhada (V/H) e simetria no objeto selecionado
  document.querySelectorAll("[data-mirror]").forEach(b => {
    b.classList.toggle("on", !!editor.mirror[b.dataset.mirror]);
    b.onclick = () => { editor.setMirror(b.dataset.mirror, !editor.mirror[b.dataset.mirror]); document.querySelectorAll("[data-mirror]").forEach(x => x.classList.toggle("on", !!editor.mirror[x.dataset.mirror])); };
  });
  document.querySelectorAll('[data-sym="obj"]').forEach(b => (b.onclick = () => editor.toggleObjSym()));
  document.querySelectorAll("[data-view]").forEach(b => (b.onclick = () => viewer.view(b.dataset.view)));
  $("bWire").onclick = () => { viewer.wire = !viewer.wire; $("bWire").classList.toggle("on", viewer.wire); };
  $("bFlat").onclick = () => { viewer.flat = !viewer.flat; $("bFlat").classList.toggle("on", viewer.flat); };
  $("bPaint").onclick = () => $("bPaint").classList.toggle("on", app.togglePaint());
  $("bPaint").classList.add("on");
  window.addEventListener("resize", () => {});
  // troca de idioma: redesenha o painel e o status (números no formato do idioma)
  window.addEventListener("ws-lang", () => { buildPanel(); rebuild(); });
})();
