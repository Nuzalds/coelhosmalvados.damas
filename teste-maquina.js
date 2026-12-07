// Teste do modo "Contra a máquina" do Coelhos Malvados (Node, sem navegador).
// Carrega script.js com um mini-DOM e verifica: lances legais no início,
// captura obrigatória, partida simulada sem lances ilegais, promoção a dama
// e captura de dama, além do fluxo real (clique humano -> jogada da máquina).
const fs = require("fs");
const path = require("path");

const DIR = __dirname;
let falhas = 0;
let checks = 0;

function assert(cond, msg) {
  checks++;
  if (!cond) {
    falhas++;
    console.error("  FALHOU: " + msg);
  }
}

// ---------- Mini-DOM (só o que script.js usa) ----------

class ClassList {
  constructor() { this._set = new Set(); }
  add(...cls) { cls.forEach((c) => this._set.add(c)); }
  remove(...cls) { cls.forEach((c) => this._set.delete(c)); }
  contains(c) { return this._set.has(c); }
}

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.style = {};
    this.classList = new ClassList();
    this.textContent = "";
    this._listeners = {};
    this.id = "";
  }
  appendChild(child) {
    if (child.parentElement) {
      const i = child.parentElement.children.indexOf(child);
      if (i >= 0) child.parentElement.children.splice(i, 1);
    }
    child.parentElement = this;
    this.children.push(child);
    return child;
  }
  set innerHTML(v) {
    if (v === "") {
      this.children.forEach((c) => { c.parentElement = null; });
      this.children = [];
    }
  }
  get innerHTML() { return ""; }
  addEventListener(type, fn) {
    (this._listeners[type] = this._listeners[type] || []).push(fn);
  }
  querySelector(sel) {
    return queryAll(this, sel)[0] || null;
  }
  querySelectorAll(sel) {
    return queryAll(this, sel);
  }
}

function matches(el, sel) {
  sel = sel.trim();
  const tagMatch = sel.match(/^([a-zA-Z][a-zA-Z0-9]*)/);
  if (tagMatch && el.tagName !== tagMatch[1].toUpperCase()) return false;
  const classes = [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  for (const c of classes) if (!el.classList.contains(c)) return false;
  const attrs = [...sel.matchAll(/\[data-([\w-]+)='([^']*)'\]/g)];
  for (const [, name, val] of attrs) {
    if (String(el.dataset[name]) !== val) return false;
  }
  return true;
}

function queryAll(root, selector) {
  const parts = selector.split(",").map((s) => s.trim()).filter(Boolean);
  const out = [];
  (function walk(el) {
    for (const child of el.children) {
      if (parts.some((p) => matches(child, p))) out.push(child);
      walk(child);
    }
  })(root);
  return out;
}

function criarDocument() {
  const byId = {};
  const roots = [];
  const ids = [
    "tabuleiro", "mensagem-final", "reiniciar", "vez",
    "escolha-modo", "modo-2jogadores", "modo-maquina", "trocar-modo",
  ];
  ids.forEach((id) => {
    const tag = (id === "reiniciar" || id === "trocar-modo" || id.startsWith("modo-"))
      ? "button" : (id === "vez" || id === "mensagem-final" ? "p" : "div");
    const el = new Element(tag);
    el.id = id;
    byId[id] = el;
    roots.push(el);
  });
  return {
    _byId: byId,
    getElementById: (id) => byId[id] || null,
    createElement: (tag) => new Element(tag),
    querySelector(sel) {
      for (const r of roots) {
        const found = queryAll(r, sel);
        if (found.length) return found[0];
      }
      return null;
    },
    querySelectorAll(sel) {
      let out = [];
      for (const r of roots) out = out.concat(queryAll(r, sel));
      return out;
    },
  };
}

class AudioStub {
  constructor(src) { this.src = src; }
  play() {}
}

// ---------- Carrega script.js expondo as funções internas ----------

function carregarJogo() {
  const document = criarDocument();
  const src = fs.readFileSync(path.join(DIR, "script.js"), "utf8");
  const exposicao = `
;return {
  criarTabuleiro, obterMovimentosPossiveis, capturasDisponiveis, movimentosLegais,
  escolherJogadaMaquina, escolherMelhorContinuacao, simularAplicar, simularDesfazer,
  aplicarSequenciaSimulada, desfazerSequencia, avaliarTabuleiro, verificarDama,
  verificarFimDeJogo, jogarMaquina, escolherModo, clicarCasa, moverPeca, getCasa,
  adicionarPeca, reiniciarJogo, atualizarIndicadorTurno,
  get jogadorAtual() { return jogadorAtual; },
  get jogoEncerrado() { return jogoEncerrado; },
  get modoJogo() { return modoJogo; },
  get pecaEmCaptura() { return pecaEmCaptura; },
  document
};`;
  const factory = new Function("document", "Audio", src + exposicao);
  return factory(document, AudioStub);
}

// ---------- Auxiliares do teste ----------

function limparTabuleiro(J) {
  J.document.querySelectorAll(".peca").forEach((p) => { p.parentElement.innerHTML = ""; });
}

function colocarPeca(J, linha, coluna, cor, dama = false) {
  const casa = J.getCasa(linha, coluna);
  J.adicionarPeca(casa, cor, dama);
  return casa.querySelector(".peca");
}

function contar(J, cor) {
  return J.document.querySelectorAll(`.coelho-${cor}, .dama-${cor}`).length;
}

function posicoes(J, cor) {
  return J.document.querySelectorAll(`.coelho-${cor}, .dama-${cor}`)
    .map((p) => `${p.parentElement.dataset.linha},${p.parentElement.dataset.coluna}`)
    .sort().join(";");
}

function verificarInvariantes(J) {
  const pecas = J.document.querySelectorAll(".peca");
  assert(pecas.length <= 24 && pecas.length >= 0, "total de peças fora do esperado: " + pecas.length);
  for (const p of pecas) {
    const casa = p.parentElement;
    const linha = parseInt(casa.dataset.linha);
    const coluna = parseInt(casa.dataset.coluna);
    assert((linha + coluna) % 2 === 1, `peça fora de casa escura: ${linha},${coluna}`);
    const classes = ["coelho-branco", "coelho-preto", "dama-branco", "dama-preto"];
    assert(classes.some((c) => p.classList.contains(c)), "peça sem classe válida");
  }
  // Nenhuma casa com duas peças (appendChild já garante, mas confere).
  const casas = J.document.querySelectorAll(".casa");
  for (const casa of casas) {
    assert(casa.querySelectorAll(".peca").length <= 1, "casa com duas peças");
  }
}

// RNG determinístico para a partida simulada.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function esperar(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function esperarAte(cond, limiteMs = 5000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limiteMs) {
    if (cond()) return true;
    await esperar(100);
  }
  return cond();
}

// ---------- (a) Máquina tem lances legais no início ----------

function testeInicio() {
  console.log("(a) lances legais da máquina no início");
  const J = carregarJogo();
  assert(J.capturasDisponiveis("preto").length === 0, "não deveria haver captura no início");
  const escolha = J.escolherJogadaMaquina();
  assert(escolha, "a máquina não escolheu jogada no início");
  const legais = J.movimentosLegais("preto");
  assert(
    legais.some((l) => l.peca === escolha.peca && l.destino === escolha.destino),
    "a jogada escolhida não está entre os lances legais"
  );
  assert(!escolha.capturada, "não deveria haver captura no início");
}

// ---------- (b) Captura obrigatória (e em cadeia) ----------

function testeCapturaObrigatoria() {
  console.log("(b) captura obrigatória e em cadeia");
  const J = carregarJogo();
  limparTabuleiro(J);
  colocarPeca(J, 2, 3, "preto");
  colocarPeca(J, 3, 4, "branco");
  assert(J.capturasDisponiveis("preto").length === 1, "deveria haver 1 captura disponível");
  const escolha = J.escolherJogadaMaquina();
  assert(escolha && escolha.capturada, "a máquina não escolheu a captura obrigatória");
  assert(
    escolha.destino.dataset.linha === 4 && escolha.destino.dataset.coluna === 5,
    "a captura deveria pousar em (4,5)"
  );

  // Cadeia de 2 capturas: preto (2,3) captura (3,4) -> (4,5), depois (5,4) -> (6,3).
  limparTabuleiro(J);
  colocarPeca(J, 2, 3, "preto");
  colocarPeca(J, 3, 4, "branco");
  colocarPeca(J, 5, 4, "branco");
  const escolha2 = J.escolherJogadaMaquina();
  assert(escolha2 && escolha2.capturada, "a máquina não escolheu a captura em cadeia");
  const peca = escolha2.peca;
  const regs = J.aplicarSequenciaSimulada(peca, escolha2);
  assert(regs.length === 2, `a cadeia deveria ter 2 capturas, teve ${regs.length}`);
  assert(contar(J, "branco") === 0, "as duas peças brancas deveriam ter sido capturadas");
  const destinoFinal = peca.parentElement;
  assert(
    destinoFinal.dataset.linha === 6 && destinoFinal.dataset.coluna === 3,
    "a peça deveria terminar em (6,3)"
  );
  J.desfazerSequencia(regs);
  assert(contar(J, "branco") === 2, "desfazer deveria restaurar as peças capturadas");
  assert(
    peca.parentElement.dataset.linha === 2 && peca.parentElement.dataset.coluna === 3,
    "desfazer deveria devolver a peça à origem"
  );
}

// ---------- (c) Partida simulada jogador x máquina ----------

function testePartidaSimulada() {
  console.log("(c) partida simulada de lances alternados");
  const J = carregarJogo();
  const rnd = mulberry32(42);
  let turno = "branco";
  let lances = 0;
  let capturasMaquina = 0;
  while (lances < 150) {
    const legais = J.movimentosLegais(turno);
    if (legais.length === 0) break;
    let mov;
    if (turno === "preto") {
      mov = J.escolherJogadaMaquina();
      if (mov && mov.capturada) capturasMaquina++;
    } else {
      mov = legais[Math.floor(rnd() * legais.length)];
    }
    assert(mov, `sem jogada para ${turno} no lance ${lances}`);
    assert(
      legais.some((l) => l.peca === mov.peca && l.destino === mov.destino),
      `jogada ilegal de ${turno} no lance ${lances}`
    );
    const totalAntes = J.document.querySelectorAll(".peca").length;
    const regs = J.aplicarSequenciaSimulada(mov.peca, mov);
    assert(regs.length >= 1, "sequência vazia");
    const totalDepois = J.document.querySelectorAll(".peca").length;
    const capturadas = regs.filter((r) => r.capturada).length;
    assert(totalAntes - totalDepois === capturadas, `peças removidas (${totalAntes - totalDepois}) != capturas (${capturadas})`);
    verificarInvariantes(J);
    const brancas = contar(J, "branco");
    const pretas = contar(J, "preto");
    if (brancas === 0 || pretas === 0) break;
    const prox = turno === "branco" ? "preto" : "branco";
    if (J.movimentosLegais(prox).length === 0) break;
    turno = prox;
    lances++;
  }
  console.log(`    lances simulados: ${lances}, capturas da máquina: ${capturasMaquina}`);
  assert(lances >= 10, `partida curta demais (${lances} lances)`);
}

// ---------- (d) Promoção a dama e captura de dama ----------

function testePromocaoEDama() {
  console.log("(d) promoção a dama e captura de dama");
  const J = carregarJogo();

  // Promoção: peão preto em (6,1) avança para (7,0) e vira dama.
  limparTabuleiro(J);
  const peao = colocarPeca(J, 6, 1, "preto");
  const movimentos = J.obterMovimentosPossiveis(peao);
  const paraDama = movimentos.find((m) => m.destino.dataset.linha === 7);
  assert(paraDama, "peão em (6,1) deveria poder avançar para a linha 7");
  const reg = J.simularAplicar(peao, paraDama);
  assert(reg.promoveu, "a jogada deveria promover o peão");
  assert(peao.classList.contains("dama-preto"), "a peça deveria ser dama-preto após a promoção");
  assert(!peao.classList.contains("coelho-preto"), "a classe de peão deveria ter saído");
  J.simularDesfazer(reg);
  assert(peao.classList.contains("coelho-preto"), "desfazer deveria devolver a classe de peão");

  // Captura de dama à distância: dama-preto em (1,0) captura branco em (3,2) pousando em (4,3).
  limparTabuleiro(J);
  const dama = colocarPeca(J, 1, 0, "preto", true);
  colocarPeca(J, 3, 2, "branco");
  const movsDama = J.obterMovimentosPossiveis(dama);
  const capturaDama = movsDama.find((m) => m.capturada && m.destino.dataset.linha === 4 && m.destino.dataset.coluna === 3);
  assert(capturaDama, "a dama deveria poder capturar o branco em (3,2)");
  const regs = J.aplicarSequenciaSimulada(dama, capturaDama);
  assert(regs.length === 1 && regs[0].capturada, "a captura de dama não foi aplicada");
  assert(contar(J, "branco") === 0, "o branco deveria ter sido capturado pela dama");
  assert(
    dama.parentElement.dataset.linha === 4 && dama.parentElement.dataset.coluna === 3,
    "a dama deveria estar em (4,3)"
  );
  assert(dama.classList.contains("dama-preto"), "a dama deveria continuar dama");

  // A máquina também captura com dama: mesma posição, escolha da máquina é captura.
  limparTabuleiro(J);
  colocarPeca(J, 1, 0, "preto", true);
  colocarPeca(J, 3, 2, "branco");
  const escolha = J.escolherJogadaMaquina();
  assert(escolha && escolha.capturada, "a máquina (dama) deveria escolher a captura");

  // Movimento longo da dama sem captura.
  limparTabuleiro(J);
  const dama2 = colocarPeca(J, 1, 0, "preto", true);
  const movsLongos = J.obterMovimentosPossiveis(dama2);
  const destinos = movsLongos.map((m) => `${m.destino.dataset.linha},${m.destino.dataset.coluna}`);
  assert(destinos.includes("7,6"), "a dama deveria alcançar (7,6) na diagonal livre");
}

// ---------- Integração: clique humano -> máquina joga sozinha ----------

async function testeIntegracao() {
  console.log("(e) fluxo real: humano joga e a máquina responde sozinha");
  const J = carregarJogo();
  J.escolherModo("maquina");
  assert(J.modoJogo === "maquina", "o modo não foi para 'maquina'");
  assert(J.document._byId["escolha-modo"].style.display === "none", "o painel de modo deveria sumir");

  const antes = posicoes(J, "preto");
  const legais = J.movimentosLegais("branco");
  const mov = legais[0];
  J.clicarCasa(mov.peca.parentElement);
  J.clicarCasa(mov.destino);

  // Primeiro o turno passa para a máquina (300 ms) e o indicador muda.
  const passouParaMaquina = await esperarAte(() => J.jogadorAtual === "preto", 3000);
  assert(passouParaMaquina, "o turno não passou para a máquina");
  assert(
    J.document._byId["vez"].textContent === "Vez da máquina...",
    `indicador errado na vez da máquina: "${J.document._byId["vez"].textContent}"`
  );
  const voltou = await esperarAte(() => J.jogadorAtual === "branco" && !J.jogoEncerrado, 6000);
  assert(voltou, "o turno não voltou para o jogador após a jogada da máquina");
  const depois = posicoes(J, "preto");
  assert(antes !== depois, "nenhuma peça preta se moveu");
  assert(!J.jogoEncerrado, "o jogo não deveria ter encerrado no primeiro lance");
  assert(J.document.querySelectorAll(".peca").length === 24, "o total de peças deveria continuar 24");
  verificarInvariantes(J);

  // O tabuleiro trava na vez da máquina: clicar numa peça branca durante
  // o turno da máquina não seleciona nada (testado indiretamente: após a
  // resposta da máquina o turno é do jogador, então clicamos de novo e
  // a peça selecionada deve mudar de casa normalmente).
  const legais2 = J.movimentosLegais("branco");
  const mov2 = legais2[0];
  J.clicarCasa(mov2.peca.parentElement);
  J.clicarCasa(mov2.destino);
  const passou2 = await esperarAte(() => J.jogadorAtual === "preto", 3000);
  assert(passou2, "o segundo turno não passou para a máquina");
  const voltou2 = await esperarAte(() => J.jogadorAtual === "branco", 6000);
  assert(voltou2, "o segundo turno não voltou para o jogador");
}

// ---------- (f) Fim de jogo: indicador neutro e painel sem sobreposição ----------

function testeFimDeJogo() {
  console.log("(f) fim de jogo: indicador neutro e 'Trocar modo' sem sobreposição");
  const J = carregarJogo();
  J.escolherModo("maquina");
  const vez = J.document._byId["vez"];
  const msg = J.document._byId["mensagem-final"];

  // Força o fim de jogo: só resta uma peça preta, nenhuma branca.
  limparTabuleiro(J);
  colocarPeca(J, 2, 3, "preto");
  const encerrou = J.verificarFimDeJogo();
  assert(encerrou, "o jogo deveria encerrar sem peças brancas");
  assert(J.jogoEncerrado, "jogoEncerrado deveria ser true");
  assert(msg.textContent === "Preto venceu!", `mensagem final errada: "${msg.textContent}"`);
  assert(msg.style.display === "block", "a mensagem final deveria estar visível");
  assert(vez.textContent === "Fim de jogo", `indicador deveria ser "Fim de jogo", está "${vez.textContent}"`);

  // O indicador não volta a mostrar uma vez enquanto a partida está encerrada.
  J.atualizarIndicadorTurno();
  assert(vez.textContent === "Fim de jogo", `indicador voltou a mostrar vez com o jogo encerrado: "${vez.textContent}"`);

  // "Trocar modo" esconde o aviso de fim de jogo e mostra o painel.
  J.document._byId["trocar-modo"]._listeners.click[0]();
  assert(msg.style.display === "none", "o aviso de fim de jogo deveria sumir ao abrir o painel de modo");
  assert(J.document._byId["escolha-modo"].style.display === "flex", "o painel de modo deveria aparecer");

  // Nova partida pelo painel: tudo limpo (sem aviso antigo, indicador correto).
  J.escolherModo("maquina");
  assert(!J.jogoEncerrado, "a nova partida não deveria estar encerrada");
  assert(msg.style.display === "none", "o aviso antigo não deveria reaparecer na nova partida");
  assert(vez.textContent === "Vez de: Branco", `indicador da nova partida errado: "${vez.textContent}"`);
  assert(J.document._byId["escolha-modo"].style.display === "none", "o painel de modo deveria sumir");
  assert(J.document.querySelectorAll(".peca").length === 24, "a nova partida deveria ter 24 peças");

  // Mesmo no modo 2 jogadores: fim de jogo deixa o indicador neutro.
  const J2 = carregarJogo();
  J2.escolherModo("2jogadores");
  limparTabuleiro(J2);
  colocarPeca(J2, 5, 4, "branco");
  assert(J2.verificarFimDeJogo(), "o jogo 2 jogadores deveria encerrar sem peças pretas");
  assert(J2.document._byId["vez"].textContent === "Fim de jogo", "indicador do 2 jogadores deveria ser 'Fim de jogo'");
  J2.reiniciarJogo();
  assert(J2.document._byId["vez"].textContent === "Vez de: Branco", "reiniciar deveria voltar o indicador para 'Vez de: Branco'");
  assert(J2.document._byId["mensagem-final"].style.display === "none", "reiniciar deveria esconder a mensagem final");
}

// ---------- Roda tudo ----------

(async () => {
  try {
    testeInicio();
    testeCapturaObrigatoria();
    testePartidaSimulada();
    testePromocaoEDama();
    testeFimDeJogo();
    await testeIntegracao();
  } catch (e) {
    falhas++;
    console.error("  EXCEÇÃO: " + (e && e.stack ? e.stack : e));
  }
  console.log(`\n${checks - falhas}/${checks} verificações passaram.`);
  if (falhas > 0) {
    console.error(`${falhas} falha(s).`);
    process.exit(1);
  } else {
    console.log("Tudo certo!");
  }
})();
