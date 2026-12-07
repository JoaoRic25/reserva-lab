/**
 * services/reservasService.js
 * Regras de negócio das reservas. É AQUI que o sistema garante a regra
 * principal: "sala com reserva no horário recusa a segunda".
 * Camada: serviços. Não conhece HTTP (req/res) nem SQL.
 *
 * Regras implementadas (todas verificadas no servidor):
 *   R1. Uma sala não pode ter duas reservas no mesmo dia e horário (409).
 *   R2. Cada usuário pode ter no máximo 2 reservas por dia (409).
 *   R3. Não é possível reservar um horário que já passou (400).
 *   R4. Sala desativada não aceita reservas (409).
 *   R5. Só o dono da reserva (ou um admin) pode ver ou cancelar a reserva (403).
 */
const reservasData = require('../data/reservasData');
const salasData = require('../data/salasData');
const { emTransacao } = require('../data/transacao');
const { violouUnique } = require('../data/errosSql');
const { ErroDeRegra, ErroNaoEncontrado, ErroProibido, ErroValidacao } = require('../utils/erros');
const v = require('../utils/validar');
const { hojeISO } = require('../utils/datas');
const { HORA_MIN, HORA_MAX } = require('../utils/horarios');

const LIMITE_RESERVAS_POR_DIA = 2;

/**
 * Cria uma reserva para o usuário autenticado.
 *
 * O id do usuário vem do TOKEN (parâmetro usuarioId), nunca do corpo da
 * requisição: se viesse do corpo, alguém poderia reservar em nome de outra pessoa.
 *
 * A contagem do limite diário (R2) e a gravação ficam na MESMA transação:
 * verificar antes e gravar depois, em passos separados, deixaria passar duas
 * requisições simultâneas. Além disso, o UNIQUE (sala, data, hora) do banco
 * garante a R1 mesmo que a verificação em código falhe.
 *
 * @param {number} usuarioId id do usuário autenticado
 * @param {{salaId:number, data:string, horaInicio:number, finalidade:string}} corpo
 * @returns {object} a reserva criada, com nome da sala e do usuário
 * @throws {ErroValidacao} 400 entrada inválida ou horário no passado (R3)
 * @throws {ErroNaoEncontrado} 404 sala inexistente
 * @throws {ErroDeRegra} 409 sala desativada (R4), horário ocupado (R1) ou limite diário (R2)
 */
function criar(usuarioId, corpo = {}) {
  const salaId = v.inteiro(corpo.salaId, 'salaId', { min: 1, max: Number.MAX_SAFE_INTEGER });
  const data = v.dataISO(corpo.data, 'data');
  const horaInicio = v.inteiro(corpo.horaInicio, 'horaInicio', { min: HORA_MIN, max: HORA_MAX });
  const finalidade = v.texto(corpo.finalidade, 'Finalidade', { min: 3, max: 200 });

  // R3: não reservar no passado (data anterior a hoje, ou hoje em hora que já começou).
  const hoje = hojeISO();
  if (data < hoje || (data === hoje && horaInicio <= new Date().getHours())) {
    throw new ErroValidacao('Não é possível reservar um horário que já passou');
  }

  const sala = salasData.buscarPorId(salaId);
  if (!sala) throw new ErroNaoEncontrado('Sala não encontrada');
  // R4
  if (!sala.ativa) throw new ErroDeRegra('Esta sala está desativada e não aceita reservas');

  return emTransacao(() => {
    // R2: limite de reservas por usuário por dia.
    if (reservasData.contarDoUsuarioNoDia(usuarioId, data) >= LIMITE_RESERVAS_POR_DIA) {
      throw new ErroDeRegra(`Você já atingiu o limite de ${LIMITE_RESERVAS_POR_DIA} reservas para este dia`);
    }
    // R1: mensagem amigável quando o horário já está ocupado.
    if (reservasData.buscarConflito(salaId, data, horaInicio)) {
      throw new ErroDeRegra('Esta sala já está reservada nesse horário');
    }
    try {
      const novoId = reservasData.criar({ salaId, usuarioId, data, horaInicio, finalidade });
      return reservasData.buscarDetalhePorId(novoId);
    } catch (e) {
      // Rede de segurança da R1: se outra requisição ocupou o horário no meio
      // do caminho, o UNIQUE do banco recusa e traduzimos para 409.
      if (violouUnique(e)) throw new ErroDeRegra('Esta sala já está reservada nesse horário');
      throw e;
    }
  });
}

/**
 * @param {number} usuarioId
 * @returns {object[]} reservas do próprio usuário
 */
function listarMinhas(usuarioId) {
  return reservasData.listarDoUsuario(usuarioId);
}

/**
 * Lista todas as reservas (uso exclusivo do administrador; a rota já exige o papel).
 * @param {string} [dataParam] filtro opcional por dia (AAAA-MM-DD)
 * @returns {object[]}
 * @throws {ErroValidacao} 400 se a data for inválida
 */
function listarTodas(dataParam) {
  const data = dataParam ? v.dataISO(dataParam, 'data') : null;
  return reservasData.listarTodas(data);
}

/**
 * Busca uma reserva conferindo o DONO (R5).
 *
 * Proteção contra IDOR (Insecure Direct Object Reference): sem esta conferência,
 * qualquer usuário logado leria ou cancelaria a reserva de outro apenas trocando
 * o número do id na URL.
 *
 * @param {{id:number, papel:string}} usuario usuário autenticado
 * @param {string|number} idParam id vindo da URL
 * @returns {object} a reserva
 * @throws {ErroValidacao} 400 | {ErroNaoEncontrado} 404 | {ErroProibido} 403 se não for o dono
 */
function obter(usuario, idParam) {
  const reserva = reservasData.buscarDetalhePorId(v.id(idParam));
  if (!reserva) throw new ErroNaoEncontrado('Reserva não encontrada');
  if (reserva.usuarioId !== usuario.id && usuario.papel !== 'admin') {
    throw new ErroProibido('Você só pode acessar as suas próprias reservas');
  }
  return reserva;
}

/**
 * Cancela uma reserva (somente o dono ou um admin; veja obter).
 * @param {{id:number, papel:string}} usuario
 * @param {string|number} idParam
 * @throws {ErroValidacao} 400 | {ErroNaoEncontrado} 404 | {ErroProibido} 403
 */
function cancelar(usuario, idParam) {
  const reserva = obter(usuario, idParam);
  reservasData.remover(reserva.id);
}

/**
 * Relatório de uso por sala (uso do administrador).
 * @returns {{totalGeral:number, porSala:object[]}}
 */
function relatorioPorSala() {
  const porSala = reservasData.resumoPorSala();
  // reduce: soma o total de reservas de todas as salas.
  const totalGeral = porSala.reduce((soma, linha) => soma + linha.totalReservas, 0);
  return { totalGeral, porSala };
}

module.exports = { criar, listarMinhas, listarTodas, obter, cancelar, relatorioPorSala };
