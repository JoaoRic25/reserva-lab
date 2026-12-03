/**
 * config.js
 * Lê as variáveis de ambiente (arquivo .env) e as expõe de forma central.
 * Camada: configuração (nenhuma regra de negócio aqui).
 *
 * Segurança: o segredo do JWT vem do ambiente, nunca do código. Se faltar
 * ou for curto demais, o servidor se recusa a subir: é melhor falhar no
 * início do que rodar com um segredo fraco.
 */
const path = require('path');
require('dotenv').config();

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  console.error(
    '[config] JWT_SECRET ausente ou com menos de 32 caracteres.\n' +
    '         Copie .env.example para .env e preencha. Para gerar um segredo:\n' +
    '         node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
  );
  process.exit(1);
}

module.exports = {
  porta: Number(process.env.PORT) || 3000,
  jwtSecret,
  jwtExpiraEm: process.env.JWT_EXPIRA_EM || '2h',
  // Caminho absoluto, para funcionar de qualquer pasta em que o comando for rodado.
  dbArquivo: path.resolve(__dirname, '..', process.env.DB_ARQUIVO || 'data/reservas.db'),
};
