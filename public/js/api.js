/**
 * js/api.js
 * Camada do front que conversa com a API usando fetch. Devolve os dados já
 * convertidos de JSON ou lança Error com a MENSAGEM que a API enviou (campo
 * "erro"), para a tela poder exibi-la ao usuário.
 *
 * O token JWT fica no sessionStorage (some ao fechar a aba). Troca consciente:
 * é mais simples que cookie HttpOnly e, como a tela só usa textContent e a
 * política de segurança do helmet bloqueia scripts externos, o risco de XSS
 * roubar o token fica reduzido. Veja "Limitações" no README.
 */
const Api = (() => {
  const CHAVE_TOKEN = 'reservalab_token';

  const obterToken = () => sessionStorage.getItem(CHAVE_TOKEN);
  const guardarToken = (token) => sessionStorage.setItem(CHAVE_TOKEN, token);
  const limparToken = () => sessionStorage.removeItem(CHAVE_TOKEN);

  /**
   * @param {string} caminho ex.: '/salas' (o prefixo /api é adicionado aqui)
   * @param {{metodo?: string, corpo?: object}} [opcoes]
   * @returns {Promise<any>} dados da resposta (null quando o status é 204)
   * @throws {Error} com a mensagem da API, ou de falha de conexão
   */
  async function chamar(caminho, { metodo = 'GET', corpo } = {}) {
    const cabecalhos = {};
    if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
    const token = obterToken();
    if (token) cabecalhos.Authorization = `Bearer ${token}`;

    let resposta;
    try {
      resposta = await fetch(`/api${caminho}`, {
        method: metodo,
        headers: cabecalhos,
        body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      });
    } catch (e) {
      throw new Error('Não foi possível conectar ao servidor. Verifique se ele está rodando');
    }

    if (resposta.status === 204) return null;
    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
      // 401 com token guardado = sessão expirada: avisa a tela para voltar ao login.
      if (resposta.status === 401 && token) document.dispatchEvent(new Event('sessao-expirada'));
      throw new Error(dados.erro || `Erro ${resposta.status}`);
    }
    return dados;
  }

  return { chamar, obterToken, guardarToken, limparToken };
})();
