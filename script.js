const tabuleiro = document.getElementById("tabuleiro");
const tabuleiroArray = [];

// Função para criar o tabuleiro
function criarTabuleiro() {
    for (let i = 0; i < 64; i++) {
        const casa = document.createElement("div");
        tabuleiro.appendChild(casa);
        tabuleiroArray.push(casa);

        // Alternar cores das casas (clara e escura)
        if (Math.floor(i / 8) % 2 === 0) {
            if (i % 2 === 0) {
                casa.style.backgroundColor = "#D18B47"; // Casa escura
            } else {
                casa.style.backgroundColor = "#F0D9B5"; // Casa clara
            }
        } else {
            if (i % 2 === 0) {
                casa.style.backgroundColor = "#F0D9B5"; // Casa clara
            } else {
                casa.style.backgroundColor = "#D18B47"; // Casa escura
            }
        }

        // Adicionar as peças no tabuleiro
        if (i < 24 && (Math.floor(i / 8) + i % 2) % 2 !== 0) {
            criarPeça(i, "coelho", "player1");
        } else if (i > 39 && (Math.floor(i / 8) + i % 2) % 2 !== 0) {
            criarPeça(i, "coelho", "player2");
        }
    }
}

// Função para criar peças
function criarPeça(pos, tipo, jogador) {
    const peça = document.createElement("div");
    peça.classList.add("peça", tipo);
    peça.classList.add(jogador);
    tabuleiroArray[pos].appendChild(peça);

    // Função para selecionar e mover a peça
    peça.addEventListener("click", () => moverPeça(peça, pos));
}

// Função para movimentar as peças
let peçaSelecionada = null;
let posiçãoSelecionada = null;

function moverPeça(peça, pos) {
    if (peçaSelecionada) {
        if (validarMovimento(posiçãoSelecionada, pos)) {
            tabuleiroArray[pos].appendChild(peça);
            peçaSelecionada.classList.remove("selecionada");
            peçaSelecionada = null;
            posiçãoSelecionada = null;
        }
    } else {
        peça.classList.add("selecionada");
        peçaSelecionada = peça;
        posiçãoSelecionada = pos;
    }
}

// Função para validar movimento
function validarMovimento(posOrigem, posDestino) {
    const dif = Math.abs(posDestino - posOrigem);
    return dif === 7 || dif === 9; // Movimento válido em damas
}

// Função para verificar se a peça chegou ao fim e virar dama
function verificarDama(peça, pos) {
    if (pos < 8 && peça.classList.contains("player1")) {
        peça.classList.add("dama");
        const coroa = document.createElement("div");
        coroa.classList.add("coroa");
        peça.appendChild(coroa);
    } else if (pos > 55 && peça.classList.contains("player2")) {
        peça.classList.add("dama");
        const coroa = document.createElement("div");
        coroa.classList.add("coroa");
        peça.appendChild(coroa);
    }
}

// Chamada inicial para criar o tabuleiro
criarTabuleiro();
