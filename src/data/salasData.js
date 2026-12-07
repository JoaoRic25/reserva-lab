/**
 * data/salasData.js
 * Acesso ao banco para a tabela "salas" (CRUD completo). Só SQL aqui.
 * Camada: dados. Consultas sempre parametrizadas (veja usuariosData.js).
 */
const db = require('../db/conexao');

/** O SQLite guarda booleano como 0/1; aqui convertemos para true/false. */
function paraSala(linha) {
  return linha ? { ...linha, ativa: Boolean(linha.ativa) } : undefined;
}

/**
 * Lista salas, opcionalmente filtrando por tipo.
 * @param {string} [tipo] 'laboratorio' | 'sala' | undefined (todas)
 * @returns {Array<{id:number, nome:string, tipo:string, capacidade:number, ativa:boolean}>}
 */
function listar(tipo) {
  const filtro = tipo ?? null;
  return db
    .prepare(
      `SELECT id, nome, tipo, capacidade, ativa
         FROM salas
        WHERE (? IS NULL OR tipo = ?)
        ORDER BY tipo, nome`
    )
    .all(filtro, filtro)
    .map(paraSala);
}

/** @param {number} id @returns {object|undefined} a sala ou undefined se não existir */
function buscarPorId(id) {
  return paraSala(
    db.prepare('SELECT id, nome, tipo, capacidade, ativa FROM salas WHERE id = ?').get(id)
  );
}

/**
 * @param {{nome:string, tipo:string, capacidade:number, ativa:boolean}} dados
 * @returns {object} sala criada
 * @throws erro do driver se o nome já existir (UNIQUE)
 */
function criar({ nome, tipo, capacidade, ativa }) {
  const r = db
    .prepare('INSERT INTO salas (nome, tipo, capacidade, ativa) VALUES (?, ?, ?, ?)')
    .run(nome, tipo, capacidade, ativa ? 1 : 0);
  return buscarPorId(r.lastInsertRowid);
}

/**
 * @param {number} id
 * @param {{nome:string, tipo:string, capacidade:number, ativa:boolean}} dados
 * @returns {object} sala atualizada
 * @throws erro do driver se o nome novo já existir (UNIQUE)
 */
function atualizar(id, { nome, tipo, capacidade, ativa }) {
  db.prepare('UPDATE salas SET nome = ?, tipo = ?, capacidade = ?, ativa = ? WHERE id = ?')
    .run(nome, tipo, capacidade, ativa ? 1 : 0, id);
  return buscarPorId(id);
}

/**
 * @param {number} id
 * @throws erro do driver (FOREIGN KEY) se a sala tiver reservas
 */
function remover(id) {
  db.prepare('DELETE FROM salas WHERE id = ?').run(id);
}

module.exports = { listar, buscarPorId, criar, atualizar, remover };
