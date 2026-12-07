/**
 * middleware/envolver.js
 * Envolve um handler assíncrono para que qualquer erro (ou promise rejeitada)
 * seja entregue ao tratador central de erros. O Express 4 NÃO faz isso sozinho
 * para funções async: sem este wrapper, o erro viraria uma requisição pendurada.
 * Camada: middleware.
 *
 * @param {(req, res, next) => any} funcao handler da rota
 * @returns {(req, res, next) => void}
 */
function envolver(funcao) {
  return (req, res, next) => Promise.resolve(funcao(req, res, next)).catch(next);
}

module.exports = envolver;
