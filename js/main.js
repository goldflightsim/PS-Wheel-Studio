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
    { title: "Roda", fields: [
      { k: "wheelName", l: "Nome da roda", t: "text", ph: "ex.: Abarth 10 raios" },
      { k: "spokes", l: "Raios (repetições)", t: "num", step: 1, min: 2, max: 24 },
      { k: "aro", l: "Aro", u: "pol", t: "num", step: 0.5, min: 10, max: 26 },
      { k: "tala", l: "Tala", u: "pol", t: "num", step: 0.5, min: 4, max: 13 },
      { k: "et", l: "ET (offset)", u: "mm", t: "num", step: 1, min: -60, max: 80 },
      { k: "rimStyle", l: "Borda", t: "select", opts: [["flush", "Face até a borda (sem aba)"], ["lip", "Com aba aparente"]] },
    ], info: true },
    { title: "Face", fields: [
      { k: "faceThick", l: "Espessura dos raios", u: "mm", t: "num", step: 1, min: 6, max: 60 },
      { k: "edgeChamfer", l: "Chanfro da borda", u: "mm", t: "num", step: 0.5, min: 0, max: 6 },
      { k: "autoDish", l: "Concavidade pelo ET", t: "check" },
      { k: "dish", l: "Concavidade", u: "mm", t: "num", step: 1, min: -40, max: 120, show: (p) => !p.autoDish },
      { k: "dishCurve", l: "Curva da concavidade", t: "num", step: 0.1, min: 0.5, max: 4 },
      { k: "hubR", l: "Raio do cubo plano", u: "mm", t: "num", step: 1, min: 30, max: 160 },
    ] },
    { title: "Furação e furo central", fields: [
      { k: "lugN", l: "Parafusos", t: "num", step: 1, min: 0, max: 10 },
      { k: "pcd", l: "PCD (diâmetro)", u: "mm", t: "num", step: 0.5, min: 60, max: 220 },
      { k: "lugD", l: "Ø furo do parafuso", u: "mm", t: "num", step: 0.5, min: 0, max: 40 },
      { k: "lugChamfer", l: "Chanfro dos furos", u: "mm", t: "num", step: 0.5, min: 0, max: 10 },
      { k: "lugAngle", l: "Ângulo da furação", u: "°", t: "num", step: 1, min: -180, max: 180 },
      { k: "boreD", l: "Ø furo central", u: "mm", t: "num", step: 0.1, min: 0, max: 150 },
    ] },
    { title: "Tala (barril)", fields: [
      { k: "flangeH", l: "Altura da aba", u: "mm", t: "num", step: 0.5, min: 5, max: 40 },
      { k: "lipW", l: "Espessura da aba", u: "mm", t: "num", step: 0.5, min: 3, max: 30 },
      { k: "wall", l: "Parede", u: "mm", t: "num", step: 0.5, min: 1, max: 20 },
      { k: "wellDepth", l: "Fundo do poço", u: "mm", t: "num", step: 0.5, min: 0, max: 60 },
      { k: "wellPos", l: "Posição do poço (0 = fora)", t: "num", step: 0.05, min: 0, max: 1 },
      { k: "faceRecess", l: "Recuo da face", u: "mm", t: "num", step: 0.5, min: -50, max: 150, show: lipOnly },
    ] },
    { title: "Parafusos e calota", fields: [
      { k: "lugCovered", l: "Parafusos cobertos pela calota", t: "check" },
      { k: "boltOn", l: "Gerar parafusos", t: "check", show: (p) => !p.lugCovered },
      { k: "boltHex", l: "Sextavado (chave)", u: "mm", t: "num", step: 0.5, min: 8, max: 30, show: (p) => p.boltOn && !p.lugCovered },
      { k: "boltHeadH", l: "Altura da cabeça", u: "mm", t: "num", step: 0.5, min: 3, max: 30, show: (p) => p.boltOn && !p.lugCovered },
      { k: "boltDepth", l: "Recuo da cabeça", u: "mm", t: "num", step: 0.5, min: -10, max: 40, show: (p) => p.boltOn && !p.lugCovered },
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
    ], note: "Parafusos cobertos: sem furos nem parafusos na malha (a furação fica guardada) e a calota pode crescer por cima deles. Saem junto com a roda: parafusos no slot Bolts, calota no slot CenterCap. A cabeça do parafuso fica dentro do furo: aumente o Ø do furo do parafuso (ex.: 23 mm) para caber o sextavado." },
    { title: "Pintura (slots do Automation)", fields: [
      { k: "paintFace", l: "Superfície da face", t: "select", num: true, opts: PAINT },
      { k: "paintWalls", l: "Paredes e chanfros", t: "select", num: true, opts: PAINT },
      { k: "paintWindows", l: "Dentro das janelas", t: "select", num: true, opts: PAINT },
      { k: "paintBack", l: "Traseira da face", t: "select", num: true, opts: PAINT },
      { k: "paintEdge", l: "Borda externa da face", t: "select", num: true, opts: PAINT },
      { k: "paintBarrel", l: "Tala", t: "select", num: true, opts: PAINT },
    ], note: "Rebaixos ficam na Secundária e relevos na mesma pintura da face, a menos que a forma escolha outra. Abas da tala vão no Lip; parafusos no Bolts e a calota no CenterCap. No FBX cada slot vira um material: Primary, Secondary, Lip, Bolts, CenterCap." },
    { title: "Malha", fields: [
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

  // seções recolhíveis: clicar no título recolhe/expande; fica lembrado no navegador.
  // Chave = id da seção (shapeSec, elemSec, warnSec), senão o título dela.
  const FOLD = "ps-wheel-studio-folded";
  let folded;
  try { folded = new Set(JSON.parse(localStorage.getItem(FOLD) || "[]")); } catch (e) { folded = new Set(); }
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
    const h = e.target.closest(".sec > h3");
    if (!h) return;
    const sec = h.parentElement, k = secKey(sec);
    if (folded.has(k)) folded.delete(k); else folded.add(k);
    sec.classList.toggle("folded", folded.has(k));
    try { localStorage.setItem(FOLD, JSON.stringify([...folded])); } catch (err) { /* sem storage: só nesta sessão */ }
  });

  function buildPanel() {
    const panel = $("panel");
    panel.innerHTML = "";
    queueMicrotask(applyFolds); // depois que o painel inteiro foi montado (as duas abas)
    const p = app.state.params;
    const tabs = document.createElement("div");
    tabs.className = "tabs";
    tabs.innerHTML = `<button data-tab="props" class="${app.panelTab !== "elements" ? "on" : ""}">Roda e forma</button>
      <button data-tab="elements" class="${app.panelTab === "elements" ? "on" : ""}">Elementos (${app.state.shapes.length})</button>`;
    tabs.querySelectorAll("button").forEach(b => { b.onclick = () => { app.panelTab = b.dataset.tab; buildPanel(); }; });
    panel.appendChild(tabs);
    const addSec = (id) => { const el = document.createElement("div"); el.className = "sec"; el.id = id; panel.appendChild(el); return el; };
    if (app.panelTab === "elements") {
      addSec("elemSec"); renderElements();
      addSec("shapeSec"); renderShapeSec();
      addSec("warnSec");
      updateInfo();
      rebuildSoon();
      return;
    }
    // forma selecionada primeiro
    addSec("shapeSec");
    renderShapeSec();
    for (const sec of SECTIONS) {
      const el = document.createElement("div");
      el.className = "sec";
      el.innerHTML = `<h3>${sec.title}</h3>`;
      el.dataset.key = sec.title;
      for (const f of sec.fields) {
        if (f.show && !f.show(p)) continue;
        const row = document.createElement("div");
        row.className = "row";
        const id = "p_" + f.k;
        row.innerHTML = `<label for="${id}">${f.l}${f.u ? ` <span class="unit">(${f.u})</span>` : ""}</label>`;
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
        input.id = id;
        const read = () => (f.t === "check" ? input.checked : f.t === "text" ? input.value : f.t === "select" ? (f.num ? +input.value : input.value) : parseFloat(input.value));
        input.addEventListener("input", () => {
          const v = read();
          if (f.t === "num" && !isFinite(v)) return;
          p[f.k] = f.k === "spokes" || f.k === "clNotches" || f.k === "lugN" || f.k === "barrelSegs" || f.k === "circleSegs" ? Math.round(v) : v;
          if (f.k === "meshQuality" && Wheel.QUALITY[v]) Object.assign(p, Wheel.QUALITY[v]);
          // calota grande: ao cobrir os parafusos, a calota cresce até passar da furação
          if (f.k === "lugCovered" && v) { p.capOn = true; if (!p.capLink) p.capD = Math.max(p.capD, Math.ceil(Wheel.capCoverD(p))); }
          // Ø da calota: digitar um valor solta do furo central; ligado, acompanha o furo (e a furação)
          if (f.k === "capD") { p.capLink = false; const c = $("p_capLink"); if (c) c.checked = false; }
          else if (p.capLink) { p.capD = Wheel.capAutoD(p); const c = $("p_capD"); if (c) c.value = p.capD; }
          if (f.mesh) { p.meshQuality = "custom"; const q = $("p_meshQuality"); if (q) q.value = "custom"; }
          rebuildSoon();
        });
        input.addEventListener("change", () => {
          commit();
          if (f.t !== "num") buildPanel(); // campos que mostram/escondem outros
        });
        row.appendChild(input);
        el.appendChild(row);
      }
      if (sec.info) { const info = document.createElement("div"); info.className = "info"; info.id = "dimInfo"; el.appendChild(info); }
      if (sec.note) { const nt = document.createElement("div"); nt.className = "info"; nt.textContent = sec.note; el.appendChild(nt); }
      panel.appendChild(el);
    }
    const im = app.state.image;
    if (im) {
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
      if (editor.tool === "image" || editor.tool === "calib") panel.insertBefore(el, panel.firstChild); else panel.appendChild(el);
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
  }

  // ---------------------------------------------------------------- aba Elementos
  const KIND = (sh) => sh.type === "fill" ? ["Tampar", "#8fb8ff"] : sh.type === "hole" ? ["Furo", "#ff6b6b"] : +sh.height >= 0 ? ["Relevo", "#6fdc8c"] : ["Rebaixo", "#ffb347"];
  function renderElements() {
    const el = $("elemSec");
    if (!el) return;
    const shapes = app.state.shapes, sel = new Set(editor.selectedIds());
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const row = (sh, inGroup) => {
      const [k, col] = KIND(sh), L = Math.round(+sh.layer || 0);
      return `<div class="el-row${sel.has(sh.id) ? " on" : ""}${sh.id === editor.sel ? " main" : ""}${inGroup ? " in" : ""}" data-id="${sh.id}">
        <i style="background:${col}"></i><span class="nm">${esc(sh.name || sh.id)}</span>
        <span class="tag">${k}${sh.adv ? " · avançada" : ""}${sh.nodes.some(n => n.h != null && n.h !== "") ? " · rampa" : ""}</span>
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
    el.innerHTML = `<h3>Elementos</h3>
      ${shapes.length ? `<div class="el-list">${html}</div>` : `<div class="empty">Nenhuma forma ainda. Desenhe com a Caneta (P).</div>`}
      <div class="info">Clique seleciona · Ctrl/Shift+clique soma ou tira · clique no grupo seleciona ele inteiro. No desenho, clicar numa forma de um grupo pega o grupo todo.</div>
      <div class="btns"><button id="eGroup" ${n < 2 ? "disabled" : ""}>Agrupar (Ctrl+G)</button><button id="eUngroup" ${shapes.some(x => sel.has(x.id) && x.group) ? "" : "disabled"}>Desagrupar</button></div>
      <div class="btns"><button id="eClone" ${n ? "" : "disabled"} title="Copia tudo o que está selecionado; grupos viram um grupo novo">Clonar seleção (Ctrl+D)</button>
        <button id="eCloneOne" ${prim ? "" : "disabled"} title="Copia só a forma principal (a destacada), fora de qualquer grupo">Clonar individual (Ctrl+Shift+D)</button></div>
      <div class="btns"><button id="eAll" ${shapes.length ? "" : "disabled"}>Selecionar tudo (Ctrl+A)</button><button id="eDel" class="danger" ${n ? "" : "disabled"}>Apagar seleção (${n})</button></div>`;
    el.querySelectorAll(".el-row").forEach(r => {
      r.onclick = (e) => { editor.select(r.dataset.id, e.ctrlKey || e.shiftKey ? "toggle" : "set", false); $("c2d").focus(); };
      r.ondblclick = () => { app.panelTab = "props"; buildPanel(); };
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
        <div class="row"><label>Camada <span class="unit">(soma em todas)</span></label><span class="stepper"><button id="mLayerDn">−</button><input type="text" value="±" disabled><button id="mLayerUp">+</button></span></div>
        ${rotHtml()}
        <div class="btns"><button id="mGroup">Agrupar (Ctrl+G)</button>${grouped ? `<button id="mUngroup">Desagrupar</button>` : ""}</div>
        <div class="btns"><button id="mClone">Clonar seleção (Ctrl+D)</button><button id="mOne">Editar só "${(sh.name || sh.id).replace(/</g, "&lt;")}"</button></div>
        <div class="btns"><button id="mDel" class="danger">Apagar seleção</button></div>
        <div class="info">Arraste qualquer uma no desenho para mover todas juntas.</div>`;
      const bump = (d) => { for (const x of app.state.shapes) if (many.includes(x.id)) x.layer = Math.round(+x.layer || 0) + d; rebuildSoon(); commit(); if ($("elemSec")) renderElements(); };
      bindRot();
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
    const isFill = sh.type === "fill";
    const circ = WS.Editor.asCircle(sh.nodes);
    const ni = editor.selNode, node = ni >= 0 && (editor.selPath || 0) === 0 ? sh.nodes[ni] : null;
    const nRamp = sh.nodes.filter(n => n.h != null && n.h !== "" && isFinite(+n.h)).length;
    const rampHtml = sh.type !== "relief" || sh.adv ? "" : node
      ? `<div class="row"><label>Altura do ponto ${ni + 1} <span class="unit">(mm; vazio = da forma)</span></label><input type="number" id="sPtH" step="0.5" placeholder="${sh.height}" value="${node.h != null && node.h !== "" ? node.h : ""}"></div>
        <div class="btns"><button id="sPtClear">Usar a altura da forma</button>${nRamp ? `<button id="sRampClear">Tirar a rampa (todos)</button>` : ""}</div>`
      : `<div class="info">${nRamp ? `<b>Rampa:</b> ${nRamp} ponto(s) com altura própria; o topo é interpolado entre eles.` : `<b>Rampa:</b> clique num ponto da forma para dar uma altura só para ele; o topo inclina entre os pontos.`}</div>`;
    el.innerHTML = `<h3>Forma selecionada</h3>
      <div class="row"><label>Nome</label><input type="text" id="sName" value="${(sh.name || "").replace(/"/g, "&quot;")}"></div>
      <div class="row"><label>Tipo</label><select id="sType">
        <option value="hole" ${sh.type === "hole" ? "selected" : ""}>Furo (vazado)</option>
        <option value="relief" ${sh.type === "relief" ? "selected" : ""}>Relevo / rebaixo</option>
        <option value="fill" ${isFill ? "selected" : ""}>Tampar (devolve a face)</option></select></div>
      <div class="row"><label>Camada <span class="unit">(maior cobre as menores)</span></label><span class="stepper"><button id="sLayerDn">−</button><input type="number" id="sLayer" step="1" value="${Math.round(+sh.layer || 0)}"><button id="sLayerUp">+</button></span></div>
      ${circ ? `<div class="row"><label>Ø do círculo <span class="unit">(mm)</span></label><input type="number" id="sCircD" step="0.5" min="0.5" value="${+(2 * circ.r).toFixed(2)}"></div>
      <div class="row"><label>Centro X <span class="unit">(mm)</span></label><input type="number" id="sCircX" step="0.5" value="${+circ.cx.toFixed(2)}"></div>
      <div class="row"><label>Centro Y <span class="unit">(mm)</span></label><input type="number" id="sCircY" step="0.5" value="${+circ.cy.toFixed(2)}"></div>` : ""}
      ${isFill ? `<div class="info">Tampar: onde esta forma passa, as formas de camadas <b>abaixo</b> dela somem e a face volta ao nível de base. As bordas novas do recorte ganham o chanfro da própria forma de baixo.</div>` : ""}
      ${rampHtml}
      ${sh.type === "relief" ? `<div class="row"><label>Altura <span class="unit">(mm, + sobe, − rebaixa)</span></label><input type="number" id="sH" step="0.5" value="${sh.height}"></div>` : ""}
      ${isFill ? "" : sh.adv ? `<div class="info adv"><b>Edição avançada.</b> <span style="color:#ff6b6b">Vermelho</span> = ${sh.type === "hole" ? "o buraco" : sh.height >= 0 ? "o topo do relevo" : "o fundo da cavidade"};
        <span style="color:#ff8a3d">laranja</span> = onde o chanfro começa. O chanfro preenche o espaço entre os dois: mais largo = mais suave.
        Arraste os pontos de qualquer um dos dois contornos.</div>
        ${sh.type === "hole" ? `<div class="row"><label>Profundidade do chanfro <span class="unit">(mm)</span></label><input type="number" id="sDepth" step="0.5" min="0" value="${sh.chamferDepth == null ? (sh.chamfer || 3) : sh.chamferDepth}"></div>` : ""}
        <div class="btns"><button id="sRedrawIn">Redesenhar ${sh.type === "hole" ? "buraco" : sh.height >= 0 ? "topo" : "fundo"}</button><button id="sRedrawOut">Redesenhar borda do chanfro</button></div>
        <div class="btns"><button id="sSimple">Voltar ao simples</button></div>`
      : `<div class="row"><label>Chanfro <span class="unit">(mm)</span></label><input type="number" id="sC" step="0.5" min="0" value="${sh.chamfer}"></div>
        <div class="btns"><button id="sAdv" title="Desenhar o contorno exato onde o chanfro começa">Edição avançada do chanfro</button></div>`}
      ${sh.type === "relief" && !sh.adv ? `
      <div class="row"><label>Unir com as cópias vizinhas</label><input type="checkbox" id="sJoin" ${sh.join ? "checked" : ""}></div>` : ""}
      ${sh.type === "relief" && !sh.adv ? `<div class="row"><label>Encaixar na forma de baixo <span class="unit">(sem folga: o rebaixo/relevo de baixo cresce e engole esta peça; a altura vale a partir do fundo dele)</span></label><input type="checkbox" id="sFit" ${sh.fit ? "checked" : ""}></div>` : ""}
      ${sh.type === "relief" ? `<div class="row"><label>${sh.height < 0 ? "Fundo plano" : "Topo plano"} <span class="unit">(não acompanha o que está embaixo)</span></label><input type="checkbox" id="sFlat" ${sh.flat ? "checked" : ""}></div>` : ""}
      ${sh.type === "relief" ? `<div class="row"><label>Ajustar altura da base</label><input type="checkbox" id="sFBase" ${sh.flatBase ? "checked" : ""}></div>` : ""}
      ${sh.type === "relief" && sh.flatBase ? `<div class="row"><label>Altura da base <span class="unit">${sh.flat ? `(mm; 0 = ponto ${sh.height < 0 ? "mais baixo" : "mais alto"} embaixo, negativo afunda)` : "(mm; negativo afunda o topo inteiro, que continua acompanhando o que está embaixo)"}</span></label><input type="number" id="sFBaseH" step="0.5" value="${+sh.flatBaseH || 0}"></div>
      <div class="info" id="sFBaseInfo"></div>` : ""}
      ${isFill ? "" : `${sh.type === "relief" ? paintSel("sPaint", sh.height < 0 ? "Pintura do fundo" : "Pintura do topo", sh.paint) : ""}
        ${paintSel("sPaintW", "Pintura do chanfro / paredes", sh.paintWalls)}
        ${sh.type === "hole" ? paintSel("sPaintIn", "Pintura de dentro do furo", sh.paintInside) : ""}`}
      ${!sh.adv && !isFill ? `<div class="row"><label>Contornar parafusos</label><input type="checkbox" id="sAvoid" ${sh.avoidLugs ? "checked" : ""}></div>` : ""}
      ${sh.avoidLugs && !sh.adv ? `<div class="row"><label>Folga em volta do furo <span class="unit">(mm)</span></label><input type="number" id="sGap" step="0.5" min="0" value="${sh.lugGap == null ? 4 : sh.lugGap}"></div>` : ""}
      ${rotHtml()}
      <div class="info">${sh.nodes.length} pontos · arraste pontos e alças no desenho · [ e ] giram 1° (Shift 15°)</div>
      ${sh.group ? `<div class="info" id="sGroupInfo">No grupo <b>${String(sh.group).replace(/</g, "&lt;")}</b>. <button id="sUngroupOne" class="mini">Tirar do grupo</button></div>` : ""}
      <div class="btns"><button id="sDup">Duplicar (Ctrl+D)</button><button id="sDel" class="danger">Apagar</button></div>`;
    $("sName").oninput = (e) => { sh.name = e.target.value; saveSoon(); };
    if (circ) {
      // refaz o círculo (contorno de dentro); no modo avançado a borda do chanfro anda junto com o centro
      const setCirc = () => {
        const d = +$("sCircD").value, x = +$("sCircX").value, y = +$("sCircY").value;
        if (!(d > 0) || !isFinite(x) || !isFinite(y)) return;
        const dx = x - circ.cx, dy = y - circ.cy;
        if (sh.outerNodes) for (const n of sh.outerNodes) { n.x += dx; n.y += dy; }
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
    if ($("sPaint")) $("sPaint").onchange = (e) => { sh.paint = e.target.value === "auto" ? null : +e.target.value; rebuildSoon(); commit(); };
    if ($("sFlat")) $("sFlat").onchange = (e) => { sh.flat = e.target.checked; rebuildSoon(); commit(); renderShapeSec(); };
    if ($("sFBase")) $("sFBase").onchange = (e) => { sh.flatBase = e.target.checked; rebuildSoon(); commit(); renderShapeSec(); };
    if ($("sFBaseH")) {
      $("sFBaseH").oninput = (e) => { const v = parseFloat(e.target.value); if (isFinite(v)) { sh.flatBaseH = v; rebuildSoon(); } };
      $("sFBaseH").onchange = () => commit();
    }
    flatBaseInfo();
    if ($("sPaintW")) $("sPaintW").onchange = (e) => { sh.paintWalls = e.target.value === "auto" ? null : +e.target.value; rebuildSoon(); commit(); };
    if ($("sPaintIn")) $("sPaintIn").onchange = (e) => { sh.paintInside = e.target.value === "auto" ? null : +e.target.value; rebuildSoon(); commit(); };
    if ($("sJoin")) $("sJoin").onchange = (e) => { sh.join = e.target.checked; rebuildSoon(); commit(); };
    if ($("sFit")) $("sFit").onchange = (e) => { sh.fit = e.target.checked; rebuildSoon(); commit(); };
    if ($("sAvoid")) $("sAvoid").onchange = (e) => { sh.avoidLugs = e.target.checked; rebuildSoon(); commit(); renderShapeSec(); };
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
        Concavidade ${d.D.toFixed(1)} mm · ${d.flush ? "sem aba: a borda da face é o começo da tala" : "com aba: a face fica atrás da aba"}`;
    }
  }

  // ---------------------------------------------------------------- geração
  let timer = 0, lastRes = null;
  // desnível do que está embaixo da forma de topo plano selecionada (ajuda a escolher a altura da base)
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
    flatBaseInfo();
    showMeshes();
    app.lastOutlines = res.outlines || [];
    const f = Wheel.stats(res.face), b = Wheel.stats(res.barrel), x = Wheel.stats(res.misc);
    const closed = !f.open && !f.nonManifold && !b.open && !b.nonManifold && !x.open && !x.nonManifold;
    const fmt = (v) => v.toLocaleString(WS.I18n.locale());
    $("stats").innerHTML = `${fmt(f.tris + b.tris + x.tris)} triângulos (face ${fmt(f.tris)}, tala ${fmt(b.tris)}, parafusos/calota ${fmt(x.tris)}) · ` +
      (closed ? `<span class="ok">malha fechada, sem costuras</span>` : `<span class="bad">${f.open + b.open + x.open} bordas abertas</span>`) +
      ` · ${Math.round(performance.now() - t0)} ms` + (prev !== app.state.params ? ` · <span class="dim">prévia leve (solte para a qualidade escolhida)</span>` : "");
    editor.dirty = true;
    app.lastWarnIds = res.warnings.filter(w => !w.soft).map(w => w.id); // avisos "soft" não tracejam a forma
    const ws = $("warnSec");
    if (ws) {
      const uniq = [...new Set(res.warnings.map(w => w.text))];
      ws.innerHTML = uniq.length ? `<h3>Avisos</h3>` + uniq.map(t => `<div class="warn">⚠ ${t}</div>`).join("") : "";
      ws.style.display = uniq.length ? "" : "none";
    }
    updateInfo();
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
  const updateTabCount = () => { const b = document.querySelector('.tabs [data-tab="elements"]'); if (b) b.textContent = `Elementos (${app.state.shapes.length})`; };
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
    c.nodes.forEach(mv); if (c.outerNodes) c.outerNodes.forEach(mv);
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
    for (const s of list) for (const n of s.nodes.concat(s.outerNodes || [])) {
      [n.x, n.y] = rv(n.x - cx, n.y - cy); n.x += cx; n.y += cy;
      [n.ix, n.iy] = rv(n.ix || 0, n.iy || 0); [n.ox, n.oy] = rv(n.ox || 0, n.oy || 0);
    }
    commit(); rebuildSoon();
  };
  const rotHtml = () => `<div class="row"><label>Girar <span class="unit">(°, + anti-horário)</span></label><select id="rPivot">
      <option value="sel" ${app.rotPivot !== "wheel" ? "selected" : ""}>em volta dela</option><option value="wheel" ${app.rotPivot === "wheel" ? "selected" : ""}>em volta do centro da roda</option></select></div>
    <div class="rot"><button data-r="-15">−15</button><button data-r="-1">−1</button><button data-r="-0.1">−0,1</button>
      <input type="number" id="rDeg" step="0.5" placeholder="°"><button data-r="0.1">+0,1</button><button data-r="1">+1</button><button data-r="15">+15</button></div>`;
  const bindRot = () => {
    if (!$("rPivot")) return;
    $("rPivot").onchange = (e) => { app.rotPivot = e.target.value; };
    document.querySelectorAll(".rot [data-r]").forEach(b => { b.onclick = () => app.rotateSelection(+b.dataset.r); });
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
  app.onSelect = () => { renderShapeSec(); if ($("elemSec")) renderElements(); };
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
  $("bExportFbx").onclick = () => {
    if (!lastRes) return;
    const p = app.state.params;
    const fbx = WS.FBX.toFBX([{ mesh: lastRes.face }, { mesh: lastRes.barrel }, { mesh: lastRes.misc }].filter(q => q.mesh.tris.length), 32,
      { name: "Rim", slots: Wheel.slotsUsed(lastRes).map((n, i) => ({ name: n, color: SLOT_COLORS[i] })) });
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
  document.querySelectorAll("[data-view]").forEach(b => (b.onclick = () => viewer.view(b.dataset.view)));
  $("bWire").onclick = () => { viewer.wire = !viewer.wire; $("bWire").classList.toggle("on", viewer.wire); };
  $("bFlat").onclick = () => { viewer.flat = !viewer.flat; $("bFlat").classList.toggle("on", viewer.flat); };
  $("bPaint").onclick = () => $("bPaint").classList.toggle("on", app.togglePaint());
  $("bPaint").classList.add("on");
  window.addEventListener("resize", () => {});
  // troca de idioma: redesenha o painel e o status (números no formato do idioma)
  window.addEventListener("ws-lang", () => { buildPanel(); rebuild(); });
})();
