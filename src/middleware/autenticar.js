/**
 * middleware/autenticar.js
 * Middleware próprio de autenticação: exige o cabeçalho
 *   Authorization: Bearer <token JWT>
 * e coloca o usuário em req.usuario. Todas as rotas protegidas passam por aqui.
 * Camada: middleware (HTTP). A verificação em si fica no authService.
 */
const authService = require('../services/authService');
const { ErroNaoAutorizado } = require('../utils/erros');

/** @type {import('express').RequestHandler} */
function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return next(new ErroNaoAutorizado('Faça login para continuar'));
  }
  try {
    req.usuario = authService.autenticarToken(token);
    return next();
  } catch (e) {
    return next(e);
  }
}

module.exports = autenticar;
