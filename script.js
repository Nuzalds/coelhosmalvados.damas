const tabuleiro = document.getElementById("tabuleiro");
const mensagemFinal = document.getElementById("mensagem-final");
const reiniciarBtn = document.getElementById("reiniciar");

const sons = {
  click: new Audio("sounds/click.mp3"),
  capture: new Audio("sounds/capture.mp3"),
  victory: new Audio("sounds/victory.mp3"),
  draw: new Audio("sounds/draw.mp3")
};

let jogadorAtual = "branco";
let pecaSelecionada = null;
let movimentosPossiveis = [];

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
  const peca = casa.querySelector(".peca");

  if (pecaSelecionada && movimentosPossiveis.some(m => m.destino === casa)) {
    moverPeca(pecaSelecionada, casa);
    sons.click.play();
    return;
  }

  if (peca && peca.classList.contains(`coelho-${jogadorAtual}`) || peca.classList.contains(`dama-${jogadorAtual}`)) {
    pecaSelecionada = peca;
    movimentosPossiveis = obterMovimentosPossiveis(peca);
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

      if (
        casaIntermediaria &&
        casaIntermediaria.querySelector(".peca") &&
        casaIntermediaria.querySelector(".peca").classList.contains(`coelho-${cor === "branco" ? "preto" : "branco"}`) &&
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

  if (movimento.capturada) {
    movimento.capturada.innerHTML = "";
    sons.capture.play();
  }

  destino.appendChild(peca);
  verificarDama(peca, destino);

  limparDestaques();
  pecaSelecionada = null;
  movimentosPossiveis = [];

  setTimeout(() => {
    if (!verificarFimDeJogo()) {
      jogadorAtual = jogadorAtual === "branco" ? "preto" : "branco";
    }
  }, 300);
}

function verificarDama(peca, casa) {
  const cor = peca.classList.contains("coelho-branco") ? "branco" : "preto";
  const linha = parseInt(casa.dataset.linha);

  if ((cor === "branco" && linha === 0) || (cor === "preto" && linha === 7)) {
    peca.classList.remove(`coelho-${cor}`);
    peca.classList.add(`dama-${cor}`);
  }
}

function getCasa(linha, coluna) {
  return document.querySelector(`.casa[data-linha='${linha}'][data-coluna='${coluna}']`);
}

function verificarFimDeJogo() {
  const brancas = document.querySelectorAll(".coelho-branco, .dama-branco").length;
  const pretas = document.querySelectorAll(".coelho-preto, .dama-preto").length;

  if (brancas === 0 || pretas === 0) {
    exibirMensagemFinal(brancas === 0 ? "Preto venceu!" : "Branco venceu!");
    return true;
  }

  if (brancas === 1 && pretas === 1) {
    exibirMensagemFinal("Empate!");
    return true;
  }

  return false;
}

function exibirMensagemFinal(msg) {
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
  mensagemFinal.style.display = "none";
});

criarTabuleiro();

