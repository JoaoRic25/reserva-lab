/**
 * server.js
 * Ponto de entrada: sobe o servidor HTTP. Uso: npm start
 * Camada: composição.
 */
const config = require('./config');
const app = require('./app');

app.listen(config.porta, () => {
  console.log(`ReservaLab rodando em http://localhost:${config.porta}`);
});
