/**
 * utils/validar.js
 * Validação de TODA entrada vinda do usuário (corpo, URL e query string)
 * antes de usá-la: tipo, formato e faixa. Cada função devolve o valor já
 * limpo/convertido ou lança ErroValidacao (HTTP 400).
 * Camada: utilitário usado pelos serviços.
 *
 * Por que no servidor? A tela até valida, mas qualquer pessoa pode chamar
 * a API direto (curl, Postman) e pular a tela. Quem garante é o servidor.
 */
const { ErroValidacao } = require('./erros');
const { dataValida } = require('./datas');

/**
 * @param {unknown} valor entrada bruta
 * @param {string} campo nome para a mensagem de erro
 * @param {{min?: number, max?: number}} [limites] tamanho mínimo e máximo
 * @returns {string} texto sem espaços nas pontas
 * @throws {ErroValidacao} se não for texto ou estiver fora do tamanho
 */
function texto(valor, campo, { min = 1, max = 200 } = {}) {
  if (typeof valor !== 'string') throw new ErroValidacao(`${campo} deve ser um texto`);
  const limpo = valor.trim();
  if (limpo.length < min || limpo.length > max) {
    throw new ErroValidacao(`${campo} deve ter entre ${min} e ${max} caracteres`);
  }
  return limpo;
}

/**
 * @param {unknown} valor
 * @returns {string} e-mail em minúsculas (evita duplicar "Ana@x.com" e "ana@x.com")
 * @throws {ErroValidacao}
 */
function email(valor) {
  const e = texto(valor, 'E-mail', { min: 5, max: 120 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new ErroValidacao('E-mail inválido');
  return e;
}

/**
 * Política de senha: 8 a 72 caracteres, com letra e número.
 * O limite de 72 existe porque o bcrypt só considera os primeiros 72 bytes.
 * @param {unknown} valor
 * @returns {string} a própria senha (nunca é alterada nem registrada em log)
 * @throws {ErroValidacao}
 */
function senha(valor) {
  if (typeof valor !== 'string' || valor.length < 8 || valor.length > 72 ||
      !/[A-Za-z]/.test(valor) || !/\d/.test(valor)) {
    throw new ErroValidacao('A senha deve ter de 8 a 72 caracteres, com letras e números');
  }
  return valor;
}

/**
 * Converte e confere um número inteiro dentro de uma faixa. Aceita número
 * ou texto numérico (parâmetros de URL chegam sempre como texto).
 * @param {unknown} valor
 * @param {string} campo
 * @param {{min: number, max: number}} faixa
 * @returns {number}
 * @throws {ErroValidacao}
 */
function inteiro(valor, campo, { min, max }) {
  const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ErroValidacao(`${campo} deve ser um número inteiro entre ${min} e ${max}`);
  }
  return n;
}

/**
 * Valida o :id de uma URL (inteiro positivo).
 * @param {unknown} valor
 * @returns {number}
 * @throws {ErroValidacao}
 */
function id(valor) {
  return inteiro(valor, 'id', { min: 1, max: Number.MAX_SAFE_INTEGER });
}

/**
 * @param {unknown} valor
 * @param {string} campo
 * @returns {string} data ISO válida (AAAA-MM-DD)
 * @throws {ErroValidacao}
 */
function dataISO(valor, campo) {
  if (!dataValida(valor)) throw new ErroValidacao(`${campo} deve estar no formato AAAA-MM-DD e ser uma data real`);
  return valor;
}

module.exports = { texto, email, senha, inteiro, id, dataISO };
