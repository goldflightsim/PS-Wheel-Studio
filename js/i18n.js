// Idioma da interface (PT / EN). O código continua escrevendo em português; aqui o texto é trocado na tela:
// - textos e atributos (title, placeholder, aria-label, data-tip) do DOM, inclusive o que o app cria depois
//   (MutationObserver), guardando o original para poder voltar ao português;
// - WS.I18n.t(texto) para o que não é DOM (canvas, alert/confirm).
// Chaves = texto em português com espaços colapsados. Texto que muda (números, nomes) vai em PAT (regex).
// Para um texto novo na interface: acrescente a tradução em EN (ou um padrão em PAT).
(function (root) {
  "use strict";
  const STORE = "ps-wheel-studio-lang";
  const EN = {
    // cabeçalho e painéis
    // painel enxuto (abas Forma / Roda / Montagem, ⓘ, + Ajuste)
    "raios": "spokes",
    "desenhada": "drawn",
    "automática": "automatic",
    "aba": "flange",
    "parede": "wall",
    "poço": "well",
    "parafusos cobertos": "covered bolts",
    "parafusos": "bolts",
    "sem calota": "no cap",
    "calota": "cap",
    "Forma": "Shape",
    "Montagem": "Build",
    "Medida": "Size",
    "Raios": "Spokes",
    "Jogo": "Game",
    "Alta": "High",
    "Personalizada": "Custom",
    "Quantas vezes o desenho de um raio se repete em volta da roda.": "How many times one spoke's drawing repeats around the wheel.",
    "Aro (pol) × tala (pol) e ET (offset, mm).": "Rim size (in) × width (in) and ET (offset, mm).",
    "Até esse raio a face fica plana (onde encosta no cubo); dali para fora começa a concavidade.": "Up to this radius the face is flat (where it sits on the hub); from there out the concavity starts.",
    "Nome da roda (vai no nome dos arquivos)": "Wheel name (used in the file names)",
    "Qualidade da malha": "Mesh quality",
    "Mudou do padrão": "Changed from default",
    "Posição do poço": "Well position",
    "0 = do lado de fora, 1 = do lado de dentro.": "0 = outer side, 1 = inner side.",
    "Saem junto com a roda: parafusos no slot Bolts, calota no slot CenterCap.": "Exported with the wheel: bolts in the Bolts slot, cap in the CenterCap slot.",
    "Sem furos nem parafusos na malha (a furação fica guardada) e a calota pode crescer por cima deles.": "No holes or bolts in the mesh (the bolt pattern is kept) and the cap can grow over them.",
    "A cabeça do parafuso fica dentro do furo: aumente o Ø do furo do parafuso (ex.: 23 mm) para caber o sextavado.": "The bolt head sits inside the hole: raise the bolt hole Ø (e.g. 23 mm) so the hex fits.",
    "Edição avançada do chanfro: desenhar o contorno exato onde o chanfro começa": "Advanced chamfer editing: draw the exact outline where the chamfer starts",
    "Avançado": "Advanced",
    "Tirar": "Remove",
    "Preservar parafusos e cubo": "Keep bolts and hub", "Ignorar": "Ignore",
    "O centro ficou solto: desenhe os raios (Relevo, numa camada acima desta) atravessando o recorte, do miolo até a borda, para segurar ele.": "The centre is floating: draw the spokes (Raised, on a layer above this one) across the cut, from the core to the edge, to hold it.",
    "Recorta só o que pode: o miolo (cubo, furação e furo central) fica inteiro. As cópias da forma viram uma peça só, então dá para fazer um recorte centrado que pega quase a roda toda. Num furo, desenhe raios numa camada acima atravessando ele para segurar o centro.": "Cuts only what it can: the core (hub, bolt pattern and centre bore) stays whole. The shape's copies become one piece, so a centred cut can take almost the whole wheel. For a hole, draw spokes on a higher layer across it to hold the centre.",
    "Vazio = automático: furação + folga (num furo, mais o chanfro). O círculo verde tracejado no desenho mostra o miolo que fica.": "Empty = automatic: bolt pattern + clearance (plus the chamfer for a hole). The dashed green circle in the drawing shows the core that stays.",
    "+ Ajuste": "+ Option", "Ajustes": "Options",
    "Pintura própria": "Own paint",
    "Slots só para esta forma, no lugar da pintura automática.": "Slots just for this shape, instead of the automatic paint.",
    "Curva do topo, da ponta de dentro até a de fora.": "Curve of the top, from the inner tip to the outer one.",
    "− e + giram 1° (Shift 15°, Alt 0,1°). Digite um ângulo e Enter para girar esse tanto (+ = anti-horário). Teclas [ e ] também giram.": "− and + rotate 1° (Shift 15°, Alt 0.1°). Type an angle and press Enter to rotate by it (+ = counter-clockwise). The [ and ] keys rotate too.",
    "Em volta": "Around",
    "dela mesma": "itself",
    "do centro da roda": "the wheel centre",
    "Girar": "Rotate",
    "A maior cobre as menores.": "Higher covers lower.",
    "Diâmetro, centro X e centro Y.": "Diameter, centre X and centre Y.",
    "Círculo": "Circle",
    "Vazio = usa o valor da forma.": "Empty = use the shape's value.",
    "Tampar: onde esta forma passa, as formas de camadas abaixo dela somem e a face volta ao nível de base. As bordas novas do recorte ganham o chanfro da própria forma de baixo.": "Cover: where this shape passes, shapes on lower layers disappear and the face returns to base level. The new cut edges get the chamfer of the shape below.",
    "Não repetir no raio": "Skip on spoke",
    "A forma se repete em todos os raios menos neste. Raio 1 = onde ela foi desenhada, contando no sentido anti-horário; os números aparecem no desenho.": "The shape repeats on every spoke except this one. Spoke 1 = where it was drawn, counting counter-clockwise; the numbers show in the drawing.",
    "Raio": "Spoke",
    "Sem folga: o rebaixo/relevo de baixo cresce e engole esta peça; a altura vale a partir do fundo dele. Na faixa do chanfro de um furo, acompanha a rampa (sem a opção, segue só a curvatura da roda).": "No gap: the pocket/raise below grows to take this piece in; the height counts from its floor. On a hole's chamfer band, it follows the ramp (without it, it follows only the wheel's curve).",
    "Altura medida a partir da borda": "Height measured from the edge",
    "O topo ignora os degraus e o buraco do perfil da face e segue só a concavidade da roda. Desligado, a altura vale a partir da face embaixo.": "The top ignores the steps and the hole of the face profile and follows only the wheel's concavity. Off, the height counts from the face underneath.",
    "Não acompanha o que está embaixo.": "Does not follow what is underneath.",
    "Ajustar altura da base": "Adjust base height",
    "Altura da base": "Base height",
    "0 = ponto mais baixo embaixo, negativo afunda.": "0 = lowest point underneath, negative sinks it.",
    "0 = ponto mais alto embaixo, negativo afunda.": "0 = highest point underneath, negative sinks it.",
    "Negativo afunda o topo inteiro, que continua acompanhando o que está embaixo.": "Negative sinks the whole top, which keeps following what is underneath.",
    "Fundo": "Bottom",
    "Topo": "Top",
    "Chanfro / paredes": "Chamfer / walls",
    "Dentro do furo": "Inside the hole",
    "Rampa extra no buraco": "Extra ramp at the hole",
    "Profundidade a mais que o chanfro, na beira do buraco.": "Depth beyond the chamfer, at the hole's edge.",
    "Rampa extra (amarelo): desenhe uma área que encoste ou passe por cima do buraco, dentro do laranja. Ali a superfície vira uma rampa que desce da linha amarela (quina viva, na altura do chanfro) até o buraco, mais fundo que o chanfro. Não precisa dar a volta no buraco.": "Extra ramp (yellow): draw an area that touches or crosses the hole, inside the orange. There the surface becomes a ramp going down from the yellow line (sharp edge, at chamfer height) to the hole, deeper than the chamfer. It does not need to go all the way around the hole.",
    "Vermelho = o buraco; laranja = onde o chanfro começa. O chanfro preenche o espaço entre os dois: mais largo = mais suave. Arraste os pontos de qualquer um dos dois contornos.": "Red = the hole; orange = where the chamfer starts. The chamfer fills the space between them: wider = smoother. Drag the points of either outline.",
    "Vermelho = o topo do relevo; laranja = onde o chanfro começa. O chanfro preenche o espaço entre os dois: mais largo = mais suave. Arraste os pontos de qualquer um dos dois contornos.": "Red = the top of the raise; orange = where the chamfer starts. The chamfer fills the space between them: wider = smoother. Drag the points of either outline.",
    "Vermelho = o fundo da cavidade; laranja = onde o chanfro começa. O chanfro preenche o espaço entre os dois: mais largo = mais suave. Arraste os pontos de qualquer um dos dois contornos.": "Red = the floor of the cavity; orange = where the chamfer starts. The chamfer fills the space between them: wider = smoother. Drag the points of either outline.",
    "Voltar ao simples": "Back to simple",
    "Rampa: clique num ponto vermelho para dar uma profundidade só para ele (ex.: fundo perto da borda, raso perto do centro).": "Ramp: click a red point to give it its own depth (e.g. deep near the edge, shallow near the centre).",
    "Rampa: clique num ponto da forma para dar uma altura só para ele; o topo inclina entre os pontos.": "Ramp: click a point of the shape to give it its own height; the top slopes between the points.",
    "+ sobe, − rebaixa. Rampa: clique num ponto da forma para dar uma altura só para ele; o topo inclina entre os pontos.": "+ raises, − sinks. Ramp: click a point of the shape to give it its own height; the top slopes between the points.",
    "Clique seleciona · Ctrl/Shift+clique soma ou tira · clique no grupo seleciona ele inteiro. No desenho, clicar numa forma de um grupo pega o grupo todo.": "Click selects · Ctrl/Shift+click adds or removes · click a group to select all of it. In the drawing, clicking a shape of a group picks the whole group.",
    "Nome da roda": "Wheel name",
    "Começar do zero": "Start from scratch", "Novo": "New", "Abrir": "Open", "Salvar": "Save",
    "Abrir projeto .wheel.json": "Open project .wheel.json", "Salvar projeto .wheel.json": "Save project .wheel.json",
    "Exportar OBJ (metros) para o Blender": "Export OBJ (metres) for Blender", "Exportar FBX": "Export FBX",
    "Exportar FBX (cm, Y para cima) para o Automation / Unreal": "Export FBX (cm, Y up) for Automation / Unreal",
    "Selecionar": "Select", "Caneta": "Pen", "Ímã nos pontos (das formas, cópias, centro e parafusos)": "Snap to points (shapes, copies, centre and lugs)", "Ímã nos pontos": "Snap to points", "Ímã nas bordas das formas": "Snap to shape edges", "Ímã nas bordas": "Snap to edges", "Ímã na grade (Alt segura os ímãs desligados)": "Snap to grid (hold Alt to turn snapping off)", "Ímã na grade": "Snap to grid", "prévia leve (solte para a qualidade escolhida)": "light preview (release for the chosen quality)", "Encaixar na forma de baixo": "Fit into the shape below", "(sem folga: o rebaixo/relevo de baixo cresce e engole esta peça; a altura vale a partir do fundo dele)": "(no gap: the pocket/raise below grows to take this piece in; the height counts from its floor)", "(mm; negativo afunda o topo inteiro, que continua acompanhando o que está embaixo)": "(mm; negative sinks the whole top, which still follows what is underneath)", "Círculo": "Circle", "Ø do círculo": "Circle Ø",
    "Círculo (O): clique no centro e arraste até o raio · depois ajuste o Ø e o centro no painel": "Circle (O): click the centre and drag to the radius · then set Ø and centre in the panel", "Mover imagem": "Move image", "Ferramentas": "Tools", "Idioma": "Language",
    "Foto de referência": "Reference photo", "Carregar foto de frente da roda": "Load a front photo of the wheel",
    "Remover a foto": "Remove the photo", "Desfazer": "Undo", "Refazer": "Redo", "Desfazer (Ctrl+Z)": "Undo (Ctrl+Z)", "Refazer (Ctrl+Y)": "Redo (Ctrl+Y)",
    "Desenho (vista frontal)": "Drawing (front view)", "Enquadrar": "Fit", "Enquadrar (F)": "Fit (F)",
    "Frente": "Front", "Lado": "Side", "Trás": "Back", "Arame": "Wireframe", "Facetado": "Faceted", "Pintura": "Paint",
    "Arame (wireframe)": "Wireframe", "Facetado (sem suavizar)": "Faceted (no smoothing)",
    "Pintura: cores por slot (Primária claro, Secundária preto, Lip cinza, Parafusos grafite, Calota vermelho, Misc1 dourado)":
      "Paint: colours by slot (Primary light, Secondary black, Lip grey, Bolts graphite, CenterCap red, Misc1 gold)",
    "Roda e forma": "Wheel & shape", "Avisos": "Warnings",
    "malha fechada, sem costuras": "closed mesh, no seams", "WebGL indisponível neste navegador.": "WebGL is not available in this browser.",
    // seções de parâmetros
    "Roda": "Wheel", "Nome da roda": "Wheel name", "ex.: Abarth 10 raios": "e.g. Abarth 10 spoke", "Raios (repetições)": "Spokes (repeats)",
    "Aro": "Rim size", "Tala": "Width", "ET (offset)": "ET (offset)", "pol": "in", "(pol)": "(in)", "Borda": "Edge",
    "Face até a borda (sem aba)": "Face to the edge (no lip)", "Face dentro do aro (com aba)": "Face inside the rim (lip)",
    "Face": "Face", "Espessura dos raios": "Spoke thickness", "Chanfro da borda": "Edge chamfer", "Concavidade pelo ET": "Concavity from ET",
    "Concavidade": "Concavity", "Curva da concavidade": "Concavity curve", "Raio do cubo plano": "Flat hub radius",
    "Furação e furo central": "Bolt pattern & center bore", "Parafusos": "Bolts", "PCD (diâmetro)": "PCD (diameter)",
    "Ø furo do parafuso": "Ø bolt hole", "Chanfro dos furos": "Hole chamfer", "Ângulo da furação": "Bolt pattern angle", "Ø furo central": "Ø center bore",
    "Tala (barril)": "Barrel", "Altura da aba": "Flange height", "Espessura da aba": "Flange thickness", "Parede": "Wall",
    "Fundo do poço": "Drop centre depth", "Posição do poço (0 = fora)": "Drop centre position (0 = outside)", "Recuo da face": "Face recess", "Repetir em menos raios": "Repeat on fewer spokes", "Quantas vezes": "How many times", "Só onde foi desenhada.": "Only where it was drawn.",
    "Desligado, a forma se repete em todos os raios. Ligado, escolha quantas vezes ela aparece em volta da roda (1 = forma única). Ex.: 12 raios finos e 3 grossos por cima: os grossos numa camada acima, com 3.": "Off, the shape repeats on every spoke. On, choose how many times it appears around the wheel (1 = a single shape). E.g. 12 thin spokes with 3 thick ones on top: put the thick ones on a higher layer, with 3.", "Quanto a face fica para dentro do aro, medido da frente da aba. Face funda e plana pede ET menor: a linha de baixo diz qual.": "How far the face sits inside the rim, measured from the front of the lip. A deep, flat face needs a lower ET: the line below tells you which.",
    "Parafusos e calota": "Bolts & center cap", "Parafusos cobertos pela calota": "Bolts covered by the cap", "Gerar parafusos": "Generate bolts",
    "Sextavado (chave)": "Hex (wrench size)", "Altura da cabeça": "Head height", "Recuo da cabeça": "Head recess",
    "Gerar calota central": "Generate center cap", "Estilo do centro": "Center style", "Calota abaulada": "Domed cap",
    "Center lock (decorativo)": "Center lock (decorative)", "Ø ligado ao furo central": "Ø linked to center bore",
    "Ø da calota / center lock": "Ø cap / center lock", "Abaulado (calota / emblema)": "Dome (cap / emblem)", "Altura da porca": "Nut height",
    "Entalhes na borda": "Edge notches", "Largura do entalhe": "Notch width", "Profundidade do entalhe": "Notch depth", "Ø do anel": "Ring Ø",
    "Largura do anel": "Ring width", "Altura do anel": "Ring height", "Pintura da porca": "Nut paint", "Pintura do anel": "Ring paint",
    "Pintura do emblema": "Emblem paint",
    "Parafusos cobertos: sem furos nem parafusos na malha (a furação fica guardada) e a calota pode crescer por cima deles. Saem junto com a roda: parafusos no slot Bolts, calota no slot CenterCap. A cabeça do parafuso fica dentro do furo: aumente o Ø do furo do parafuso (ex.: 23 mm) para caber o sextavado.":
      "Covered bolts: no bolt holes or bolts in the mesh (the pattern is kept) and the cap can grow over them. They are exported with the wheel: bolts in the Bolts slot, cap in the CenterCap slot. The bolt head sits inside the hole: increase the bolt hole Ø (e.g. 23 mm) so the hex fits.",
    "Pintura (slots do Automation)": "Paint (Automation slots)", "Superfície da face": "Face surface", "Paredes e chanfros": "Walls and chamfers",
    "Dentro das janelas": "Inside the windows", "Traseira da face": "Back of the face", "Borda externa da face": "Outer edge of the face",
    "Rebaixos ficam na Secundária e relevos na mesma pintura da face, a menos que a forma escolha outra. Abas da tala vão no Lip; parafusos no Bolts e a calota no CenterCap. No FBX cada slot vira um material: Primary, Secondary, Lip, Bolts, CenterCap.":
      "Pockets go in Secondary and raised shapes use the face paint, unless the shape picks another. Barrel flanges go in Lip; bolts in Bolts and the cap in CenterCap. In the FBX each slot becomes a material: Primary, Secondary, Lip, Bolts, CenterCap.",
    "Primária": "Primary", "Secundária": "Secondary", "Misc1 (extra)": "Misc1 (extra)", "Automática": "Automatic",
    "Malha": "Mesh", "Qualidade": "Quality", "Alta (render)": "High (render)", "Média": "Medium", "Jogo (low poly)": "Game (low poly)",
    "Personalizada": "Custom", "Passo máximo do contorno": "Max outline step", "Desvio máximo das curvas": "Max curve deviation",
    "Raio mínimo das pontas (chanfro avançado)": "Min tip radius (advanced chamfer)", "Ângulo por segmento de curva": "Angle per curve segment",
    "Segmentos dos furos redondos": "Round hole segments", "Aresta máxima (face)": "Max edge (face)", "Segmentos da tala": "Barrel segments",
    // foto de referência
    "Opacidade": "Opacity", "Calibrar por": "Calibrate by", "Borda externa da roda": "Outer edge of the wheel", "Assento do pneu (aro)": "Tyre seat (rim)",
    "Diâmetro medido (mm)": "Measured diameter (mm)", "Diâmetro": "Diameter", "Aplicar calibração (Enter)": "Apply calibration (Enter)",
    "Calibrar: clicar na borda da foto (C)": "Calibrate: click the edge in the photo (C)", "Centro X": "Center X", "Centro Y": "Center Y",
    "Escala": "Scale", "Rotação": "Rotation", "Mais preciso:": "Most accurate:", "Calibrar": "Calibrate",
    ", clique 4 a 8 pontos espalhados na borda do aro da foto (dê zoom), Enter. A foto é centralizada e escalada sozinha. Ajuste fino: setas movem 0,5 mm, Shift+roda escala 1% (Ctrl+Shift 0,1%).":
      ", click 4 to 8 points spread around the rim edge in the photo (zoom in), Enter. The photo is centred and scaled for you. Fine tuning: arrows move 0.5 mm, Shift+wheel scales 1% (Ctrl+Shift 0.1%).",
    "Clique pelo menos 3 pontos na borda do aro da foto.": "Click at least 3 points on the rim edge in the photo.",
    "Começar um projeto novo? (o atual some se não estiver salvo)": "Start a new project? (the current one is lost if not saved)",
    "Arquivo inválido: ": "Invalid file: ",
    // elementos e forma
    "Elementos": "Elements", "Tampar": "Cover", "Furo": "Hole", "Relevo": "Raised", "Rebaixo": "Pocket", "· avançada": "· advanced", "· rampa": "· ramp", "· única": "· single",
    "Nenhuma forma ainda. Desenhe com a Caneta (P).": "No shapes yet. Draw with the Pen (P).",
    "Clique seleciona · Ctrl/Shift+clique soma ou tira · clique no grupo seleciona ele inteiro. No desenho, clicar numa forma de um grupo pega o grupo todo.":
      "Click selects · Ctrl/Shift+click adds or removes · click a group to select all of it. In the drawing, clicking a shape in a group picks the whole group.",
    "Agrupar (Ctrl+G)": "Group (Ctrl+G)", "Desagrupar": "Ungroup", "Clonar seleção (Ctrl+D)": "Clone selection (Ctrl+D)",
    "Clonar individual (Ctrl+Shift+D)": "Clone single (Ctrl+Shift+D)", "Selecionar tudo (Ctrl+A)": "Select all (Ctrl+A)", "Apagar seleção": "Delete selection",
    "Copia tudo o que está selecionado; grupos viram um grupo novo": "Copies everything selected; groups become a new group",
    "Copia só a forma principal (a destacada), fora de qualquer grupo": "Copies only the main (highlighted) shape, outside any group",
    "Camada": "Layer", "(soma em todas)": "(adds to all)", "(maior cobre as menores)": "(higher covers lower)",
    "Arraste qualquer uma no desenho para mover todas juntas.": "Drag any of them in the drawing to move them all together.",
    "Forma": "Shape", "Forma selecionada": "Selected shape", "Nome": "Name", "Tipo": "Type",
    "Nenhuma forma selecionada. Use a Caneta (P) para desenhar o contorno de um furo ou de um relevo dentro de UM raio; as outras cópias aparecem sozinhas.":
      "No shape selected. Use the Pen (P) to draw the outline of a hole or a raised shape inside ONE spoke; the other copies appear by themselves.",
    "Furo (vazado)": "Hole (through)", "Relevo / rebaixo": "Raised / pocket", "Tampar (devolve a face)": "Cover (restores the face)",
    "Tampar: onde esta forma passa, as formas de camadas": "Cover: where this shape passes, shapes on layers", "abaixo": "below",
    "dela somem e a face volta ao nível de base. As bordas novas do recorte ganham o chanfro da própria forma de baixo.":
      "it disappear and the face returns to base level. The new cut edges get the chamfer of the shape underneath.",
    "(mm; vazio = da forma)": "(mm; empty = shape's)", "Usar a altura da forma": "Use the shape height", "Tirar a rampa (todos)": "Remove the ramp (all)",
    "Usar a profundidade da forma": "Use the shape depth",
    "clique num ponto vermelho para dar uma profundidade só para ele (ex.: fundo perto da borda, raso perto do centro).":
      "click a red point to give it its own depth (e.g. deep near the rim, shallow near the centre).",
    "Altura medida a partir": "Height measured from", "(da borda: o topo ignora os degraus e o buraco do perfil)": "(the edge: the top ignores the steps and the hole of the profile)",
    "da face embaixo": "the face underneath", "da borda": "the edge",
    "Perfil próprio": "Own profile", "(curva do topo da ponta de dentro até a de fora)": "(curve of the top from the inner tip to the outer one)",
    "ponta de dentro": "inner tip", "ponta de fora": "outer tip",
    "Topo da peça do ponto mais perto do centro (esquerda) ao mais longe (direita). Arraste os pontos; arraste o meio de um trecho para curvar. Duplo clique num ponto: curva suave com alças (Bézier); de novo, volta a canto. Arraste as alças; com Alt, cada alça anda sozinha. Clique num trecho para dividir.":
      "Top of the piece from the point nearest the centre (left) to the farthest (right). Drag the points; drag the middle of a segment to curve it. Double-click a point: smooth curve with handles (Bézier); again, back to a corner. Drag the handles; with Alt, each handle moves on its own. Click a segment to split it.",
    "Formato da face": "Face shape", "Automático": "Automatic", "Desenhado": "Drawn", "Modelo": "Preset", "Prato liso": "Plain dish",
    "Disco flutuante": "Floating disc", "Copo central": "Centre cup", "centro": "centre", "borda": "edge", "Pintura da face": "Face paint",
    "Buraco (vazado)": "Hole (through)", "Dividir aqui": "Split here", "Deixar reto": "Make straight", "Apagar ponto": "Delete point", "limitado pelo fundo": "limited by the back",
    "Arraste os pontos; arraste o meio de um trecho para curvar. Duplo clique num ponto: curva suave com alças (Bézier); de novo, volta a canto. Arraste as alças; com Alt, cada alça anda sozinha. Clique num trecho para pintura, buraco ou dividir; clique num ponto para apagar.":
      "Drag the points; drag the middle of a segment to curve it. Double-click a point: smooth curve with handles (Bézier); again, back to a corner. Drag the handles; with Alt, each handle moves on its own. Click a segment for paint, hole or split; click a point to delete it.",
    "Buraco do perfil: desenhe raios (relevos) atravessando o anel para segurar o centro; por enquanto ele ficou fechado.":
      "Profile hole: draw spokes (raised shapes) across the ring to hold the centre; for now it stays closed.",
    "Rampa extra": "Extra ramp", "amarelo": "yellow", "Profundidade da rampa no buraco": "Ramp depth at the hole", "(mm a mais que o chanfro)": "(mm deeper than the chamfer)",
    "): desenhe uma área que encoste ou passe por cima do buraco, dentro do laranja. Ali a superfície vira uma rampa que desce da linha amarela (quina viva, na altura do chanfro) até o buraco, mais fundo que o chanfro. Não precisa dar a volta no buraco.":
      "): draw an area that touches or overlaps the hole, inside the orange outline. There the surface becomes a ramp going down from the yellow line (sharp edge, at chamfer height) to the hole, deeper than the chamfer. It does not have to go around the hole.",
    "Desenhar rampa extra": "Draw extra ramp", "Redesenhar rampa extra": "Redraw extra ramp", "Tirar rampa extra": "Remove extra ramp",
    "DESENHANDO a rampa extra (encoste ou passe por cima do buraco) ·": "DRAWING the extra ramp (touch or overlap the hole) ·",
    "Rampa:": "Ramp:","clique num ponto da forma para dar uma altura só para ele; o topo inclina entre os pontos.":
      "click a point of the shape to give it its own height; the top slopes between the points.",
    "Altura": "Height", "(mm, + sobe, − rebaixa)": "(mm, + raises, − sinks)", "Edição avançada.": "Advanced editing.", "Vermelho": "Red",
    "= o buraco;": "= the hole;", "= o topo do relevo;": "= the top of the raised shape;", "= o fundo da cavidade;": "= the bottom of the pocket;",
    "laranja": "orange",
    "= onde o chanfro começa. O chanfro preenche o espaço entre os dois: mais largo = mais suave. Arraste os pontos de qualquer um dos dois contornos.":
      "= where the chamfer starts. The chamfer fills the space between the two: wider = softer. Drag the points of either outline.",
    "Profundidade do chanfro": "Chamfer depth", "Redesenhar buraco": "Redraw hole", "Redesenhar topo": "Redraw top", "Redesenhar fundo": "Redraw bottom",
    "Redesenhar borda do chanfro": "Redraw chamfer edge", "Voltar ao simples": "Back to simple", "Chanfro": "Chamfer",
    "Desenhar o contorno exato onde o chanfro começa": "Draw the exact outline where the chamfer starts", "Edição avançada do chanfro": "Advanced chamfer editing",
    "Unir com as cópias vizinhas": "Merge with neighbouring copies", "Fundo plano": "Flat bottom", "Topo plano": "Flat top",
    "(não acompanha o que está embaixo)": "(does not follow what is underneath)", "Ajustar altura da base": "Adjust base height", "Altura da base": "Base height",
    "(mm; 0 = ponto mais baixo embaixo, negativo afunda)": "(mm; 0 = lowest point underneath, negative sinks)",
    "(mm; 0 = ponto mais alto embaixo, negativo afunda)": "(mm; 0 = highest point underneath, negative sinks)",
    "Pintura do fundo": "Bottom paint", "Pintura do topo": "Top paint", "Pintura do chanfro / paredes": "Chamfer / wall paint",
    "Pintura de dentro do furo": "Inside-hole paint", "Contornar parafusos": "Avoid bolts", "Folga em volta do furo": "Clearance around the hole",
    "Girar": "Rotate", "(°, + anti-horário)": "(°, + counter-clockwise)", "em volta dela": "around itself", "em volta do centro da roda": "around the wheel center",
    "−0,1": "−0.1", "+0,1": "+0.1", "No grupo": "In group", "Tirar do grupo": "Remove from group", "Duplicar (Ctrl+D)": "Duplicate (Ctrl+D)", "Apagar": "Delete",
    "Português": "Português", "English": "English",
    // nomes internos que aparecem nos avisos
    "furo central": "center bore", "furo de parafuso": "bolt hole",
    // canvas (editor.js)
    "Selecionar (V): clique numa forma, arraste pontos/alças · Shift+clique na linha = ponto novo · Alt+arrasto separa a alça · duplo clique alterna canto/curva · Del apaga":
      "Select (V): click a shape, drag points/handles · Shift+click on the line = new point · Alt+drag breaks the handle · double-click toggles corner/curve · Del deletes",
    "Caneta (P): clique = ponto de canto · clique e arraste = curva · clique no 1º ponto ou Enter fecha · Esc cancela · Backspace desfaz ponto":
      "Pen (P): click = corner point · click and drag = curve · click the 1st point or Enter closes · Esc cancels · Backspace removes a point",
    "Imagem (I): arraste = mover · setas = 0,5 mm (Shift 5 mm) · Shift+roda = escala 1% (Ctrl 0,1%) · Alt+roda = girar 0,5° (Ctrl 0,05°)":
      "Image (I): drag = move · arrows = 0.5 mm (Shift 5 mm) · Shift+wheel = scale 1% (Ctrl 0.1%) · Alt+wheel = rotate 0.5° (Ctrl 0.05°)",
    "Calibrar (C): clique 3 ou mais pontos na borda do aro da foto (espalhados) · arraste um ponto para corrigir · Enter aplica · Backspace desfaz · Esc cancela":
      "Calibrate (C): click 3 or more points on the rim edge in the photo (spread out) · drag a point to fix it · Enter applies · Backspace undoes · Esc cancels",
    "Referência": "Reference",
    "Referência (não vira malha)": "Reference (not meshed)",
    "Referência: só aparece no desenho (cinza, sem cópias) e não vira malha. Escolha o Tipo para ela virar furo, relevo/rebaixo ou tampar.": "Reference: only shown in the drawing (grey, no copies) and not meshed. Pick the Type to turn it into a hole, raise/pocket or cover.",
    "Tipo de todas": "Type for all",
    "Juntar como chanfro avançado": "Join as advanced chamfer",
    "Para duas formas, uma dentro da outra: a de dentro vira o buraco (ou o topo/fundo) e a de fora vira a borda laranja onde o chanfro começa. A de fora deixa de existir como forma.": "For two shapes, one inside the other: the inner one becomes the hole (or the top/floor) and the outer one becomes the orange edge where the chamfer starts. The outer one stops being a shape of its own.",
    "SVG importado": "Imported SVG",
    "Os contornos entraram como Referência (cinza): não viram malha até você escolher o Tipo de cada um. Acerte a posição aqui antes de editar os pontos.": "The outlines came in as Reference (grey): they are not meshed until you pick the Type of each one. Set the position here before editing points.",
    "O círculo de fora foi usado para encaixar na borda da face e apagado.": "The outer circle was used to fit the face edge, then deleted.",
    "O SVG só tinha o círculo do aro: nenhuma forma para importar.": "The SVG only had the rim circle: no shape to import.",
    "O desenho inteiro foi encaixado na face.": "The whole drawing was fitted to the face.",
    "Escala": "Scale",
    "Mover": "Move",
    "Tirar raios repetidos": "Remove repeated spokes",
    "Se o SVG traz a roda inteira, apaga as cópias giradas de cada contorno e deixa uma só (a mais perto do topo): o app já repete pelo número de raios.": "If the SVG has the whole wheel, deletes the rotated copies of each outline and keeps one (the one nearest the top): the app repeats it by the spoke count anyway.",
    "Concluir posição": "Finish placement",
    "Apagar importação": "Delete import",
    "Nenhuma cópia girada encontrada (confira o número de raios na aba Roda).": "No rotated copies found (check the spoke count in the Wheel tab).",
    "Importar SVG": "Import SVG",
    "Importar contornos de um arquivo SVG": "Import outlines from an SVG file",
    "Não consegui ler o SVG:": "Could not read the SVG:",
    "Nenhum contorno fechado encontrado no SVG (linhas abertas e textos não entram).": "No closed outline found in the SVG (open lines and text are not imported).",
    "As duas formas precisam estar uma inteira dentro da outra, sem encostar.": "The two shapes must be one fully inside the other, without touching.",
    "Simetria na linha do raio: desenhe de um lado da linha-guia do raio, a forma fecha do outro lado, igual e centrada no raio": "Symmetry on the spoke line: draw on one side of the spoke guide line, the shape closes on the other side, equal and centred on the spoke",
    "Simetria na linha do raio": "Symmetry on the spoke line",
    "Simetria vertical dentro do raio: o meio da fatia divide o raio em esquerda e direita; desenhe uma metade, a outra sai igual": "Vertical symmetry inside the spoke: the middle of the slice splits the spoke into left and right; draw one half, the other comes out the same",
    "SIMETRIA: comece e termine a metade em cima do eixo roxo (Enter fecha) ·": "SYMMETRY: start and end the half on the purple axis (Enter closes) ·",
    "Simetria horizontal dentro do raio: a reta no meio do comprimento do raio divide ele em parte de dentro e de fora; desenhe uma, a outra sai igual": "Horizontal symmetry inside the spoke: the line at the middle of the spoke's length splits it into inner and outer parts; draw one, the other comes out the same",
    "Simetria vertical": "Vertical symmetry", "Simetria horizontal": "Horizontal symmetry", "Simetria no objeto": "Object symmetry",
    "Simetria no objeto (M): editar um ponto da forma selecionada mexe o ponto espelhado junto": "Object symmetry (M): editing a point of the selected shape moves its mirrored point too",
    "Selecione uma forma para ligar a simetria nela.": "Select a shape to turn symmetry on for it.",
    "Não deu para deixar simétrica (o contorno cruza o eixo mais de duas vezes):": "Could not make it symmetric (the outline crosses the axis more than twice):",
    "REDESENHANDO a borda do chanfro ·": "REDRAWING the chamfer edge ·", "REDESENHANDO o contorno interno ·": "REDRAWING the inner outline ·",
    "· roda = zoom · botão do meio ou Espaço+arrasto = mover vista": "· wheel = zoom · middle button or Space+drag = pan",
  };
  const q = (s) => EN[s] || s; // nome entre aspas: traduz só se for um nome interno conhecido
  const PAT = [
    [/^(\d+) contorno\(s\) importado\(s\)(?: · (\d+) aberto\(s\) ignorado\(s\))?\.$/, (m, n, o) => `${n} outline(s) imported${o ? ` · ${o} open one(s) skipped` : ""}.`],
    [/^(\d+) cópia\(s\) girada\(s\) apagada\(s\)\.$/, "$1 rotated copy(ies) deleted."],
    [/^Mostrar ignorados ((d+))$/, "Show ignored ($1)"],
    [/^"(.*)": o centro ficou solto (o recorte dá a volta no cubo). Desenhe raios (relevos) numa camada acima atravessando ele para segurar o centro.$/s, (m, a) => `"${q(a)}": the centre is floating (the cut goes all around the hub). Draw spokes (raised shapes) on a layer above across it to hold the centre.`],
    [/^\+ sobe, − rebaixa\. Rampa: (\d+) ponto\(s\) com altura própria; o topo é interpolado entre eles\.$/, (m, n) => `+ raises, − sinks. Ramp: ${n} point(s) with their own height; the top is interpolated between them.`],
    [/^Rampa: (\d+) ponto\(s\) com altura própria; o topo é interpolado entre eles\.$/, (m, n) => `Ramp: ${n} point(s) with their own height; the top is interpolated between them.`],
    [/^Rampa: (\d+) ponto\(s\) vermelho\(s\) com profundidade própria; o chanfro muda aos poucos entre eles\.$/, (m, n) => `Ramp: ${n} red point(s) with their own depth; the chamfer changes gradually between them.`],
    [/^(\d+) pontos · arraste pontos e alças no desenho · \[ e \] giram 1° \(Shift 15°\)$/, (m, n) => `${n} points · drag points and handles in the drawing · [ and ] rotate 1° (Shift 15°)`],
    [/^Elementos \((\d+)\)$/, "Elements ($1)"],
    [/^(\d+) formas selecionadas$/, "$1 shapes selected"],
    [/^(\d+) formas$/, "$1 shapes"],
    [/^Apagar seleção \((\d+)\)$/, "Delete selection ($1)"],
    [/^Editar só "(.*)"$/s, 'Edit only "$1"'],
    [/^Altura do ponto (\d+)$/, "Height of point $1"],
    [/^Profundidade no ponto (\d+)$/, "Depth at point $1"],
    [/^(\d+) ponto\(s\) vermelho\(s\) com profundidade própria; o chanfro muda aos poucos entre eles\.$/, "$1 red point(s) with their own depth; the chamfer changes gradually between them."],
    [/^Sub-chanfro de "(.*)": (.*); ficou sem sub-chanfro\.$/s, (m, a, b) => `Sub-chamfer of "${q(a)}": ${({
      "o contorno amarelo precisa encostar ou passar por cima do furo (vermelho)": "the yellow outline must touch or overlap the hole (red)",
      "o contorno amarelo passa do contorno laranja (onde o chanfro começa)": "the yellow outline goes past the orange outline (where the chamfer starts)",
      "um parafuso fica dentro da rampa": "a lug sits inside the ramp",
      "o contorno amarelo cruza a si mesmo": "the yellow outline crosses itself" })[b] || b}; ramp not applied.`],
    [/^"(.*)" passa da borda da face e o corte na borda a dividiria em pedaços: ignorada\.$/s, (m, a) => `"${q(a)}" goes past the face edge and cutting it there would split it into pieces: ignored.`],
    [/^(\d+) ponto\(s\) com altura própria; o topo é interpolado entre eles\.$/, "$1 point(s) with their own height; the top is interpolated between them."],
    [/^(\d+) pontos · arraste pontos e alças no desenho · \[ e \] giram 1° \(Shift 15°\)$/, "$1 points · drag points and handles in the drawing · [ and ] rotate 1° (Shift 15°)"],
    [/^O que está embaixo tem ([\d.-]+) mm de desnível: com ([\d.-]+) a base fica no ponto mais (alto|baixo)\.$/,
      (m, a, b, c) => `What is underneath has ${a} mm of height difference: with ${b} the base sits at the ${c === "alto" ? "highest" : "lowest"} point.`],
    [/^([\d.,]+) triângulos \(face ([\d.,]+), tala ([\d.,]+), parafusos\/calota ([\d.,]+)\) ·$/, "$1 triangles (face $2, barrel $3, bolts/cap $4) ·"],
    [/^(\d+) bordas abertas$/, "$1 open edges"],
    [/^Erro ao gerar: (.*)$/s, "Generation error: $1"],
    [/^· assento Ø ([\d.]+) mm · tala ([\d.]+) mm$/, "· tyre seat Ø $1 mm · width $2 mm"],
    [/^Face Ø ([\d.]+) mm \(([\d.]+)"\) · borda da aba Ø ([\d.]+)"$/, 'Face Ø $1 mm ($2") · flange edge Ø $3"'],
    [/^Concavidade ([\d.-]+) mm · (.*)$/, (m, a, b) => `Concavity ${a} mm · ${b === "sem aba: a borda da face é o começo da tala" ? "no lip: the face edge is where the barrel starts" : b.replace(/^com aba: a face fica (-?\d+) mm dentro do aro$/, "with lip: the face sits $1 mm inside the rim")}`],
    [/^Face convexa \(o centro fica à frente da borda\): para ela ficar plana, use ET (-?\d+)\.$/, "Convex face (the centre stands ahead of the edge): for a flat face, use ET $1."],
    [/^(\d+) pontos · erro médio ([\d.]+) px · vira Ø ([\d.]+) mm$/, "$1 points · mean error $2 px · becomes Ø $3 mm"],
    // avisos da geração (wheel.js)
    [/^⚠ (.*)$/s, (m, a) => "⚠ " + tr(a)],
    [/^"(.*)": um dos contornos cruza a si mesmo: ignorada\.$/s, (m, a) => `"${q(a)}": one of the outlines crosses itself: ignored.`],
    [/^"(.*)": o contorno do chanfro precisa envolver o contorno do buraco sem encostar: ignorada\.$/s, (m, a) => `"${q(a)}": the chamfer outline must surround the hole outline without touching it: ignored.`],
    [/^"(.*)": unir e contornar parafusos não valem na edição avançada \(desenhe o contorno já desviando\)\.$/s, (m, a) => `"${q(a)}": merge and avoid bolts do not work in advanced editing (draw the outline already going around).`],
    [/^Forma "(.*)" cruza a si mesma: ignorada\.$/s, (m, a) => `Shape "${q(a)}" crosses itself: ignored.`],
    [/^Perfil da face passa do fundo da roda \(r (.*) mm\): limitado a (.*) mm de espessura\. Para afundar mais o centro, diminua o ET\.$/s, (m, a, b) => `Face profile goes past the back of the wheel (r ${a} mm): limited to ${b} mm thickness. To sink the centre further, lower the ET.`],
    [/^"(.*)" passava da borda da face: foi cortada na borda\.$/s, (m, a) => `"${q(a)}" went past the face edge: it was cut at the edge.`],
    [/^"(.*)" encostava no furo central: foi recortada em volta dele\.$/s, (m, a) => `"${q(a)}" touched the center bore: it was cut around it.`],
    [/^"(.*)" cruza o contorno do furo de "(.*)": precisa ficar toda na faixa do chanfro \(entre o laranja e o vermelho\)\. Ignorada\.$/s, (m, a, b) => `"${q(a)}" crosses the hole outline of "${q(b)}": it must sit entirely on the chamfer band (between orange and red). Ignored.`],
    [/^"(.*)" está solta dentro do furo de "(.*)": ignorada\.$/s, (m, a, b) => `"${q(a)}" is floating inside the hole of "${q(b)}": ignored.`],
    [/^"(.*)" encosta no furo de parafuso: ignorada\. Afaste a forma ou diminua o furo\/chanfro do parafuso\.$/s, (m, a) => `"${q(a)}" touches a lug hole: ignored. Move the shape away or reduce the lug hole/chamfer.`],
    [/^O chanfro de "(.*)" passa pelo furo de parafuso e não há espaço para abrir em volta dele: ignorada\.$/s, (m, a) => `The chamfer of "${q(a)}" runs over a lug hole and there is no room to open around it: ignored.`],
    [/^"(.*)": esse furo separaria o centro da roda do resto: ignorado\.$/s, (m, a) => `"${q(a)}": this hole would separate the wheel center from the rest: ignored.`],
    [/^"(.*)" passa da borda da face: ignorada\.$/s, (m, a) => `"${q(a)}" goes past the face edge: ignored.`],
    [/^"(.*)" cruza "(.*)": ignorada\.(.*)$/s, (m, a, b, tip) => `"${q(a)}" crosses "${q(b)}": ignored.` +
      (tip.includes("Unir") ? ' Tick "Merge with neighbouring copies".' : tip.includes("Contornar") ? ' Tick "Avoid bolts".' : tip ? " Or put one of the two on a higher layer." : "")],
    [/^"(.*)" cruza o contorno interno de "(.*)": precisa ficar toda no chanfro ou toda dentro dele\. Ignorada\.$/s,
      (m, a, b) => `"${q(a)}" crosses the inner outline of "${q(b)}": it must sit fully on the chamfer or fully inside it. Ignored.`],
    [/^Chanfro de "(.*)" limitado a ([\d.]+) mm \(a forma é estreita demais para ([\d.]+) mm\)\.$/s, (m, a, b, c) => `Chamfer of "${q(a)}" limited to ${b} mm (the shape is too narrow for ${c} mm).`],
    [/^Parafusos cobertos: a calota precisa de pelo menos (\d+) mm para cobrir a furação\.$/, "Covered bolts: the cap needs at least $1 mm to cover the bolt pattern."],
    [/^A cada ([\d.]+)°, a partir da posição desenhada\.$/, "Every $1°, starting from where it was drawn."],
    [/^Recuo da face limitado a (\d+) mm: mais que isso a face não cabe na tala\.$/, "Face depth limited to $1 mm: any deeper and the face does not fit in the barrel."],
  ];

  let lang = "pt";
  try { lang = localStorage.getItem(STORE) || ((navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en"); } catch (e) { /* sem storage */ }

  function tr(s) {
    if (lang !== "en" || s == null) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(s));
    const core = m[2].replace(/\s+/g, " ");
    if (!core) return s;
    let out = EN[core];
    if (out == null) for (const [re, rep] of PAT) { if (re.test(core)) { out = core.replace(re, rep); break; } }
    return out == null ? s : (m[1] ? " " : "") + out + (m[3] ? " " : "");
  }

  // ---------------------------------------------------------------- DOM
  const ATTRS = ["title", "placeholder", "aria-label", "data-tip"];
  const SKIP = (el) => !el || el.closest("script, style, .nm, [data-notr]");
  function doText(n) {
    if (SKIP(n.parentElement)) return;
    const src = n.__out === n.nodeValue && n.__src != null ? n.__src : n.nodeValue;
    const out = tr(src);
    n.__src = src; n.__out = out;
    if (n.nodeValue !== out) n.nodeValue = out;
  }
  function doAttrs(el) {
    if (SKIP(el)) return;
    const S = el.__a || (el.__a = {});
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const cur = el.getAttribute(a), rec = S[a];
      const src = rec && rec.out === cur ? rec.src : cur;
      const out = tr(src);
      S[a] = { src, out };
      if (cur !== out) el.setAttribute(a, out);
    }
  }
  function walk(rootNode) {
    if (rootNode.nodeType === 3) return doText(rootNode);
    if (rootNode.nodeType !== 1) return;
    doAttrs(rootNode);
    const it = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = it.nextNode(); n; n = it.nextNode()) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  const obs = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  });

  function syncButtons() {
    document.documentElement.lang = lang === "en" ? "en" : "pt-BR";
    document.querySelectorAll("[data-lang]").forEach(b => b.classList.toggle("active", b.dataset.lang === lang));
  }
  function setLang(l) {
    lang = l === "en" ? "en" : "pt";
    try { localStorage.setItem(STORE, lang); } catch (e) { /* sem storage */ }
    syncButtons();
    walk(document.body);
    root.dispatchEvent(new Event("ws-lang"));
  }

  root.WS = root.WS || {};
  root.WS.I18n = { t: tr, get lang() { return lang; }, locale: () => (lang === "en" ? "en-US" : "pt-BR"), setLang, EN, PAT };
  document.querySelectorAll("[data-lang]").forEach(b => (b.onclick = () => setLang(b.dataset.lang)));
  syncButtons();
  walk(document.body);
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
})(window);
