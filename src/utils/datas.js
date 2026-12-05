/**
 * utils/datas.js
 * Funções puras para trabalhar com datas no formato ISO "AAAA-MM-DD".
 * Camada: utilitário compartilhado.
 *
 * Por que trabalhar com texto e não com Date? Porque a data da reserva é
 * "um dia do calendário", sem fuso horário. Comparar "2026-12-10" com
 * "2026-12-09" como texto funciona (ordem alfabética = ordem cronológica)
 * e evita bugs de fuso horário.
 */

/** @param {Date} d @returns {string} data local no formato AAAA-MM-DD */
function formatar(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** @returns {string} a data de hoje (horário local do servidor) */
function hojeISO() {
  return formatar(new Date());
}

/**
 * Confere formato E existência real da data (rejeita 2026-02-31).
 * @param {string} texto
 * @returns {boolean}
 */
function dataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/**
 * Soma (ou subtrai) dias a uma data ISO.
 * @param {string} iso data base
 * @param {number} dias quantidade de dias
 * @returns {string} nova data ISO
 */
function adicionarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  return formatar(new Date(a, m - 1, d + dias));
}

module.exports = { hojeISO, dataValida, adicionarDias };
