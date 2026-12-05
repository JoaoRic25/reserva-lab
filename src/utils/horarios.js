/**
 * utils/horarios.js
 * Define os blocos de horário reservável: 1 hora cada, das 07:00 às 22:00
 * (hora de início de 7 a 21). Usado pela validação e pela grade de horários.
 * Camada: utilitário compartilhado.
 */
const HORA_MIN = 7;
const HORA_MAX = 21;

/** Lista [7, 8, ..., 21], gerada com map para não repetir a faixa em dois lugares. */
const HORAS = Array.from({ length: HORA_MAX - HORA_MIN + 1 }, (_, i) => HORA_MIN + i);

/**
 * @param {number} hora hora de início (ex.: 8)
 * @returns {string} rótulo legível (ex.: "08:00 - 09:00")
 */
function rotuloHora(hora) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(hora)}:00 - ${p(hora + 1)}:00`;
}

module.exports = { HORA_MIN, HORA_MAX, HORAS, rotuloHora };
