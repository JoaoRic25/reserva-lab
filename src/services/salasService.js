/**
 * services/salasService.js
 * Regras de negócio das salas e laboratórios (CRUD + grade de disponibilidade).
 * Camada: serviços. Não conhece HTTP (req/res) nem SQL.
 */
const salasData = require('../data/salasData');
const reservasData = require('../data/reservasData');
const { violouUnique, violouForeignKey } = require('../data/errosSql');
const { ErroDeRegra, ErroNaoEncontrado, ErroValidacao } = require('../utils/erros');
const v = require('../utils/validar');
const { hojeISO } = require('../utils/datas');
const { HORAS, rotuloHora } = require('../utils/horarios');

const TIPOS = ['laboratorio', 'sala'];

/**
 * Valida o corpo de criação/edição de sala.
 * @param {object} corpo
 * @returns {{nome:string, tipo:string, capacidade:number, ativa:boolean}}
 * @throws {ErroValidacao}
 */
function validarSala(corpo = {}) {
  const nome = v.texto(corpo.nome, 'Nome', { min: 3, max: 80 });
  if (!TIPOS.includes(corpo.tipo)) throw new ErroValidacao("Tipo deve ser 'laboratorio' ou 'sala'");
  const capacidade = v.inteiro(corpo.capacidade, 'Capacidade', { min: 1, max: 500 });
  let ativa = true;
  if (corpo.ativa !== undefined) {
    if (typeof corpo.ativa !== 'boolean') throw new ErroValidacao('ativa deve ser true ou false');
    ativa = corpo.ativa;
  }
  return { nome, tipo: corpo.tipo, capacidade, ativa };
}

/**
 * @param {string} [tipo] filtro opcional ('laboratorio' ou 'sala')
 * @returns {object[]} salas
 * @throws {ErroValidacao} 400 se o tipo for desconhecido
 */
function listar(tipo) {
  if (tipo === undefined || tipo === '') return salasData.listar();
  if (!TIPOS.includes(tipo)) throw new ErroValidacao("Tipo deve ser 'laboratorio' ou 'sala'");
  return salasData.listar(tipo);
}

/**
 * @param {string|number} idParam id vindo da URL
 * @returns {object} a sala
 * @throws {ErroValidacao} 400 id inválido
 * @throws {ErroNaoEncontrado} 404 sala inexistente
 */
function obter(idParam) {
  const sala = salasData.buscarPorId(v.id(idParam));
  if (!sala) throw new ErroNaoEncontrado('Sala não encontrada');
  return sala;
}

/**
 * @param {object} corpo dados da nova sala
 * @returns {object} sala criada
 * @throws {ErroValidacao} 400 dados inválidos
 * @throws {ErroDeRegra} 409 já existe sala com esse nome
 */
function criar(corpo) {
  const dados = validarSala(corpo);
  try {
    return salasData.criar(dados);
  } catch (e) {
    if (violouUnique(e)) throw new ErroDeRegra('Já existe uma sala com esse nome');
    throw e;
  }
}

/**
 * Atualiza a sala inteira (PUT).
 * @param {string|number} idParam
 * @param {object} corpo
 * @returns {object} sala atualizada
 * @throws {ErroValidacao} 400 | {ErroNaoEncontrado} 404 | {ErroDeRegra} 409 nome duplicado
 */
function atualizar(idParam, corpo) {
  const sala = obter(idParam);
  const dados = validarSala(corpo);
  try {
    return salasData.atualizar(sala.id, dados);
  } catch (e) {
    if (violouUnique(e)) throw new ErroDeRegra('Já existe uma sala com esse nome');
    throw e;
  }
}

/**
 * Remove uma sala.
 *
 * Regra de negócio: sala com reservas não pode ser excluída (o histórico
 * ficaria sem sala). Quem garante é a FOREIGN KEY do banco; aqui só
 * traduzimos o erro técnico para uma mensagem clara (409).
 *
 * @param {string|number} idParam
 * @throws {ErroNaoEncontrado} 404 | {ErroDeRegra} 409 se houver reservas
 */
function remover(idParam) {
  const sala = obter(idParam);
  try {
    salasData.remover(sala.id);
  } catch (e) {
    if (violouForeignKey(e)) {
      throw new ErroDeRegra('A sala possui reservas e não pode ser excluída. Desative-a em vez disso');
    }
    throw e;
  }
}

/**
 * Monta a grade de horários de uma sala em um dia.
 * Cada horário fica 'livre', 'ocupado', 'passado' ou 'indisponivel' (sala desativada).
 *
 * @param {string|number} idParam
 * @param {string} dataParam data AAAA-MM-DD
 * @returns {{sala:{id:number, nome:string}, data:string, livres:number, horarios:object[]}}
 * @throws {ErroValidacao} 400 | {ErroNaoEncontrado} 404
 */
function disponibilidade(idParam, dataParam) {
  const sala = obter(idParam);
  const data = v.dataISO(dataParam, 'data');
  const ocupadas = new Set(reservasData.horasOcupadas(sala.id, data));
  const hoje = hojeISO();
  const horaAtual = new Date().getHours();

  const horarios = HORAS.map((hora) => {
    let status = 'livre';
    if (!sala.ativa) status = 'indisponivel';
    else if (data < hoje || (data === hoje && hora <= horaAtual)) status = 'passado';
    else if (ocupadas.has(hora)) status = 'ocupado';
    return { hora, rotulo: rotuloHora(hora), status };
  });

  return {
    sala: { id: sala.id, nome: sala.nome },
    data,
    livres: horarios.filter((h) => h.status === 'livre').length,
    horarios,
  };
}

module.exports = { listar, obter, criar, atualizar, remover, disponibilidade };
