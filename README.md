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
   - *Face dentro do aro (com aba)*: aba J na frente e a face para dentro do aro. **Recuo da face** (logo abaixo
     da Borda) diz quantos mm ela fica para dentro, medidos da frente da aba; dá para fazer a face funda das rodas
     de duas peças (step lip). Uma face funda e plana pede ET menor: se a face ficar convexa, a linha de informação
     diz qual ET deixa ela plana. O poço da tala vai sozinho para trás da face, a parede de dentro na frente da face
     e o anel da frente da aba saem no slot Lip, e um recuo que não cabe na tala é limitado (com aviso).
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
   - **Não repetir no raio**: a forma se repete em todos os raios menos no escolhido. Raio 1 é onde ela
     foi desenhada, contando no sentido anti-horário; com a forma selecionada, os números aparecem no desenho
     e o raio pulado fica tracejado com ✕.
   - **Repetir em menos raios**: em vez de se repetir em todos os raios, a forma aparece **Quantas vezes** você
     escolher, igualmente espaçada a partir de onde foi desenhada (1 = forma única, só ali; 3 = a cada 120°).
     Ex.: 12 raios finos e 3 grossos por cima: desenhe o grosso numa camada acima das janelas e ligue com 3.
     Na lista de Elementos a forma mostra "· única" ou "· ×3".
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
     Num furo avançado, um relevo ou rebaixo simples desenhado na faixa (entre o laranja e o vermelho)
     sai da rampa com parede e o topo segue só a curvatura da roda; com **Encaixar na forma de baixo** a altura
     vale a partir da rampa e o topo desce junto com ela. Ele não pode cruzar o vermelho nem ficar dentro do furo.
     - **Profundidade por ponto** (furo avançado): clique num ponto vermelho e preencha **Profundidade no
       ponto**. A faixa muda aos poucos entre os pontos: funda perto da borda e rasa perto do centro dá o
       chanfro em rampa que aplana indo para o centro. Em relevo/cavidade avançado (sem topo plano) o campo é
       **Altura do ponto** e vale para o topo/fundo e para a faixa. O valor aparece em amarelo no desenho (↓ = profundidade).
     - **Rampa extra** (furo avançado, contorno **amarelo**): clique em **Desenhar rampa extra** e desenhe
       com a caneta uma área que encoste ou passe por cima do buraco (não precisa dar a volta nele), dentro
       do laranja. Ali a superfície vira uma rampa mais funda que o chanfro: na borda do buraco ela desce
       **Profundidade da rampa no buraco** a mais (padrão 4 mm) e sobe em linha reta até a altura do chanfro
       no ponto da área mais longe do buraco. Numa área comprida que sai do buraco (como a ponta da janela indo
       até o cubo), a rampa é um plano inclinado ao longo dela; numa área que contorna o buraco, ela sobe a partir
       da borda do buraco. Nos lados ela sobe até a linha amarela por um bisel curto; a
       quina viva fica sobre a linha. Serve, por exemplo, para a ponta da janela que continua funda até perto
       do cubo. Edite os pontos amarelos como os outros; **Tirar rampa extra** apaga. Se o amarelo passar do
       laranja, não encostar no buraco ou pegar um parafuso, a forma fica sem a rampa, com aviso.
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
     Vale também no modo avançado: o laranja é cortado na borda e o vermelho 1,5 mm antes, para a faixa não sumir ali.
5. **Exportar FBX** (binário 7.4, centímetros, Y para cima, eixo da roda em Z): para o Automation /
   Unreal. Uma malha só, `Rim` (face + tala + parafusos + calota), com 5 materiais = slots de pintura:
   `Primary`, `Secondary`, `Lip`, `Bolts` (parafusos), `CenterCap` (calota), e um 6º opcional, `Misc1`,
   que só entra no arquivo se alguma forma ou peça usar. Em cada forma dá para escolher o slot do topo/fundo,
   do chanfro/paredes e (furos) de dentro do furo; Automática = o que está em **Pintura**. O que vai em cada slot se escolhe em **Pintura**; o botão
   **Pintura** no 3D mostra os slots em cores. Normais e UV (projeção frontal) incluídos.
   O nome do arquivo sai do campo **Nome da roda** (no cabeçalho, ao lado de Novo) + medida (ex.: `Abarth_10_raios_17x7.5_ET45.fbx`);
   sem nome, fica `roda_17x7.5_ET45`. Vale também para o OBJ e para o Salvar (.wheel.json).
   O botão **OBJ** exporta em metros para o Blender. Nos dois, a roda fica de frente na vista frontal do Blender.

## Painel
O painel tem três abas:
- **Forma**: a forma selecionada e, embaixo, a lista de todas (Elementos). Clicar numa forma no desenho abre esta aba.
- **Roda**: o que se mexe sempre: medida (aro × tala e ET numa linha só), raios, borda, face, furação e
  parafusos e calota.
- **Montagem**: o que se acerta uma vez por roda: pintura (primeiro), tala e malha. Começam recolhidas.
- Projeto novo começa na qualidade **Jogo** (low poly); projetos salvos abrem na qualidade em que foram salvos.

Cada seção é um cartão: clique no título para recolher ou expandir (o app lembra). **Recolhida, a seção mostra um
resumo dos valores no título** (ex.: "aba 17,5 · parede 4,5 · poço 17"); a bolinha azul diz que algo nela mudou do padrão.
Os textos de ajuda ficam no **ⓘ**: passe o mouse para ler.
- **Forma selecionada**: sempre aparecem nome, tipo, camada, altura e chanfro (o botão **Avançado** ao lado do chanfro
  abre a edição avançada; o × no quadro laranja volta ao simples). Os ajustes opcionais (unir com as cópias,
  encaixar, altura a partir da borda, perfil próprio, topo plano, altura da base, pintura própria, contornar
  parafusos) ficam na caixa **Ajustes**: clique nela para abrir a lista e ligar ou desligar cada um pela chave.
  Os ligados continuam à mostra (com os campos deles) mesmo com a caixa fechada; o número ao lado diz quantos estão
  ligados. A lista só mostra o que serve para aquela forma.
- **Girar**: − e + giram 1° (Shift 15°, Alt 0,1°); digitar um ângulo e Enter gira esse tanto.
- **Qualidade da malha** (Jogo / Média / Alta) fica na barra do 3D; os valores detalhados ficam em Montagem > Malha.
- O projeto aberto fica guardado sozinho no navegador a cada mudança: fechar a aba ou o navegador sem salvar não perde
  nada. **Novo** começa outro e esse backup passa a ser o novo projeto.
As ferramentas (Selecionar, Caneta, Mover imagem) ficam na barra flutuante à esquerda do desenho. **PT / EN** no canto superior direito troca o idioma de toda a interface (fica lembrado; na primeira visita segue o idioma do navegador).

## Preservar parafusos e cubo (recorte grande)
Em **Ajustes** da forma (furo ou relevo/rebaixo). Ligado, a forma recorta só o que pode: o miolo (cubo, furação e
furo central) fica inteiro.
- As cópias da forma viram uma peça só, então dá para desenhar um recorte **centrado** que pega quase a roda toda
  (antes ele se sobrepunha às próprias cópias e ao cubo e era ignorado).
- **Raio preservado**: vazio = automático (furação + folga de 4 mm; num furo, mais o chanfro). O círculo verde
  tracejado no desenho mostra o miolo que fica.
- **Rebaixo**: afunda a face inteira em volta do cubo, e as outras formas continuam por cima.
- **Furo**: vira um anel em volta do miolo. Sem raios o miolo fica **solto** (uma peça separada, com chanfro,
  parede e fundo próprios) e aparece um aviso dentro do ajuste, com **Ignorar** (esconde o aviso aqui e em Avisos;
  **Mostrar ignorados**, em Avisos, traz de volta). Para segurar o centro, desenhe raios (relevos) numa camada
  **acima** atravessando o anel, do miolo até a borda: o anel vira as janelas entre eles.

## Miniatura no FBX
O **Exportar FBX** também desenha uma miniatura 256×256 no estilo das do Automation (vista de frente, roda inteira
num metal cromado, fundo cinza em degradê; sem nome nem etiqueta, que o jogo põe) e embute no FBX como o objeto
Video `thumb_<arquivo>.png` (bytes do PNG em Content, sem ligação com material: não muda a malha nem os materiais).
Um importador que procure o Video com nome começando em `thumb_` usa ela como miniatura do mod.

## Importar SVG
**Importar SVG** (cabeçalho, ao lado da foto) lê os contornos FECHADOS do arquivo: path (todos os comandos, inclusive
arcos), rect (com cantos redondos), circle, ellipse, polygon e polyline fechada, com transform em qualquer nível.
Linhas abertas, textos, `<use>` e o que está em `<defs>` não entram. Cada furo dentro de um mesmo caminho vira
uma forma separada.
- Tudo entra como **Referência** (cinza, sem cópias): aparece no desenho, serve de ímã, mas **não vira malha**.
- Encaixe automático: se houver um círculo em volta de tudo, ele é usado para encaixar (centro na origem, raio =
  borda da face) e depois apagado, porque não serve para mais nada; senão o
  desenho inteiro cabe na face. O quadro **SVG importado** (aba Forma) ajusta escala, giro e posição de todos
  juntos. **Tirar raios repetidos**: num SVG da roda inteira, apaga as cópias giradas de cada contorno e deixa uma
  (a mais perto do topo), já que o app repete pelo número de raios. **Concluir posição** fecha o quadro.
- **Designar**: selecione uma forma e escolha o **Tipo** (Furo, Relevo/rebaixo, Tampar). Com várias selecionadas,
  **Tipo de todas** muda todas de uma vez. Com duas selecionadas, uma dentro da outra, **Juntar como chanfro
  avançado** faz a de dentro virar o buraco/topo (vermelho) e a de fora a borda do chanfro (laranja).
- Clicando no desenho, as referências ficam por último e a menor ganha: o círculo do aro não tapa o que está dentro.

## Elementos (seleção, grupos, clones)
Na aba **Forma**, **Elementos** lista todas as formas (grupos primeiro, com os membros embaixo).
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

**Simetria**, os três botões roxos embaixo dos ímãs:
- **Simetria na linha do raio**: o eixo é a própria linha-guia do raio (do centro até a borda), a mais perto do
  mouse. Desenhe só um lado (ex.: meio triângulo): comece em cima da linha, termine em cima da linha (ela puxa o
  ponto) e aperte **Enter**: a forma fecha do outro lado, igual e centrada no raio.
  Também dá para começar fora da linha: passe por dois pontos em cima dela e feche clicando no 1º ponto; a
  borda em cima da linha vira o meio e sai uma forma só (não duas metades).
- **Simetria vertical (dentro do raio)**: o eixo é a reta do meio da fatia entre duas linhas de raio; divide o raio
  em lado esquerdo e direito. Liga no lugar da linha do raio (as duas não ficam ligadas juntas).
- **Simetria horizontal**: a reta perpendicular no meio do comprimento do raio (entre o furo central e a borda da
  face), que divide o raio em parte de dentro e de fora. Perpendicular à linha do raio quando ela está ligada,
  senão ao meio da fatia (vertical). Com as duas ligadas, desenhe um quarto (de um eixo até o outro).
- Os eixos aparecem roxos enquanto a caneta está ativa. Uma forma fechada longe do eixo (clique no 1º ponto) ganha
  a cópia espelhada como outra forma. O espelho aparece ao vivo, tracejado, enquanto você desenha.
- **Simetria no objeto (M)**: liga/desliga na forma selecionada. Com ela ligada, mexer num ponto ou alça, apagar
  um ponto ou alternar canto/curva faz o mesmo no ponto espelhado; pontos em cima do eixo ficam presos nele.
  Ligar numa forma torta: o lado maior (ou o do ponto selecionado) é espelhado em volta da reta que vai do centro
  da roda até a forma. Formas feitas com a caneta espelhada já nascem com ela ligada.

Desenhando com a caneta, **Ctrl+Z tira só o último ponto** (Ctrl+Y põe de volta); fora da caneta, Ctrl+Z desfaz como sempre.

Desempenho: o desenho e o 3D só redesenham quando algo muda, e enquanto você arrasta um ponto ou forma o 3D
sai em qualidade Jogo (prévia leve); ao soltar, sai na qualidade escolhida.

Atalhos: V selecionar · P caneta · O círculo · M simetria no objeto · I imagem · C calibrar foto · F enquadrar · Ctrl+Z / Ctrl+Y · Ctrl+D duplicar ·
Del apaga ponto/forma · **Shift+clique na linha da forma selecionada = ponto novo** (a curva não muda; com
Simetria no objeto o ponto espelhado entra junto) · duplo clique num ponto alterna canto/curva · Alt+arrasto separa a alça ·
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

## Perfil da face (desenhado)
Em **Face → Formato da face**, troque **Automático** por **Desenhado**. Aparece um gráfico pequeno: o corte da face
do centro (esquerda) até a borda (direita), já com a concavidade. A área clara embaixo é o fundo da face (não dá
para afundar além dele); a faixa escura à esquerda é o furo central e o tracejado é a furação.
- **Arraste os pontos** para mudar a altura (e a posição). O ponto quadrado da borda fica fixo, para a face
  continuar encaixando no aro.
- **Arraste o meio de um trecho** para curvar (côncavo ou convexo): para cima/baixo muda quanto curva, para os
  lados muda onde fica o pico do arco (mais perto de uma ponta ou da outra). Duplo clique deixa reto de novo.
- **Âncoras de Bézier**: **duplo clique num ponto** o deixa suave, com duas alças azuis (como na caneta do
  Photoshop); arraste uma alça e a do outro lado gira junto, mantendo a curva lisa no ponto. Com **Alt** a alça anda
  sozinha (canto com curva). Duplo clique de novo volta a canto. Um trecho com alça é curvado pelas alças (o ponto do
  meio some); as alças ficam dentro do próprio trecho, então a curva nunca dobra para trás.
- **Clique num trecho**: escolhe a pintura dele (slots), **Buraco (vazado)** ou **Dividir aqui** (novo ponto; num
  trecho curvo o ponto novo já nasce suave e a curva não muda).
  **Clique num ponto** para apagar.
- **Modelo**: Prato liso (igual ao automático), Disco flutuante (copo, disco côncavo, anel vazado, borda) e
  Copo central.
- Cada ponto de canto vira uma quina viva na malha (um ponto suave não), num círculo inteiro (sem triângulo atravessando o degrau). No desenho
  2D os degraus aparecem como círculos tracejados.
- **Buraco (vazado)**: o trecho vira um anel aberto. As formas desenhadas por cima do anel (os raios) o atravessam e
  seguram o centro; o anel vira janelas entre elas. Sem nenhuma forma atravessando, o anel fica fechado, com aviso.
- O perfil mexe só na frente: o fundo continua o da concavidade automática (a roda encaixa no cubo igual).
- A frente nunca passa do fundo: onde o desenho passaria, ela para 2 mm acima dele (fundo plano, com quina) e
  aparece um aviso. No gráfico o trecho limitado fica com uma linha vermelha ("limitado pelo fundo"). Para afundar
  mais o centro, diminua o ET (o fundo desce junto).
- Formas (furos, relevos, chanfros) acompanham o perfil como acompanham a concavidade.
- **Altura medida a partir** (no relevo, só aparece com o perfil desenhado): **da face embaixo** (o topo afunda
  junto com os degraus) ou **da borda** (o topo segue só a concavidade da roda, curvo, e passa liso por cima dos
  degraus e do buraco do perfil, como os raios do Fusca). Diferente do Topo plano, que fica reto.
- **Perfil próprio** (switch no relevo): o mesmo gráfico, só que do topo da peça, da ponta mais perto do centro
  (esquerda) até a mais longe (direita). Os pontos somam à altura da peça (ex.: ponta de dentro mais baixa, topo
  curvando para dentro). Arraste pontos, arraste o meio de um trecho para curvar, clique num trecho para dividir.
  A linha tracejada é a face embaixo. Funciona com ou sem o perfil da face, e com "Altura medida a partir".
- Exemplo: `Rodas/teste_perfil_disco_flutuante.wheel.json`.

## Limites desta versão
- Formas que se cruzam não são suportadas (a segunda é ignorada e fica tracejada em vermelho).
- Transição entre níveis é por chanfro reto (ainda sem arredondamento).
- Sem espelho dentro do raio (o foco é roda assimétrica).
- Exporta FBX e OBJ; DAE para BeamNG fica para depois.
- Furos (janelas) não podem ser unidos entre cópias: fechariam um anel e soltariam o centro.
- Formas no modo avançado não unem com as cópias nem contornam parafusos.
- Rampa por altura em relevos simples e avançados (sem topo plano); em furos avançados é a profundidade do
  chanfro por ponto. Camadas não recortam formas no modo avançado.
- Rampa extra só em furos avançados, e o contorno amarelo precisa ficar dentro do laranja.
- Tampar dentro de um furo, sem encostar na borda dele, é recusado (soltaria o miolo).

## Testes
`node test/test_geometry.js` gera rodas de exemplo e confere que face e tala são malhas fechadas.
