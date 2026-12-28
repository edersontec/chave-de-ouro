'use strict';

const { readJson, sendJson } = require('../http/helpers');

const publicFields = ({ id, ciphertext, createdAt }) => ({ id, ciphertext, createdAt });

function apiController({ messages, payments, provider }) {
  return {
    async list(req, res) {
      const items = await messages.list();
      sendJson(res, 200, { items: items.map(publicFields) });
    },

    async create(req, res) {
      const body = await readJson(req);
      if (!body) return sendJson(res, 400, { error: 'JSON inválido.' });
      const texto = typeof body.texto === 'string' ? body.texto : '';
      const senha = typeof body.senha === 'string' ? body.senha : '';
      if (!texto.trim() || !senha) return sendJson(res, 400, { error: 'Informe texto e senha.' });
      
      const plan = typeof body.plan === 'string' ? body.plan : 'free';
      if (plan === 'author_paid') {
        const paymentId = typeof body.paymentId === 'string' ? body.paymentId : '';
        const payment = paymentId ? await payments.find(paymentId) : null;
        if (!payment || payment.purpose !== 'author_creation' || payment.status !== 'paid' || payment.consumedAt) {
          return sendJson(res, 402, { error: 'Confirme o Pix de R$ 10,00 antes de criar o texto completo.' });
        }
        const consumed = await payments.consume(paymentId, 'author_creation');
        if (!consumed) return sendJson(res, 402, { error: 'Este pagamento já foi usado ou expirou.' });
      }
      const created = await messages.create(texto, senha, plan);
      sendJson(res, 201, publicFields(created));
    },

    async createPayment(req, res) {
      const body = await readJson(req);
      if (!body || !['author_creation'].includes(body.purpose)) {
        return sendJson(res, 400, { error: 'Modalidade de cobrança inválida.' });
      }
      const { createPayment } = require('../models/payments');
      const payment = await createPayment(payments, provider, body.purpose, null, 1000);
      sendJson(res, 201, { id: payment.id, status: payment.status, brCode: payment.brCode, qrCode: payment.qrCode });
    },

    async paymentStatus(req, res, [id]) {
      const payment = await payments.find(id);
      if (!payment) return sendJson(res, 404, { error: 'Cobrança não encontrada.' });
      sendJson(res, 200, { status: payment.status, brCode: payment.brCode, qrCode: payment.qrCode });
    },

    async show(req, res, [id]) {
      const record = await messages.find(id);
      if (!record) return sendJson(res, 404, { error: 'Texto cifrado não encontrado.' });
      sendJson(res, 200, publicFields(record));
    },

    async decrypt(req, res, [id]) {
      const record = await messages.find(id);
      if (!record) return sendJson(res, 404, { error: 'Texto cifrado não encontrado.' });
      const body = await readJson(req);
      if (!body) return sendJson(res, 400, { error: 'JSON inválido.' });
      const senha = typeof body.senha === 'string' ? body.senha : '';
      if (!senha) return sendJson(res, 400, { error: 'Informe a senha.' });
      try {
        sendJson(res, 200, { id: record.id, texto: messages.decrypt(record, senha) });
      } catch {
        sendJson(res, 401, { error: 'Senha incorreta.' });
      }
    },
  };
}

module.exports = { apiController };
