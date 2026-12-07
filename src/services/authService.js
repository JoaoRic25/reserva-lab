/**
 * services/authService.js
 * Regras de negócio de cadastro, login e verificação de token (JWT).
 * Camada: serviços. Não conhece HTTP (req/res) nem SQL.
 */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const usuariosData = require('../data/usuariosData');
const { violouUnique } = require('../data/errosSql');
const { ErroDeRegra, ErroNaoAutorizado } = require('../utils/erros');
const v = require('../utils/validar');

// Custo do bcrypt: 10 rodadas é o equilíbrio usual entre segurança e velocidade.
const RODADAS_BCRYPT = 10;

// Hash de mentira, usado no login quando o e-mail não existe. Assim o servidor
// gasta o mesmo tempo nos dois casos e ninguém descobre, medindo o tempo de
// resposta, quais e-mails estão cadastrados.
const HASH_FALSO = bcrypt.hashSync('senha-falsa-para-igualar-o-tempo', RODADAS_BCRYPT);

/**
 * Cadastra um novo usuário.
 *
 * Segurança: o papel é SEMPRE 'aluno', ignorando qualquer "papel" enviado no
 * corpo. Se aceitássemos o papel do cliente, qualquer pessoa se cadastraria
 * como admin. Administradores só são criados pelo seed/banco.
 *
 * @param {{nome:string, email:string, senha:string}} corpo dados do formulário
 * @returns {Promise<{id:number, nome:string, email:string, papel:string}>} usuário criado
 * @throws {ErroValidacao} 400 se algum campo for inválido
 * @throws {ErroDeRegra} 409 se o e-mail já estiver cadastrado
 */
async function cadastrar(corpo = {}) {
  const nome = v.texto(corpo.nome, 'Nome', { min: 3, max: 80 });
  const email = v.email(corpo.email);
  const senha = v.senha(corpo.senha);

  if (usuariosData.buscarPorEmail(email)) throw new ErroDeRegra('Este e-mail já está cadastrado');

  // Senha guardada como hash bcrypt (com "sal" embutido), nunca em texto puro.
  const senhaHash = await bcrypt.hash(senha, RODADAS_BCRYPT);
  try {
    return usuariosData.criar({ nome, email, senhaHash, papel: 'aluno' });
  } catch (e) {
    // UNIQUE no banco cobre o caso de dois cadastros simultâneos com o mesmo e-mail.
    if (violouUnique(e)) throw new ErroDeRegra('Este e-mail já está cadastrado');
    throw e;
  }
}

/**
 * Autentica e devolve um token JWT.
 * A mensagem de erro é a mesma para e-mail inexistente e senha errada,
 * para não revelar quais e-mails existem.
 *
 * @param {{email:string, senha:string}} corpo credenciais
 * @returns {Promise<{token:string, usuario:{id:number, nome:string, email:string, papel:string}}>}
 * @throws {ErroValidacao} 400 se faltar e-mail ou senha
 * @throws {ErroNaoAutorizado} 401 se as credenciais forem inválidas
 */
async function login(corpo = {}) {
  const email = v.email(corpo.email);
  const senha = v.texto(corpo.senha, 'Senha', { min: 1, max: 72 });

  const usuario = usuariosData.buscarPorEmail(email);
  const confere = await bcrypt.compare(senha, usuario ? usuario.senha_hash : HASH_FALSO);
  if (!usuario || !confere) throw new ErroNaoAutorizado('E-mail ou senha inválidos');

  // O token leva só o id (campo "sub") e o papel; nunca a senha nem o hash.
  const token = jwt.sign({ papel: usuario.papel }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: String(usuario.id),
    expiresIn: config.jwtExpiraEm,
  });
  return {
    token,
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
  };
}

/**
 * Valida um token e devolve o usuário atual, lido do BANCO.
 *
 * Por que ler do banco e não confiar só no que está no token? Se o usuário
 * for removido ou mudar de papel, o token antigo deixa de valer na hora.
 * Também fixamos o algoritmo (HS256) na verificação, para impedir ataques que
 * trocam o algoritmo do token.
 *
 * @param {string} token JWT recebido no cabeçalho Authorization
 * @returns {{id:number, nome:string, email:string, papel:string}} usuário autenticado
 * @throws {ErroNaoAutorizado} 401 se o token for inválido, expirado ou de usuário inexistente
 */
function autenticarToken(token) {
  let dados;
  try {
    dados = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch (e) {
    throw new ErroNaoAutorizado('Sessão inválida ou expirada. Faça login novamente');
  }
  const usuario = usuariosData.buscarPorId(Number(dados.sub));
  if (!usuario) throw new ErroNaoAutorizado('Sessão inválida. Faça login novamente');
  return usuario;
}

module.exports = { cadastrar, login, autenticarToken };
