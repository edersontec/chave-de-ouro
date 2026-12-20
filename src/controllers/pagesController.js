'use strict';

const { URLSearchParams } = require('node:url');

const { readBody, parseCookies, sendHtml, redirect } = require('../http/helpers');
const {
  renderHome,
  renderAbout,
  renderNewForm,
  renderCipherView,
  renderPasswordPrompt,
  renderRevealedText,
  renderNotFound,
} = require('../views/views');

const VALID_ID_RE = /^[A-Za-z0-9]{6,32}$/;
const NO_STORE = { 'Cache-Control': 'no-store' };

function pagesController({ messages, tokens }) {
  /** Devolve o registro ou responde 404 e devolve null. */
  async function findOr404(res, id) {
    const record = VALID_ID_RE.test(id) ? await messages.find(id) : null;
    if (!record) sendHtml(res, 404, renderNotFound());
    return record;
  }

  return {
    home: async (req, res) => sendHtml(res, 200, renderHome(await messages.list())),
    about: (req, res) => sendHtml(res, 200, renderAbout()),
    newForm: (req, res) => sendHtml(res, 200, renderNewForm()),

    async create(req, res) {
      const params = new URLSearchParams(await readBody(req));
      const texto = (params.get('texto') || '').trim();
      const senha = params.get('senha') || '';

      if (!texto) {
        return sendHtml(res, 400, renderNewForm({ error: 'Digite um texto legível para criptografar.', texto }));
      }
      if (!senha) {
        return sendHtml(res, 400, renderNewForm({ error: 'Digite uma senha combinada.', texto }));
      }

      const created = await messages.create(texto, senha);
      redirect(res, `/${created.id}`);
    },

    async show(req, res, [id]) {
      const record = await findOr404(res, id);
      if (record) sendHtml(res, 200, renderCipherView(record));
    },

    async passwordForm(req, res, [id]) {
      if (await findOr404(res, id)) {
        sendHtml(res, 200, renderPasswordPrompt({ id }), NO_STORE);
      }
    },

    async unlock(req, res, [id]) {
      const record = await findOr404(res, id);
      if (!record) return;
      const senha = new URLSearchParams(await readBody(req)).get('senha') || '';

      if (!senha) {
        return sendHtml(res, 400, renderPasswordPrompt({ id, error: 'Informe a senha para descriptografar.' }), NO_STORE);
      }
      try {
        const token = tokens.issue(id, messages.decrypt(record, senha));
        redirect(res, `/${id}/texto`, [
          `reveal_token=${encodeURIComponent(token)}; Path=/${id}; HttpOnly; SameSite=Lax; Max-Age=300`,
        ]);
      } catch {
        sendHtml(res, 401, renderPasswordPrompt({ id, error: '❌ Senha incorreta. Tente novamente.' }), NO_STORE);
      }
    },

    async revealed(req, res, [id]) {
      if (!(await findOr404(res, id))) return;
      const revealed = tokens.get(parseCookies(req.headers.cookie).reveal_token);
      if (!revealed || revealed.id !== id) return redirect(res, `/${id}/senha`);
      sendHtml(res, 200, renderRevealedText({ id, plaintext: revealed.plaintext }), NO_STORE);
    },

    notFound: (req, res) => sendHtml(res, 404, renderNotFound('Página não encontrada.')),
    error: (res, statusCode) =>
      sendHtml(res, statusCode, renderNotFound('Ocorreu um erro ao processar a requisição.')),
  };
}

module.exports = { pagesController };
