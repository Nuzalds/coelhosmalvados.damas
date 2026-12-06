const tabuleiro = document.getElementById("tabuleiro");
const mensagemFinal = document.getElementById("mensagem-final");
const reiniciarBtn = document.getElementById("reiniciar");
const indicadorVez = document.getElementById("vez");
const escolhaModoEl = document.getElementById("escolha-modo");
const trocarModoBtn = document.getElementById("trocar-modo");

const sons = {
  click: new Audio("sounds/click.mp3"),
  capture: new Audio("sounds/capture.mp3"),
  victory: new Audio("sounds/victory.mp3"),
  draw: new Audio("sounds/draw.mp3")
};

let jogadorAtual = "branco";
let pecaSelecionada = null;
let movimentosPossiveis = [];
let jogoEncerrado = false;
let pecaEmCaptura = null;

// Modo de jogo: null até o jogador escolher ("2jogadores" ou "maquina").
// No modo contra a máquina, o jogador joga com as brancas (embaixo) e a
// máquina joga com as pretas (em cima).
let modoJogo = null;
let maquinaPensando = false;
const COR_MAQUINA = "preto";

// Atualiza o indicador de turno na tela ("Vez de: Branco/Preto" ou
// "Vez da máquina..." quando é a vez da máquina). Com a partida
// encerrada, fica neutro ("Fim de jogo") e não volta a mostrar uma vez.
function atualizarIndicadorTurno() {
  if (jogoEncerrado) {
    indicadorVez.textContent = "Fim de jogo";
    return;
  }
  if (modoJogo === "maquina" && jogadorAtual === COR_MAQUINA) {
    indicadorVez.textContent = "Vez da máquina...";
  } else {
    indicadorVez.textContent = `Vez de: ${jogadorAtual === "branco" ? "Branco" : "Preto"}`;
  }
}

function criarTabuleiro() {
  tabuleiro.innerHTML = "";

  for (let linha = 0; linha < 8; linha++) {
    for (let coluna = 0; coluna < 8; coluna++) {
      const casa = document.createElement("div");
      casa.classList.add("casa");
      casa.classList.add((linha + coluna) % 2 === 0 ? "clara" : "escura");
      casa.dataset.linha = linha;
      casa.dataset.coluna = coluna;

      if (linha < 3 && (linha + coluna) % 2 === 1) {
        adicionarPeca(casa, "preto");
      } else if (linha > 4 && (linha + coluna) % 2 === 1) {
        adicionarPeca(casa, "branco");
      }

      casa.addEventListener("click", () => clicarCasa(casa));
      tabuleiro.appendChild(casa);
    }
  }
}

function adicionarPeca(casa, cor, dama = false) {
  const peca = document.createElement("div");
  peca.classList.add("peca");

  if (dama) {
    peca.classList.add(`dama-${cor}`);
  } else {
    peca.classList.add(`coelho-${cor}`);
  }

  casa.appendChild(peca);
}

function clicarCasa(casa) {
  if (jogoEncerrado) return;
  // Sem modo escolhido ainda, ou na vez da máquina, o tabuleiro fica travado.
  if (!modoJogo) return;
  if (modoJogo === "maquina" && (jogadorAtual === COR_MAQUINA || maquinaPensando)) return;

  const peca = casa.querySelector(".peca");

  if (pecaSelecionada && movimentosPossiveis.some(m => m.destino === casa)) {
    moverPeca(pecaSelecionada, casa);
    sons.click.play();
    return;
  }

  if (peca && (peca.classList.contains(`coelho-${jogadorAtual}`) || peca.classList.contains(`dama-${jogadorAtual}`))) {
    // Durante uma captura em sequência, só a peça que está capturando pode continuar.
    if (pecaEmCaptura && peca !== pecaEmCaptura) return;

    let movimentos = obterMovimentosPossiveis(peca);

    // Captura obrigatória: havendo captura disponível para o jogador da vez,
    // só valem as jogadas de captura.
    if (capturasDisponiveis(jogadorAtual).length > 0) {
      movimentos = movimentos.filter(m => m.capturada);
    }

    if (movimentos.length === 0) return;

    pecaSelecionada = peca;
    movimentosPossiveis = movimentos;
    mostrarMovimentosPossiveis();
    sons.click.play();
  }
}

function mostrarMovimentosPossiveis() {
  limparDestaques();

  movimentosPossiveis.forEach(m => {
    m.destino.classList.add("destacada");
    m.destino.style.boxShadow = "0 0 15px 5px yellow";
  });
}

function limparDestaques() {
  document.querySelectorAll(".casa").forEach(casa => {
    casa.classList.remove("destacada");
    casa.style.boxShadow = "";
  });
}

function obterMovimentosPossiveis(peca) {
  const casaAtual = peca.parentElement;
  const linha = parseInt(casaAtual.dataset.linha);
  const coluna = parseInt(casaAtual.dataset.coluna);
  const cor = peca.classList.contains("coelho-branco") || peca.classList.contains("dama-branco") ? "branco" : "preto";
  const dama = peca.classList.contains(`dama-${cor}`);
  const direcoes = dama
    ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
    : cor === "branco"
    ? [[-1, -1], [-1, 1]]
    : [[1, -1], [1, 1]];

  let movimentos = [];

  for (let [dl, dc] of direcoes) {
    let i = linha + dl;
    let j = coluna + dc;

    if (!dama) {
      const casaDestino = getCasa(i, j);
      if (casaDestino && !casaDestino.querySelector(".peca")) {
        movimentos.push({ destino: casaDestino });
      }

      const casaIntermediaria = getCasa(i, j);
      const casaPular = getCasa(i + dl, j + dc);
      const pecaIntermediaria = casaIntermediaria && casaIntermediaria.querySelector(".peca");
      const corAdversaria = cor === "branco" ? "preto" : "branco";
      // Um coelho comum pode capturar tanto um coelho quanto uma dama inimiga.
      const pecaInimiga = pecaIntermediaria &&
        (pecaIntermediaria.classList.contains(`coelho-${corAdversaria}`) ||
         pecaIntermediaria.classList.contains(`dama-${corAdversaria}`));

      if (
        pecaInimiga &&
        casaPular &&
        !casaPular.querySelector(".peca")
      ) {
        movimentos.push({ destino: casaPular, capturada: casaIntermediaria });
      }
    } else {
      while (i >= 0 && i < 8 && j >= 0 && j < 8) {
        const casaVerificada = getCasa(i, j);

        if (casaVerificada.querySelector(".peca")) {
          const pecaAlvo = casaVerificada.querySelector(".peca");
          const corInimiga = pecaAlvo.classList.contains(`coelho-${cor === "branco" ? "preto" : "branco"}`) ||
                             pecaAlvo.classList.contains(`dama-${cor === "branco" ? "preto" : "branco"}`);

          const casaApos = getCasa(i + dl, j + dc);

          if (corInimiga && casaApos && !casaApos.querySelector(".peca")) {
            movimentos.push({ destino: casaApos, capturada: casaVerificada });
          }

          break;
        } else {
          movimentos.push({ destino: casaVerificada });
        }

        i += dl;
        j += dc;
      }
    }
  }

  return movimentos;
}

function moverPeca(peca, destino) {
  const movimento = movimentosPossiveis.find(m => m.destino === destino);
  const capturou = Boolean(movimento.capturada);

  if (capturou) {
    movimento.capturada.innerHTML = "";
    sons.capture.play();
  }

  destino.appendChild(peca);
  const virouDama = verificarDama(peca, destino);

  limparDestaques();
  pecaSelecionada = null;
  movimentosPossiveis = [];

  // Captura em sequência: se a mesma peça ainda pode capturar, o turno
  // continua com ela. (Se virou dama na jogada, o turno passa.)
  if (capturou && !virouDama) {
    const novasCapturas = obterMovimentosPossiveis(peca).filter(m => m.capturada);
    if (novasCapturas.length > 0) {
      if (verificarFimDeJogo()) return;
      pecaEmCaptura = peca;
      pecaSelecionada = peca;
      movimentosPossiveis = novasCapturas;
      mostrarMovimentosPossiveis();
      return;
    }
  }

  setTimeout(() => {
    // Limpa qualquer seleção feita durante a pausa, para não sobrar
    // uma peça do jogador anterior selecionada no turno seguinte.
    pecaSelecionada = null;
    movimentosPossiveis = [];
    pecaEmCaptura = null;
    limparDestaques();
    if (!verificarFimDeJogo()) {
      jogadorAtual = jogadorAtual === "branco" ? "preto" : "branco";
      atualizarIndicadorTurno();
      agendarJogadaMaquina();
    }
  }, 300);
}

function verificarDama(peca, casa) {
  const cor = peca.classList.contains("coelho-branco") ? "branco" : "preto";
  if (!peca.classList.contains(`coelho-${cor}`)) return false;
  const linha = parseInt(casa.dataset.linha);

  if ((cor === "branco" && linha === 0) || (cor === "preto" && linha === 7)) {
    peca.classList.remove(`coelho-${cor}`);
    peca.classList.add(`dama-${cor}`);
    return true;
  }
  return false;
}

function getCasa(linha, coluna) {
  return document.querySelector(`.casa[data-linha='${linha}'][data-coluna='${coluna}']`);
}

function pecasDaCor(cor) {
  return document.querySelectorAll(`.coelho-${cor}, .dama-${cor}`);
}

// Verdadeiro se alguma peça da cor tem pelo menos um movimento possível.
function jogadorTemMovimento(cor) {
  for (const peca of pecasDaCor(cor)) {
    if (obterMovimentosPossiveis(peca).length > 0) {
      return true;
    }
  }
  return false;
}

// Todas as capturas disponíveis para a cor (usado pela captura obrigatória).
function capturasDisponiveis(cor) {
  const capturas = [];
  for (const peca of pecasDaCor(cor)) {
    for (const movimento of obterMovimentosPossiveis(peca)) {
      if (movimento.capturada) {
        capturas.push(movimento);
      }
    }
  }
  return capturas;
}

function verificarFimDeJogo() {
  const brancas = document.querySelectorAll(".coelho-branco, .dama-branco").length;
  const pretas = document.querySelectorAll(".coelho-preto, .dama-preto").length;

  if (brancas === 0 || pretas === 0) {
    exibirMensagemFinal(brancas === 0 ? "Preto venceu!" : "Branco venceu!");
    return true;
  }

  // Vitória por bloqueio: quem é o próximo a jogar e não tem nenhum
  // movimento possível, perde. Se nenhum dos dois consegue mover,
  // é empate (bloqueio mútuo).
  const proximoJogador = jogadorAtual === "branco" ? "preto" : "branco";

  if (!jogadorTemMovimento(proximoJogador)) {
    if (!jogadorTemMovimento(jogadorAtual)) {
      exibirMensagemFinal("Empate!");
    } else {
      exibirMensagemFinal(jogadorAtual === "branco" ? "Branco venceu!" : "Preto venceu!");
    }
    return true;
  }

  return false;
}

function exibirMensagemFinal(msg) {
  jogoEncerrado = true;
  mensagemFinal.textContent = msg;
  mensagemFinal.style.display = "block";
  atualizarIndicadorTurno();

  if (msg.includes("venceu")) {
    sons.victory.play();
  } else {
    sons.draw.play();
  }
}

function reiniciarJogo() {
  criarTabuleiro();
  jogadorAtual = "branco";
  pecaSelecionada = null;
  movimentosPossiveis = [];
  jogoEncerrado = false;
  pecaEmCaptura = null;
  maquinaPensando = false;
  mensagemFinal.style.display = "none";
  atualizarIndicadorTurno();
}

reiniciarBtn.addEventListener("click", reiniciarJogo);

// ---------- Escolha do modo de jogo ----------

function escolherModo(modo) {
  modoJogo = modo;
  escolhaModoEl.style.display = "none";
  trocarModoBtn.style.display = "inline-block";
  reiniciarJogo();
}

document.getElementById("modo-2jogadores").addEventListener("click", () => escolherModo("2jogadores"));
document.getElementById("modo-maquina").addEventListener("click", () => escolherModo("maquina"));
trocarModoBtn.addEventListener("click", () => {
  // Esconde o aviso de fim de jogo para não ficar por cima do painel
  // de escolha de modo (o aviso tem z-index maior que o painel).
  mensagemFinal.style.display = "none";
  escolhaModoEl.style.display = "flex";
});

// ---------- Máquina (IA) ----------
// A IA reutiliza a geração de lances do jogo (obterMovimentosPossiveis e
// capturasDisponiveis). Para avaliar as opções, ela simula os lances no
// próprio tabuleiro e desfaz tudo em seguida, sem mexer na tela nem nos sons.

// Todos os lances legais da cor, já respeitando a captura obrigatória.
function movimentosLegais(cor) {
  const legais = [];
  const soCapturas = capturasDisponiveis(cor).length > 0;
  for (const peca of pecasDaCor(cor)) {
    for (const m of obterMovimentosPossiveis(peca)) {
      if (!soCapturas || m.capturada) {
        legais.push({ peca, destino: m.destino, capturada: m.capturada || null });
      }
    }
  }
  return legais;
}

// Aplica um lance no tabuleiro só para simulação e devolve como desfazê-lo.
function simularAplicar(peca, movimento) {
  const origem = peca.parentElement;
  let capturadaCasa = null;
  let capturadaPeca = null;
  if (movimento.capturada) {
    capturadaCasa = movimento.capturada;
    capturadaPeca = capturadaCasa.querySelector(".peca");
    capturadaCasa.innerHTML = "";
  }
  movimento.destino.appendChild(peca);
  const promoveu = verificarDama(peca, movimento.destino);
  return { peca, origem, destino: movimento.destino, capturada: Boolean(movimento.capturada), capturadaCasa, capturadaPeca, promoveu };
}

function simularDesfazer(reg) {
  if (reg.promoveu) {
    const cor = reg.peca.classList.contains("dama-branco") ? "branco" : "preto";
    reg.peca.classList.remove(`dama-${cor}`);
    reg.peca.classList.add(`coelho-${cor}`);
  }
  reg.origem.appendChild(reg.peca);
  if (reg.capturadaPeca) reg.capturadaCasa.appendChild(reg.capturadaPeca);
}

// Maior número de capturas que a peça ainda consegue fazer em cadeia a
// partir da casa onde está (0 se não há mais captura).
function comprimentoCadeia(peca) {
  const caps = obterMovimentosPossiveis(peca).filter(m => m.capturada);
  if (caps.length === 0) return 0;
  let melhor = 0;
  for (const cap of caps) {
    const reg = simularAplicar(peca, cap);
    const resto = reg.promoveu ? 0 : comprimentoCadeia(peca);
    if (resto > melhor) melhor = resto;
    simularDesfazer(reg);
  }
  return 1 + melhor;
}

// Entre as capturas em cadeia possíveis, escolhe a que leva à maior cadeia.
function escolherMelhorContinuacao(peca, continuacoes) {
  let melhor = continuacoes[0];
  let melhorCadeia = -1;
  for (const c of continuacoes) {
    const reg = simularAplicar(peca, c);
    const cadeia = reg.promoveu ? 0 : comprimentoCadeia(peca);
    simularDesfazer(reg);
    if (cadeia > melhorCadeia) {
      melhorCadeia = cadeia;
      melhor = c;
    }
  }
  return melhor;
}

// Aplica um lance com toda a sua cadeia de capturas (simulação) e devolve
// os registros para desfazer. Sem captura, é só o lance.
function aplicarSequenciaSimulada(peca, movimento) {
  const registros = [simularAplicar(peca, movimento)];
  let reg = registros[0];
  while (reg.capturada && !reg.promoveu) {
    const continuacoes = obterMovimentosPossiveis(peca).filter(m => m.capturada);
    if (continuacoes.length === 0) break;
    reg = simularAplicar(peca, escolherMelhorContinuacao(peca, continuacoes));
    registros.push(reg);
  }
  return registros;
}

function desfazerSequencia(registros) {
  for (let i = registros.length - 1; i >= 0; i--) {
    simularDesfazer(registros[i]);
  }
}

// Avaliação simples do tabuleiro, do ponto de vista da máquina (preto):
// material (peão 100, dama 300) + bônus por avanço.
function avaliarTabuleiro() {
  let pontos = 0;
  for (const peca of document.querySelectorAll(".peca")) {
    const linha = parseInt(peca.parentElement.dataset.linha);
    const ePreto = peca.classList.contains("coelho-preto") || peca.classList.contains("dama-preto");
    const eDama = peca.classList.contains("dama-preto") || peca.classList.contains("dama-branco");
    let valor = eDama ? 300 : 100;
    if (!eDama) valor += ePreto ? linha * 5 : (7 - linha) * 5;
    pontos += ePreto ? valor : -valor;
  }
  return pontos;
}

// Escolhe a jogada da máquina. Havendo captura obrigatória, fica com a
// captura que pega mais peças (considerando a cadeia); senão, usa um
// minimax raso (profundidade 2) com a avaliação simples.
function escolherJogadaMaquina() {
  const legais = movimentosLegais(COR_MAQUINA);
  if (legais.length === 0) return null;

  const capturas = legais.filter(m => m.capturada);
  if (capturas.length > 0) {
    let melhor = null;
    let melhorCadeia = -1;
    let melhorAval = -Infinity;
    for (const mov of capturas) {
      const regs = aplicarSequenciaSimulada(mov.peca, mov);
      const cadeia = regs.length;
      const aval = avaliarTabuleiro();
      desfazerSequencia(regs);
      if (cadeia > melhorCadeia || (cadeia === melhorCadeia && aval > melhorAval)) {
        melhor = mov;
        melhorCadeia = cadeia;
        melhorAval = aval;
      }
    }
    return melhor;
  }

  let melhor = null;
  let melhorValor = -Infinity;
  for (const mov of legais) {
    const regs = aplicarSequenciaSimulada(mov.peca, mov);
    let valor;
    const respostas = movimentosLegais("branco");
    if (respostas.length === 0) {
      valor = Infinity; // adversário sem lances: vitória
    } else {
      valor = Infinity;
      for (const resp of respostas) {
        const regs2 = aplicarSequenciaSimulada(resp.peca, resp);
        const aval = avaliarTabuleiro();
        desfazerSequencia(regs2);
        if (aval < valor) valor = aval;
      }
    }
    desfazerSequencia(regs);
    if (valor > melhorValor) {
      melhorValor = valor;
      melhor = mov;
    }
  }
  return melhor;
}

// Agenda a jogada da máquina quando o turno passa para ela.
function agendarJogadaMaquina() {
  if (modoJogo === "maquina" && jogadorAtual === COR_MAQUINA && !jogoEncerrado) {
    maquinaPensando = true;
    atualizarIndicadorTurno();
    setTimeout(() => {
      maquinaPensando = false;
      jogarMaquina();
    }, 700);
  }
}

// Executa a jogada da máquina pelo mesmo caminho de um clique humano
// (sons e regras iguais) e continua a captura em cadeia, se houver.
function jogarMaquina() {
  if (jogoEncerrado || modoJogo !== "maquina" || jogadorAtual !== COR_MAQUINA) return;

  const escolha = escolherJogadaMaquina();
  if (!escolha) return;

  pecaSelecionada = escolha.peca;
  movimentosPossiveis = obterMovimentosPossiveis(escolha.peca);
  if (capturasDisponiveis(COR_MAQUINA).length > 0) {
    movimentosPossiveis = movimentosPossiveis.filter(m => m.capturada);
  }
  moverPeca(escolha.peca, escolha.destino);
  sons.click.play();

  if (pecaEmCaptura && !jogoEncerrado) {
    setTimeout(continuarCapturaMaquina, 700);
  }
}

function continuarCapturaMaquina() {
  if (jogoEncerrado || !pecaEmCaptura) return;
  const peca = pecaEmCaptura;
  const continuacoes = movimentosPossiveis.filter(m => m.capturada);
  if (continuacoes.length === 0) return;
  const melhor = escolherMelhorContinuacao(peca, continuacoes);
  pecaSelecionada = peca;
  movimentosPossiveis = continuacoes;
  moverPeca(peca, melhor.destino);
  sons.click.play();
  if (pecaEmCaptura && !jogoEncerrado) {
    setTimeout(continuarCapturaMaquina, 700);
  }
}

criarTabuleiro();
atualizarIndicadorTurno();

