"use strict";

const crypto = require("node:crypto");
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DB_EXTERNA_DATABASE_URL,
  ssl: process.env.DB_EXTERNA_DATABASE_URL ? { rejectUnauthorized: false } : false,
});

class PaymentStore {
  constructor(db = pool) { this.db = db; }

  async create({ id, purpose, messageId, amount, providerId, brCode, qrCode }) {
    const result = await this.db.query(`
      INSERT INTO public.pagamentos (id, purpose, message_id, amount, provider_id, br_code, qr_code, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending') RETURNING *;
    `, [id, purpose, messageId, amount, providerId, brCode || null, qrCode || null]);
    return this._map(result.rows[0]);
  }

  _map(row) {
    if (!row) return null;
    return { id: row.id, purpose: row.purpose, messageId: row.message_id, amount: row.amount,
      providerId: row.provider_id, brCode: row.br_code, qrCode: row.qr_code,
      status: row.status, consumedAt: row.consumed_at };
  }

  async find(id) {
    await this.expirePending(id);
    const result = await this.db.query("SELECT * FROM public.pagamentos WHERE id = $1", [id]);
    return this._map(result.rows[0]);
  }

  async complete(providerId, amount) {
    const result = await this.db.query(`
      UPDATE public.pagamentos SET status = 'paid', updated_at = now()
      WHERE provider_id = $1 AND amount = $2 AND status = 'pending' RETURNING id;
    `, [providerId, amount]);
    return result.rowCount;
  }

  async expirePending(id) {
    await this.db.query(`UPDATE public.pagamentos SET status = 'expired', updated_at = now()
      WHERE id = $1 AND status = 'pending' AND created_at < now() - interval '30 minutes'`, [id]);
  }

  async refund(providerId) {
    await this.db.query(`UPDATE public.pagamentos SET status = 'refunded', updated_at = now()
      WHERE provider_id = $1 AND status = 'paid'`, [providerId]);
  }

  async consume(id, purpose) {
    const result = await this.db.query(`
      UPDATE public.pagamentos SET consumed_at = now(), updated_at = now()
      WHERE id = $1 AND purpose = $2 AND status = 'paid' AND consumed_at IS NULL
      RETURNING *;
    `, [id, purpose]);
    return this._map(result.rows[0]);
  }
}

class AbacatePay {
  constructor({ apiKey = process.env.ABACATEPAY_API_KEY, baseUrl = "https://api.abacatepay.com/v2" } = {}) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  async createPix(amount, intentId) {
    if (!this.apiKey) {
      const error = new Error("Pagamentos Pix ainda não estão configurados.");
      error.statusCode = 503;
      throw error;
    }
    const response = await fetch(`${this.baseUrl}/transparents/create`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ method: "PIX", data: { amount, expiresIn: 1800, metadata: { intentId } } }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.data?.id) {
      const error = new Error("Não foi possível iniciar o Pix. Tente novamente.");
      error.statusCode = 502;
      throw error;
    }
    return payload.data;
  }
}

async function createPayment(payments, provider, purpose, messageId, amount) {
  const id = crypto.randomBytes(24).toString("hex");
  const remote = await provider.createPix(amount, id);
  return payments.create({ id, purpose, messageId, amount, providerId: remote.id,
    brCode: remote.brCode, qrCode: remote.brCodeBase64 || remote.qrCode });
}

module.exports = { PaymentStore, AbacatePay, createPayment };
