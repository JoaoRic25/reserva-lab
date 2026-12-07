/**
 * app.js
 * Monta a aplicação Express: middlewares de segurança, arquivos do front end,
 * rotas da API e tratamento de erros. Não sobe o servidor (isso é do server.js).
 * Camada: composição.
 */
const path = require('path');
const express = require('express');
const helmet = require('helmet');

const authRoutes = require('./routes/authRoutes');
const salasRoutes = require('./routes/salasRoutes');
const reservasRoutes = require('./routes/reservasRoutes');
const { rotaNaoEncontrada, tratadorDeErros } = require('./middleware/erros');

const app = express();

// Segurança 1: helmet define cabeçalhos HTTP de proteção (CSP, X-Frame-Options,
// X-Content-Type-Options etc.). Desligamos só o "upgrade-insecure-requests",
// que faria o Safari tentar abrir o localhost por https e quebrar a página.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'upgrade-insecure-requests': null,
    },
  },
}));

// Segurança 2: limita o tamanho do corpo JSON (evita envio de payloads enormes).
app.use(express.json({ limit: '10kb' }));

// Front end (HTML, CSS e JS) servido pelo próprio Express, na mesma origem da API.
// Mesma origem = sem CORS aberto: navegadores bloqueiam, por padrão, outros sites
// de chamar esta API com as credenciais do usuário.
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/salas', salasRoutes);
app.use('/api/reservas', reservasRoutes);

// Ordem importa: primeiro o 404 da API, depois o tratador de erros (sempre por último).
app.use('/api', rotaNaoEncontrada);
app.use(tratadorDeErros);

module.exports = app;
