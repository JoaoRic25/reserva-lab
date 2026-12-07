/**
 * middleware/exigirPapel.js
 * Autorização por papel: libera a rota só para os papéis informados.
 * Deve vir DEPOIS do middleware "autenticar" (que define req.usuario).
 * Camada: middleware (HTTP).
 *
 * Diferença importante: 401 = "não sei quem você é" (sem login);
 * 403 = "sei quem você é, mas você não pode fazer isso".
 */
const { ErroProibido } = require('../utils/erros');

/**
 * @param {...string} papeisPermitidos ex.: exigirPapel('admin')
 * @returns {import('express').RequestHandler}
 */
function exigirPapel(...papeisPermitidos) {
  return (req, res, next) => {
    if (!req.usuario || !papeisPermitidos.includes(req.usuario.papel)) {
      return next(new ErroProibido());
    }
    return next();
  };
}

module.exports = exigirPapel;
