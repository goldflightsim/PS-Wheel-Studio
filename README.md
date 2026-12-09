# PS Wheel Studio (v0.1)

Gerador procedural de rodas. Você desenha **um** raio em 2D (caneta tipo Photoshop); o app repete,
triangula a face inteira de uma vez e gera a tala. Não existe costura nem merge, então não há gaps nem
linhas pretas de junção.

## Abrir
- Duplo clique em **`Abrir Wheel Studio.bat`**: sobe o servidor local e abre a página no navegador
  (feche a janela preta para parar). Precisa do Node.js.
- Ou duplo clique em `index.html` (Chrome / Edge), sem servidor.
- Ou online, pelo GitHub Pages (o mesmo app, rodando direto no navegador; o projeto fica salvo no navegador de quem usa).

Sem instalação e sem bibliotecas de terceiros. O projeto fica salvo automaticamente no navegador;
use **Salvar** para gerar um arquivo `.wheel.json`.

## Fluxo
1. **Foto de referência** → **Calibrar (C)**: escolha o que você vai marcar (borda externa da roda,
   assento do pneu ou um diâmetro medido em mm), dê zoom e clique 4 a 8 pontos espalhados nessa borda
   na foto; Enter. O app ajusta um círculo aos pontos e centraliza e escala a foto sozinho.
   Ajuste fino com a ferramenta **Imagem (I)**: setas movem 0,5 mm (Shift 5 mm), Shift+roda escala 1%
   (Ctrl+Shift 0,1%), Alt+roda gira 0,5° (Ctrl+Alt 0,05°), ou digite Centro X/Y, Escala % e Rotação no painel.
2. Ajuste **Raios, Aro, Tala, ET** e a **Borda**:
   - *Face até a borda (sem aba)*: a borda da face já é o começo da tala (como nas rodas de face cheia).
   - *Com aba aparente*: aba J na frente, face recuada atrás dela.
3. **Caneta (P)**: clique = canto, clique e arraste = curva, clique no 1º ponto (ou Enter) fecha.
   **Círculo (O)**: clique no centro e arraste até o raio. Com o círculo selecionado, o painel mostra
   **Ø do círculo** e **Centro X / Y** para acertar a medida exata (o círculo tem 4 pontos de curva e continua
   editável como qualquer forma; se mexer num ponto à mão, deixa de ser círculo e os campos somem).
4. No painel, a forma vira **Furo** (vazado) ou **Relevo / rebaixo** (altura + sobe, − rebaixa) com chanfro.
   Formas podem ficar dentro de relevos (relevo > rebaixo > furo).
   Chanfro grande: os lados andam paralelos e os cantos se fecham (como uma fresa de chanfro faria);
   nos cantos em que o chanfro abre, ele vira arco. Se a forma for estreita demais para o valor pedido,
   o app usa o maior chanfro possível e mostra um aviso.
   - **Unir com as cópias vizinhas** (relevos): cópias que se encostam viram uma peça só, sem degrau
     entre elas; se fecharem a volta inteira, vira um anel.
   - **Contornar parafusos**: a forma desvia de cada furo de parafuso, com a folga escolhida.
   - **Parafuso dentro do chanfro** (automático): se um parafuso cai na área de chanfro de uma forma,
     o chanfro abre só em volta dele, e não na forma inteira. Num rebaixo ou relevo, o parafuso ganha
     um assento plano no fundo/topo (1,5 mm em volta do chanfro do furo) e a parede do chanfro contorna
     o assento. Numa janela (furo), a faixa do chanfro cresce em volta do parafuso, que fica na rampa
     e desce junto com ela. Se a janela encostar no furo do parafuso, ela é ignorada com aviso.
   - **Edição avançada do chanfro** (furo, cavidade ou relevo): selecione a forma e clique no botão.
     O contorno vermelho é o fundo do furo / topo do relevo; o laranja é onde o chanfro começa.
     O chanfro vai do laranja ao vermelho, então pode ser largo de um lado e estreito do outro.
     Edite os pontos dos dois, ou use **Redesenhar** para traçar um deles de novo com a caneta.
     Formas dentro de um relevo/cavidade avançado podem ficar no topo/fundo ou em cima da faixa do
     chanfro (aí acompanham a inclinação); só não podem cruzar o contorno vermelho.
     O laranja precisa envolver o vermelho sem encostar. Nesse modo não há Unir nem Contornar parafusos.
   - **Topo plano / Fundo plano** (relevos): o topo fica horizontal em vez de acompanhar o que está embaixo
     (a concavidade, uma rampa ou a faixa de um chanfro avançado). A altura vale a partir do ponto mais alto de
     baixo (relevo) ou do mais baixo (rebaixo); as paredes/chanfro descem até a base em cada ponto.
     **Ajustar altura da base** (vale também sem topo plano: aí o topo inteiro desce/sobe esse tanto e continua acompanhando o que está embaixo) desloca esse plano de referência: negativo afunda
     (ex.: altura 1 e base −3 = topo 2 mm abaixo do ponto mais alto). O painel mostra o desnível de baixo;
     onde o topo fica abaixo da superfície, a parede vira um degrau para baixo.
   - **Rampa** (relevos): clique num ponto da forma e preencha **Altura do ponto**. Pontos sem altura
     própria usam a altura da forma; o topo é interpolado entre os pontos (valores de um plano dão uma
     rampa reta). A altura de cada ponto aparece em amarelo no desenho.
   - **Encaixar na forma de baixo** (relevos): em vez de recortar o rebaixo/relevo de baixo com folga, ele
     cresce e engole a peça. Onde a peça encosta na borda dele, a parede/chanfro dele desce direto até o topo
     da peça; do lado de dentro a peça tem a parede dela. A altura vale a partir do fundo (topo) da forma de baixo.
     Ex. (aleta de raio): rebaixo −6, peça encaixada com altura +1,5 cruzando a borda do rebaixo e entrando na
     janela: face → chanfro do rebaixo → peça plana → cai na janela.
   - **Camada** (+ / −): uma forma numa camada maior cobre as de camadas menores onde passa.
     Uma forma do tipo **Tampar** não gera nada: só devolve a face ao nível de base onde passa
     (ex.: uma ponte atravessando uma janela). As bordas novas ganham o chanfro da forma de baixo.
     Um relevo ou furo numa camada acima recorta a de baixo com uma folga pequena para as paredes não se tocarem;
     um relevo afundado (topo abaixo da face) que recorta uma janela vira uma aleta grudada no raio: do lado da janela a peça segue plana até a borda e cai na janela só com o chanfro da janela; do lado do raio a face desce até ela num chanfro com a largura do **Chanfro** da forma (0 = largura igual à profundidade);
     se ficar inteiro dentro de uma forma de baixo, ele fica por cima dela (como hoje).
   - Formas que passam da borda da face são cortadas na borda (linha tracejada branca mostra o que vira malha).
5. **Exportar FBX** (binário 7.4, centímetros, Y para cima, eixo da roda em Z): para o Automation /
   Unreal. Uma malha só, `Rim` (face + tala + parafusos + calota), com 5 materiais = slots de pintura:
   `Primary`, `Secondary`, `Lip`, `Bolts` (parafusos), `CenterCap` (calota), e um 6º opcional, `Misc1`,
   que só entra no arquivo se alguma forma ou peça usar. Em cada forma dá para escolher o slot do topo/fundo,
   do chanfro/paredes e (furos) de dentro do furo; Automática = o que está em **Pintura**. O que vai em cada slot se escolhe em **Pintura**; o botão
   **Pintura** no 3D mostra os slots em cores. Normais e UV (projeção frontal) incluídos.
   O nome do arquivo sai de **Roda > Nome da roda** + medida (ex.: `Abarth_10_raios_17x7.5_ET45.fbx`);
   sem nome, fica `roda_17x7.5_ET45`. Vale também para o OBJ e para o Salvar (.wheel.json).
   O botão **OBJ** exporta em metros para o Blender. Nos dois, a roda fica de frente na vista frontal do Blender.

## Painel
Cada seção do painel é um cartão: clique no título para recolher ou expandir. O app lembra quais ficaram recolhidas.
As ferramentas (Selecionar, Caneta, Mover imagem) ficam na barra flutuante à esquerda do desenho. **PT / EN** no canto superior direito troca o idioma de toda a interface (fica lembrado; na primeira visita segue o idioma do navegador).

## Aba Elementos (seleção, grupos, clones)
No topo do painel, **Elementos** lista todas as formas (grupos primeiro, com os membros embaixo).
- Clique seleciona; **Ctrl/Shift+clique** soma ou tira da seleção; clique no cabeçalho do grupo pega o grupo inteiro.
  No desenho vale o mesmo: Ctrl/Shift+clique soma; clicar numa forma de um grupo pega o grupo todo.
- Com várias selecionadas, arrastar qualquer uma move todas; a **Camada** pode subir/descer em todas de uma vez.
- **Agrupar** (Ctrl+G) / **Desagrupar** (Ctrl+Shift+G); na forma, **Tirar do grupo** tira só ela.
- **Clonar seleção** (Ctrl+D): copia tudo o que está selecionado (avançada, rampa, camada, pintura...),
  10 mm ao lado; um grupo clonado vira um grupo novo. **Clonar individual** (Ctrl+Shift+D): copia só a forma
  destacada, fora de grupo. A cópia nasce em cima da original: arraste para o lugar.
- **Girar** (na forma ou na seleção): botões −15 / −1 / −0,1 / +0,1 / +1 / +15 ou um ângulo digitado + Enter
  (+ = anti-horário). Em volta **dela** (centro dos pontos) ou em volta do **centro da roda**. No desenho,
  [ e ] giram 1° (Shift 15°, Alt 0,1°). Pontos, alças e o contorno do chanfro avançado giram juntos.
- Ctrl+A seleciona tudo; Del apaga a seleção.

**Ímãs (snap)**, os três botões de ímã embaixo das ferramentas (ficam amarelos quando ligados; a escolha fica salva):
- **Pontos**: o ponto novo da caneta, o ponto arrastado e o centro/raio do círculo grudam nos pontos de outras
  formas (e das cópias rotacionadas), no centro da roda e nos centros dos parafusos. Quadrado amarelo = vai grudar.
- **Bordas**: grudam no ponto mais perto do contorno de outra forma (losango amarelo).
- **Grade**: grudam na grade de pontos do fundo (o passo muda com o zoom: 1, 2, 5, 10, 20, 50 mm...).
- Ordem: pontos, depois bordas, depois grade. **Alt** segura os ímãs desligados enquanto aperta.

Desenhando com a caneta, **Ctrl+Z tira só o último ponto** (Ctrl+Y põe de volta); fora da caneta, Ctrl+Z desfaz como sempre.

Desempenho: o desenho e o 3D só redesenham quando algo muda, e enquanto você arrasta um ponto ou forma o 3D
sai em qualidade Jogo (prévia leve); ao soltar, sai na qualidade escolhida.

Atalhos: V selecionar · P caneta · O círculo · I imagem · C calibrar foto · F enquadrar · Ctrl+Z / Ctrl+Y · Ctrl+D duplicar ·
Del apaga ponto/forma · duplo clique num ponto alterna canto/curva · Alt+arrasto separa a alça ·
botão do meio ou Espaço+arrasto move a vista.

## Ø da calota ligado ao furo central
Por padrão (**Ø ligado ao furo central** marcado) o Ø da calota / center lock acompanha o furo central:
Ø do furo + 4 mm (2 mm de borda, passando do chanfro do furo). Com os parafusos cobertos, acompanha a furação.
Digitar um Ø solta a ligação e vale o seu valor; marcar de novo volta ao automático. Projetos salvos antes
dessa opção abrem soltos, com o Ø que tinham.

## Calota grande (parafusos cobertos)
Em **Parafusos e calota**, marque **Parafusos cobertos pela calota**: a face sai sem os furos dos parafusos e sem
os parafusos (a furação fica guardada para quando desmarcar) e a calota cresce até cobrir a furação
(Ø da furação + Ø do furo + 6 mm). Dá para aumentar o Ø e o abaulado à vontade.

## Miolo e center lock
- Formas podem entrar no miolo: se encostarem no furo central, são recortadas em volta dele (com folga) em vez de serem ignoradas.
- **Estilo do centro** > **Center lock (decorativo)**: porca com entalhes na borda (quantidade, largura e profundidade),
  chanfro no topo, anel elevado e emblema abaulado no meio. O Ø vem de "Ø da calota / center lock".
  Cada parte escolhe o slot de pintura (padrão: porca e emblema em Bolts, anel em CenterCap; com os parafusos
  cobertos o slot Bolts fica livre para isso).

## Malha para jogo
Em **Malha > Qualidade**: Alta (render), Média ou Jogo (low poly). Retas ficam só com o passo máximo e
curvas ganham pontos conforme o quanto viram, então a forma se mantém com bem menos triângulos.
- **Desvio máximo das curvas** (mm): o quanto um segmento pode se afastar da curva desenhada. Curvas abertas
  ficam com poucos pontos, curvas fechadas com mais; os pontos ficam espalhados (sem leque de triângulos
  num ponto só) e a malha engrossa aos poucos a partir dos contornos.
- **Raio mínimo das pontas (chanfro avançado)** (mm, padrão 5, 0 desliga): as pontas do contorno vermelho
  mais fechadas que esse raio viram um arco (no máximo 20° por segmento; 30° no Jogo). A janela, a parede e a
  faixa do chanfro arredondam juntas, então a ponta não vira um cone com brilho em linha. A ponta recua um
  pouco (uns 3 a 4 mm com raio 5 numa ponta bem fina).
- A faixa do chanfro avançado usa um campo pela distância aos dois contornos (sem inclinação infinita nas
  pontas) e normais calculadas pela fórmula da superfície, então a luz corre lisa pela rampa.
- A cúpula da calota tem menos anéis no Jogo e na Média, e o anel do meio usa metade dos lados (o centro não vira um leque denso).

## Concavidade
Com **Concavidade pelo ET**, a profundidade do centro sai da tala e do ET: a face de apoio fica em
`centro da tala + ET` e o cubo tem a espessura dos raios. A curva vai do cubo (plano) até a borda,
sem quina nas pontas.

## Limites desta versão
- Formas que se cruzam não são suportadas (a segunda é ignorada e fica tracejada em vermelho).
- Transição entre níveis é por chanfro reto (ainda sem arredondamento).
- Sem espelho dentro do raio (o foco é roda assimétrica).
- Exporta FBX e OBJ; DAE para BeamNG fica para depois.
- Furos (janelas) não podem ser unidos entre cópias: fechariam um anel e soltariam o centro.
- Formas no modo avançado não unem com as cópias nem contornam parafusos.
- Rampa só em relevos no modo simples; camadas não recortam formas no modo avançado.
- Tampar dentro de um furo, sem encostar na borda dele, é recusado (soltaria o miolo).

## Testes
`node test/test_geometry.js` gera rodas de exemplo e confere que face e tala são malhas fechadas.
