"use strict";

const { Pool } = require("pg");

// Cria o pool de conexão usando a mesma variável de ambiente do index.js
const defaultPool = new Pool({
  connectionString: process.env.DB_EXTERNA_DATABASE_URL,
  ssl: process.env.DB_EXTERNA_DATABASE_URL ? { rejectUnauthorized: false } : false,
});

class MessageStore {
  /**
   * @param {Pool} [pool] - Permite injetar um pool existente ou usar o padrão
   */
  constructor(pool = defaultPool) {
    this.pool = pool;
  }

  /**
   * Mapeia o retorno do banco (snake_case) para o formato esperado pela aplicação (camelCase)
   */
  _mapRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      ciphertext: row.ciphertext,
      salt: row.salt,
      iv: row.iv,
      authTag: row.authTag,
      plan: row.plan || "free",
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
    };
  }

  async list() {
    const query = `
      SELECT id, ciphertext, salt, iv, "authTag", "createdAt", plan
      FROM public.mensagens
      ORDER BY "createdAt" DESC;
    `;
    const result = await this.pool.query(query);
    return result.rows.map((row) => this._mapRow(row));
  }

  async findById(id) {
    if (!id) return null;
    const query = `
      SELECT id, ciphertext, salt, iv, "authTag", "createdAt", plan
      FROM public.mensagens
      WHERE id = $1
      LIMIT 1;
    `;
    const result = await this.pool.query(query, [id]);
    return this._mapRow(result.rows[0]);
  }

  async save(entry) {
    const createdAt = new Date().toISOString();
    const query = `
      INSERT INTO public.mensagens (id, ciphertext, salt, iv, "authTag", "createdAt", plan)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, ciphertext, salt, iv, "authTag", "createdAt", plan;
    `;
    const values = [
      entry.id,
      entry.ciphertext,
      entry.salt,
      entry.iv,
      entry.authTag,
      createdAt,
      entry.plan || "free",
    ];

    const result = await this.pool.query(query, values);
    return this._mapRow(result.rows[0]);
  }
}

module.exports = {
  MessageStore,
};
