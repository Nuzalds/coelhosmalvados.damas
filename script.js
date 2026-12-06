const tabuleiro = document.getElementById("tabuleiro");
const mensagemFinal = document.getElementById("mensagem-final");
const reiniciarBtn = document.getElementById("reiniciar");
const indicadorVez = document.getElementById("vez");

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

// Atualiza o indicador de turno na tela ("Vez de: Branco/Preto").
function atualizarIndicadorTurno() {
  indicadorVez.textContent = `Vez de: ${jogadorAtual === "branco" ? "Branco" : "Preto"}`;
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

  if (msg.includes("venceu")) {
    sons.victory.play();
  } else {
    sons.draw.play();
  }
}

reiniciarBtn.addEventListener("click", () => {
  criarTabuleiro();
  jogadorAtual = "branco";
  pecaSelecionada = null;
  movimentosPossiveis = [];
  jogoEncerrado = false;
  pecaEmCaptura = null;
  mensagemFinal.style.display = "none";
  atualizarIndicadorTurno();
});

criarTabuleiro();
atualizarIndicadorTurno();

