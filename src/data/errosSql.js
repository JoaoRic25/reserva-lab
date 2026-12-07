/**
 * data/errosSql.js
 * Reconhece, a partir do erro lançado pelo driver, qual restrição do banco
 * foi violada. A camada de serviços usa isso para traduzir o erro técnico
 * em uma resposta de regra de negócio (409) em vez de um 500 genérico.
 * Camada: dados.
 */

/** @param {Error} e @returns {boolean} true se violou UNIQUE (ou chave primária) */
function violouUnique(e) {
  return Boolean(e) && (
    e.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    e.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
    /UNIQUE constraint failed/.test(e.message)
  );
}

/** @param {Error} e @returns {boolean} true se violou uma chave estrangeira */
function violouForeignKey(e) {
  return Boolean(e) && (
    e.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' ||
    /FOREIGN KEY constraint failed/.test(e.message)
  );
}

module.exports = { violouUnique, violouForeignKey };
