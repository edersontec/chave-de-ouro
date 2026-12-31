exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS public.mensagens (
      id character varying PRIMARY KEY DEFAULT gen_random_uuid(),
      codigo_link character varying,
      ciphertext text NOT NULL,
      salt text NOT NULL,
      iv text NOT NULL,
      "authTag" character varying NOT NULL DEFAULT 'AES-256-GCM',
      "createdAt" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
};

// Baseline: this table predates migrations in existing installations.
exports.down = () => {};
