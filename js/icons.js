// Ícones do app: SVG próprios (traço 1,75, cantos redondos, cor = currentColor). Sem biblioteca de terceiros.
// Uso: <button data-icon="save">  -> o ícone entra antes do texto.  data-icon-only = só o ícone (o nome fica no title).
// Seções do painel: WS.Icons.uri(nome) vira máscara CSS (--ico) no título (ver main.js: applyFolds).
(function (root) {
  "use strict";
  const P = {
    new: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>',
    open: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    save: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    export: '<path d="M12 15V4M7 9l5-5 5 5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    select: '<path d="M5 3.5l13 6.2-5.6 1.9-1.9 5.6z"/><path d="M12.4 11.6l5.6 5.6"/>',
    pen: '<path d="M12 3l6 8-4 8h-4l-4-8z"/><path d="M12 3v7"/><circle cx="12" cy="11.5" r="1.5"/><path d="M9.5 21h5"/>',
    circle: '<circle cx="12" cy="12" r="8"/><path d="M12 10.5v3M10.5 12h3"/>',
    snapPoint: '<path d="M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4z"/><rect x="15.5" y="15.5" width="5" height="5" rx=".6" transform="translate(-1 -1)"/>',
    snapEdge: '<path d="M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4z"/><path d="M3 21l18-3"/>',
    snapGrid: '<path d="M6 3v6a6 6 0 0 0 12 0V3h-4v6a2 2 0 0 1-4 0V3z"/><path d="M4 17.5h.01M9 17.5h.01M14 17.5h.01M19 17.5h.01M4 21h.01M9 21h.01M14 21h.01M19 21h.01"/>',
    move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    mirrorV: '<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M9 7L4 12l5 5zM15 7l5 5-5 5z"/>',
    mirrorLine: '<path d="M12 21L12 3" stroke-dasharray="2 2.5"/><circle cx="12" cy="21" r="1.4"/><path d="M10 6L4 9l6 3zM14 6l6 3-6 3z"/>',
    mirrorH: '<path d="M3 12h18" stroke-dasharray="2 2.5"/><path d="M7 9l5-5 5 5zM7 15l5 5 5-5z"/>',
    symObj: '<path d="M12 2.5v19" stroke-dasharray="2 2.5"/><path d="M12 5C8 5 5 8.5 5.5 13c.4 3.5 3 6 6.5 6M12 5c4 0 7 3.5 6.5 8-.4 3.5-3 6-6.5 6"/><circle cx="6" cy="9" r="1.2"/><circle cx="18" cy="9" r="1.2"/>',
    svg: '<path d="M4 18c3-8 6 4 9-4s5-8 7-9"/><rect x="2.5" y="16.5" width="3" height="3" rx=".6"/><rect x="18.5" y="3.5" width="3" height="3" rx=".6"/><path d="M13 14l-4-3"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="M21 15.5l-5-5L6 20"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="2.5"/>',
    wire: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l16 9M20 7.5l-16 9M12 3v18"/>',
    facet: '<path d="M7 4h10l4 6-9 10-9-10z"/><path d="M3 10h18M9.5 4L12 10l2.5-6M12 10v10"/>',
    paint: '<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-.9 2-1.9 0-1.4-1.2-1.6-1.2-2.7 0-.9.7-1.4 1.6-1.4H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    // seções
    shape: '<path d="M4 17c2-9 10-13 16-10"/><rect x="2.5" y="15.5" width="3.5" height="3.5" rx=".8"/><rect x="18.2" y="5.2" width="3.5" height="3.5" rx=".8"/><path d="M4 17l5-5"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    warn: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.3v.2"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 9.5V3M14.4 11.2l6.2-2M13.5 14l3.8 5.3M10.5 14l-3.8 5.3M9.6 11.2l-6.2-2"/>',
    face: '<circle cx="12" cy="12" r="9"/><path d="M5 9.5c4 2 10 2 14 0"/><circle cx="12" cy="12" r="5" stroke-dasharray="2 2.4"/>',
    lugs: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="6.5" r="1.1"/><circle cx="17.2" cy="10.3" r="1.1"/><circle cx="15.2" cy="16.4" r="1.1"/><circle cx="8.8" cy="16.4" r="1.1"/><circle cx="6.8" cy="10.3" r="1.1"/>',
    barrel: '<ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13"/><path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    bolt: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="3.2"/>',
    mesh: '<path d="M12 3.5L21 20H3z"/><path d="M7.5 11.8h9M12 20l-4.5-8.2M12 20l4.5-8.2"/>',
  };
  const svg = (name, size) => P[name] ? `<svg class="ico" viewBox="0 0 24 24" width="${size || 16}" height="${size || 16}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>` : "";
  const uri = (name) => `url("data:image/svg+xml,${encodeURIComponent(svg(name, 24).replace('class="ico" ', 'xmlns="http://www.w3.org/2000/svg" ').replace("currentColor", "#000"))}")`;
  function apply(scope) {
    (scope || document).querySelectorAll("[data-icon]").forEach(el => {
      if (el.querySelector(":scope > svg.ico")) return;
      el.insertAdjacentHTML("afterbegin", svg(el.dataset.icon));
    });
  }
  // ícone de cada seção do painel (chave = id ou título, igual ao recolher)
  const SECTION = {
    shapeSec: "shape", elemSec: "layers", warnSec: "warn",
    "Roda": "wheel", "Face": "face", "Furação e furo central": "lugs", "Tala (barril)": "barrel",
    "Parafusos e calota": "bolt", "Pintura (slots do Automation)": "paint", "Malha": "mesh", "Foto de referência": "image",
  };
  root.WS = root.WS || {};
  root.WS.Icons = { svg, uri, apply, SECTION, names: Object.keys(P) };
  apply();
})(window);
