'use strict';

const { readJson, sendJson } = require('../http/helpers');

const publicFields = ({ id, ciphertext, createdAt }) => ({ id, ciphertext, createdAt });

function apiController({ messages }) {
  return {
    async list(req, res) {
      const items = await messages.list();
      sendJson(res, 200, { items: items.map(publicFields) });
    },

    async create(req, res) {
      const body = await readJson(req);
      if (!body) return sendJson(res, 400, { error: 'JSON inválido.' });
      const texto = typeof body.texto === 'string' ? body.texto.trim() : '';
      const senha = typeof body.senha === 'string' ? body.senha : '';
      if (!texto || !senha) return sendJson(res, 400, { error: 'Informe texto e senha.' });
      
      const created = await messages.create(texto, senha);
      sendJson(res, 201, publicFields(created));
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
