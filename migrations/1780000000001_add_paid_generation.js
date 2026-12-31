exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE public.mensagens
      ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free';

    CREATE TABLE IF NOT EXISTS public.pagamentos (
      id text PRIMARY KEY,
      purpose text NOT NULL CHECK (purpose IN ('author_creation', 'reader_view')),
      message_id text NULL,
      amount integer NOT NULL CHECK (amount IN (100, 1000)),
      provider_id text NOT NULL UNIQUE,
      br_code text NULL,
      qr_code text NULL,
      status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'expired', 'canceled', 'failed', 'refunded')),
      consumed_at timestamp with time zone NULL,
      created_at timestamp with time zone NOT NULL DEFAULT now(),
      updated_at timestamp with time zone NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS pagamentos_message_id_idx
      ON public.pagamentos (message_id);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS public.pagamentos_message_id_idx;
    DROP TABLE IF EXISTS public.pagamentos;
    ALTER TABLE public.mensagens DROP COLUMN IF EXISTS plan;
  `);
};
