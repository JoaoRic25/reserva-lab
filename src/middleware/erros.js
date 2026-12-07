/**
 * middleware/erros.js
 * Tratamento CENTRALIZADO de erros: toda falha da API passa por aqui e vira uma
 * resposta JSON { erro: "mensagem" } com o status certo. Assim as rotas e os
 * serviços só lançam erros, sem montar respostas de erro cada um do seu jeito.
 * Camada: middleware (HTTP).
 */
const { ErroDeRegra } = require('../utils/erros');

/** Rota /api/... que não existe -> 404 em JSON. */
function rotaNaoEncontrada(req, res, next) {
  next(new ErroDeRegra('Rota não encontrada', 404));
}

/** Deve ser o ÚLTIMO middleware registrado (4 parâmetros = tratador de erros). */
// eslint-disable-next-line no-unused-vars
function tratadorDeErros(err, req, res, next) {
  // Erros previstos (regra, validação, login, permissão): status e mensagem próprios.
  if (err instanceof ErroDeRegra) {
    return res.status(err.status).json({ erro: err.message });
  }
  // JSON malformado ou grande demais, detectado pelo express.json().
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ erro: 'Corpo da requisição grande demais' });
  }
  // Qualquer outra coisa é bug nosso: registramos no servidor, mas NÃO vazamos
  // detalhes (stack, SQL) para o cliente.
  console.error('[erro inesperado]', err);
  return res.status(500).json({ erro: 'Erro interno do servidor' });
}

module.exports = { rotaNaoEncontrada, tratadorDeErros };
