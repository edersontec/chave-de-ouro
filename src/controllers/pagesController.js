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
  renderBillingPage,
  renderBillingInfo,
} = require('../views/views');
const { createPayment } = require('../models/payments');

const VALID_ID_RE = /^[A-Za-z0-9]{6,32}$/;
const NO_STORE = { 'Cache-Control': 'no-store' };

function pagesController({ messages, tokens, payments, provider }) {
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
      const texto = params.get('texto') || '';
      const senha = params.get('senha') || '';
      const plan = params.get('plan') || 'free';

      if (!texto.trim()) {
        return sendHtml(res, 400, renderNewForm({ error: 'Digite um texto legível para criptografar.', texto }));
      }
      if (!senha) {
        return sendHtml(res, 400, renderNewForm({ error: 'Digite uma senha combinada.', texto }));
      }

      const count = [...texto.normalize('NFC')].length;
      if (count > 50 && !['free_limited', 'author_paid', 'reader_paid'].includes(plan)) {
        return sendHtml(res, 400, renderNewForm({ error: 'Escolha uma modalidade para textos acima de 50 caracteres.', texto }));
      }
      if (plan === 'author_paid') {
        const paymentId = params.get('paymentId') || '';
        const payment = await payments.find(paymentId);
        if (!payment || payment.purpose !== 'author_creation') {
          return sendHtml(res, 400, renderNewForm({ error: 'Cobrança inválida. Selecione a modalidade novamente.', texto }));
        }
        if (payment.status !== 'paid' || payment.consumedAt) {
          if (payment.status !== 'pending') {
            return sendHtml(res, 400, renderNewForm({ error: 'A cobrança expirou ou já foi utilizada. Inicie outra cobrança.', texto }));
          }
          return sendHtml(res, 402, renderBillingPage({ paymentId, purpose: 'author_creation', texto, senha,
            error: 'O pagamento ainda não foi confirmado. Aguarde e tente novamente.' }), NO_STORE);
        }
        const consumed = await payments.consume(paymentId, 'author_creation');
        if (!consumed) return sendHtml(res, 402, renderNewForm({ error: 'Este pagamento já foi usado ou expirou.' }), NO_STORE);
      }
      const created = await messages.create(texto, senha, plan);
      redirect(res, `/${created.id}`);
    },

    async show(req, res, [id]) {
      const record = await findOr404(res, id);
      if (record) sendHtml(res, 200, renderCipherView(record));
    },

    async passwordForm(req, res, [id]) {
      const record = await findOr404(res, id);
      if (record) {
        sendHtml(res, 200, renderPasswordPrompt({ id, readerPaid: record.plan === 'reader_paid' }), NO_STORE);
      }
    },

    async unlock(req, res, [id]) {
      const record = await findOr404(res, id);
      if (!record) return;
      const senha = new URLSearchParams(await readBody(req)).get('senha') || '';

      if (!senha) {
        return sendHtml(res, 400, renderPasswordPrompt({ id, error: 'Informe a senha para descriptografar.', readerPaid: record.plan === 'reader_paid' }), NO_STORE);
      }
      let plaintext;
      try {
        plaintext = messages.decrypt(record, senha);
      } catch {
        return sendHtml(res, 401, renderPasswordPrompt({ id, error: '❌ Senha incorreta. Tente novamente.', readerPaid: record.plan === 'reader_paid' }), NO_STORE);
      }
      if (record.plan === 'reader_paid') {
        try {
          const payment = await createPayment(payments, provider, 'reader_view', id, 100);
          return sendHtml(res, 200, renderBillingPage({ paymentId: payment.id, purpose: 'reader_view', messageId: id, senha }), NO_STORE);
        } catch (error) {
          return sendHtml(res, error.statusCode || 502, renderPasswordPrompt({ id,
            error: error.message || 'Não foi possível iniciar o Pix.', readerPaid: true }), NO_STORE);
        }
      }
      const token = tokens.issue(id, plaintext);
      redirect(res, `/${id}/texto`, [
        `reveal_token=${encodeURIComponent(token)}; Path=/${id}; HttpOnly; SameSite=Lax; Max-Age=300`,
      ]);
    },

    async paidUnlock(req, res, [id]) {
      const record = await findOr404(res, id);
      if (!record) return;
      const params = new URLSearchParams(await readBody(req));
      const paymentId = params.get('paymentId') || '';
      const senha = params.get('senha') || '';
      const payment = await payments.find(paymentId);
      if (!payment || payment.purpose !== 'reader_view' || payment.messageId !== id) return redirect(res, `/${id}/senha`);
      if (payment.status !== 'paid' || payment.consumedAt) {
        if (payment.status !== 'pending') return redirect(res, `/${id}/senha`);
        return sendHtml(res, 402, renderBillingPage({ paymentId, purpose: 'reader_view', messageId: id, senha,
          error: 'O pagamento ainda não foi confirmado. Aguarde e tente novamente.' }), NO_STORE);
      }
      try {
        const plaintext = messages.decrypt(record, senha);
        const consumed = await payments.consume(paymentId, 'reader_view');
        if (!consumed) return redirect(res, `/${id}/senha`);
        const token = tokens.issue(id, plaintext, false);
        redirect(res, `/${id}/texto`, [`reveal_token=${encodeURIComponent(token)}; Path=/${id}; HttpOnly; SameSite=Lax; Max-Age=300`]);
      } catch {
        sendHtml(res, 401, renderBillingPage({ paymentId, purpose: 'reader_view', messageId: id, senha,
          error: 'Senha incorreta. O pagamento permanece associado a esta tentativa.' }), NO_STORE);
      }
    },

    billingInfo: (req, res) => sendHtml(res, 200, renderBillingInfo()),

    async revealed(req, res, [id]) {
      if (!(await findOr404(res, id))) return;
      const revealed = tokens.get(parseCookies(req.headers.cookie).reveal_token);
      if (!revealed || revealed.id !== id) return redirect(res, `/${id}/senha`);
      sendHtml(res, 200, renderRevealedText({ id, plaintext: revealed.plaintext, allowShare: revealed.allowShare }), NO_STORE);
    },

    notFound: (req, res) => sendHtml(res, 404, renderNotFound('Página não encontrada.')),
    error: (res, statusCode) =>
      sendHtml(res, statusCode, renderNotFound('Ocorreu um erro ao processar a requisição.')),
  };
}

module.exports = { pagesController };
