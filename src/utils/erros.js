/**
 * utils/erros.js
 * Classes de erro da aplicação. Cada uma carrega o status HTTP que o
 * tratador central (middleware/erros.js) devolve ao cliente. Assim, a regra
 * "o que é erro do cliente e qual status usar" fica em um único lugar e
 * os serviços só precisam lançar o erro certo.
 * Camada: utilitário compartilhado.
 */

/** Violação de regra de negócio. Status padrão 409 (conflito). */
class ErroDeRegra extends Error {
  constructor(mensagem, status = 409) {
    super(mensagem);
    this.name = 'ErroDeRegra';
    this.status = status;
  }
}

/** Entrada inválida (tipo, formato ou faixa). Status 400. */
class ErroValidacao extends ErroDeRegra {
  constructor(mensagem) { super(mensagem, 400); this.name = 'ErroValidacao'; }
}

/** Usuário sem login válido. Status 401. */
class ErroNaoAutorizado extends ErroDeRegra {
  constructor(mensagem = 'Faça login para continuar') { super(mensagem, 401); this.name = 'ErroNaoAutorizado'; }
}

/** Usuário autenticado, mas sem permissão. Status 403. */
class ErroProibido extends ErroDeRegra {
  constructor(mensagem = 'Você não tem permissão para esta ação') { super(mensagem, 403); this.name = 'ErroProibido'; }
}

/** Recurso inexistente. Status 404. */
class ErroNaoEncontrado extends ErroDeRegra {
  constructor(mensagem = 'Recurso não encontrado') { super(mensagem, 404); this.name = 'ErroNaoEncontrado'; }
}

module.exports = { ErroDeRegra, ErroValidacao, ErroNaoAutorizado, ErroProibido, ErroNaoEncontrado };
