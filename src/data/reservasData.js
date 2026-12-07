/**
 * data/reservasData.js
 * Acesso ao banco para a tabela "reservas". Só SQL aqui, sem regra de negócio.
 * Camada: dados. Consultas sempre parametrizadas (veja usuariosData.js).
 */
const db = require('../db/conexao');

// Consulta-base com JOIN: junta a reserva com o nome da sala e do usuário,
// para a API devolver tudo de uma vez (em vez de uma consulta por linha).
const SELECT_DETALHADO = `
  SELECT r.id,
         r.data,
         r.hora_inicio AS horaInicio,
         r.finalidade,
         r.criada_em   AS criadaEm,
         s.id          AS salaId,
         s.nome        AS salaNome,
         s.tipo        AS salaTipo,
         u.id          AS usuarioId,
         u.nome        AS usuarioNome
    FROM reservas r
    JOIN salas    s ON s.id = r.sala_id
    JOIN usuarios u ON u.id = r.usuario_id`;

/**
 * Insere uma reserva.
 * @param {{salaId:number, usuarioId:number, data:string, horaInicio:number, finalidade:string}} dados
 * @returns {number} id da reserva criada
 * @throws erro do driver (UNIQUE) se a sala já estiver reservada nesse horário
 */
function criar({ salaId, usuarioId, data, horaInicio, finalidade }) {
  const r = db
    .prepare('INSERT INTO reservas (sala_id, usuario_id, data, hora_inicio, finalidade) VALUES (?, ?, ?, ?, ?)')
    .run(salaId, usuarioId, data, horaInicio, finalidade);
  return Number(r.lastInsertRowid);
}

/** @param {number} id @returns {object|undefined} reserva com nome da sala e do usuário */
function buscarDetalhePorId(id) {
  return db.prepare(`${SELECT_DETALHADO} WHERE r.id = ?`).get(id);
}

/**
 * Procura reserva existente no mesmo horário da mesma sala.
 * @returns {{id:number}|undefined}
 */
function buscarConflito(salaId, data, horaInicio) {
  return db
    .prepare('SELECT id FROM reservas WHERE sala_id = ? AND data = ? AND hora_inicio = ?')
    .get(salaId, data, horaInicio);
}

/**
 * AGREGAÇÃO (COUNT): quantas reservas o usuário já tem em um dia.
 * @returns {number}
 */
function contarDoUsuarioNoDia(usuarioId, data) {
  return db
    .prepare('SELECT COUNT(*) AS total FROM reservas WHERE usuario_id = ? AND data = ?')
    .get(usuarioId, data).total;
}

/** @returns {number[]} horas de início já ocupadas na sala, no dia */
function horasOcupadas(salaId, data) {
  return db
    .prepare('SELECT hora_inicio FROM reservas WHERE sala_id = ? AND data = ?')
    .all(salaId, data)
    .map((linha) => linha.hora_inicio);
}

/** @returns {object[]} reservas de um usuário, da mais próxima para a mais distante */
function listarDoUsuario(usuarioId) {
  return db
    .prepare(`${SELECT_DETALHADO} WHERE r.usuario_id = ? ORDER BY r.data, r.hora_inicio`)
    .all(usuarioId);
}

/**
 * @param {string|null} data filtra por dia (AAAA-MM-DD) ou null para todas
 * @returns {object[]} todas as reservas (uso do administrador)
 */
function listarTodas(data) {
  return db
    .prepare(`${SELECT_DETALHADO} WHERE (? IS NULL OR r.data = ?) ORDER BY r.data, r.hora_inicio`)
    .all(data, data);
}

/** @param {number} id */
function remover(id) {
  db.prepare('DELETE FROM reservas WHERE id = ?').run(id);
}

/**
 * JOIN + AGREGAÇÃO (COUNT, GROUP BY): total de reservas por sala.
 * LEFT JOIN mantém no relatório as salas que ainda não têm nenhuma reserva.
 * @returns {Array<{salaId:number, salaNome:string, totalReservas:number, usuariosDistintos:number}>}
 */
function resumoPorSala() {
  return db
    .prepare(
      `SELECT s.id   AS salaId,
              s.nome AS salaNome,
              COUNT(r.id)                  AS totalReservas,
              COUNT(DISTINCT r.usuario_id) AS usuariosDistintos
         FROM salas s
         LEFT JOIN reservas r ON r.sala_id = s.id
        GROUP BY s.id, s.nome
        ORDER BY totalReservas DESC, s.nome`
    )
    .all();
}

module.exports = {
  criar, buscarDetalhePorId, buscarConflito, contarDoUsuarioNoDia,
  horasOcupadas, listarDoUsuario, listarTodas, remover, resumoPorSala,
};
