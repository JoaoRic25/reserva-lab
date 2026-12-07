/**
 * data/transacao.js
 * Permite que a camada de serviços execute vários passos como uma única
 * transação, sem conhecer SQL nem o driver: ou tudo é gravado, ou nada.
 * Se a função lançar erro, o banco desfaz (ROLLBACK) e o erro continua subindo.
 * Camada: dados.
 */
const db = require('../db/conexao');

/**
 * @template T
 * @param {() => T} funcao passos a executar dentro da transação
 * @returns {T} o retorno da função
 */
function emTransacao(funcao) {
  return db.transaction(funcao)();
}

module.exports = { emTransacao };
