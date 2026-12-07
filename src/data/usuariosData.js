/**
 * data/usuariosData.js
 * Acesso ao banco para a tabela "usuarios". Só SQL aqui, sem regra de negócio.
 * Camada: dados.
 *
 * Segurança: TODAS as consultas usam parâmetros (?) e nunca concatenação de
 * texto. Assim o valor digitado pelo usuário é sempre tratado como DADO,
 * nunca como código SQL (previne SQL Injection).
 */
const db = require('../db/conexao');

/**
 * Busca usuário pelo e-mail, INCLUINDO o hash da senha (necessário no login).
 * @param {string} email e-mail já validado e em minúsculas
 * @returns {{id:number, nome:string, email:string, senha_hash:string, papel:string}|undefined}
 */
function buscarPorEmail(email) {
  return db
    .prepare('SELECT id, nome, email, senha_hash, papel FROM usuarios WHERE email = ?')
    .get(email);
}

/**
 * Busca usuário pelo id, SEM o hash da senha (para nunca vazar por engano).
 * @param {number} id
 * @returns {{id:number, nome:string, email:string, papel:string}|undefined}
 */
function buscarPorId(id) {
  return db
    .prepare('SELECT id, nome, email, papel FROM usuarios WHERE id = ?')
    .get(id);
}

/**
 * Insere um usuário.
 * @param {{nome:string, email:string, senhaHash:string, papel:string}} dados
 * @returns {{id:number, nome:string, email:string, papel:string}} usuário criado
 * @throws erro do driver se o e-mail já existir (UNIQUE)
 */
function criar({ nome, email, senhaHash, papel }) {
  const resultado = db
    .prepare('INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)')
    .run(nome, email, senhaHash, papel);
  return buscarPorId(resultado.lastInsertRowid);
}

module.exports = { buscarPorEmail, buscarPorId, criar };
