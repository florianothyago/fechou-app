PRAGMA foreign_keys=OFF;

CREATE TABLE "usuarios_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "profissional_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "usuarios_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "usuarios_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "usuarios_new" ("id", "email", "nome", "senha", "salon_id", "profissional_id", "created_at")
SELECT "id", "email", "nome", "senha", "salon_id", NULL, "created_at"
FROM "usuarios";

DROP TABLE "usuarios";
ALTER TABLE "usuarios_new" RENAME TO "usuarios";

CREATE TABLE "ledger_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salon_id" TEXT NOT NULL,
    "agendamento_id" TEXT,
    "tipo_movimento" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" REAL NOT NULL,
    "profissional_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ledger_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ledger_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ledger_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "ledger_new" ("id", "salon_id", "agendamento_id", "tipo_movimento", "descricao", "valor", "profissional_id", "created_at")
SELECT "id", "salon_id", "agendamento_id", "tipo_movimento", "descricao", "valor", "profissional_id", "created_at"
FROM "ledger";

DROP TABLE "ledger";
ALTER TABLE "ledger_new" RENAME TO "ledger";

CREATE UNIQUE INDEX IF NOT EXISTS "usuarios_email_key" ON "usuarios"("email");
CREATE INDEX IF NOT EXISTS "usuarios_salon_id_idx" ON "usuarios"("salon_id");
CREATE INDEX IF NOT EXISTS "usuarios_profissional_id_idx" ON "usuarios"("profissional_id");

CREATE INDEX IF NOT EXISTS "ledger_salon_id_idx" ON "ledger"("salon_id");
CREATE INDEX IF NOT EXISTS "ledger_agendamento_id_idx" ON "ledger"("agendamento_id");
CREATE INDEX IF NOT EXISTS "ledger_tipo_movimento_idx" ON "ledger"("tipo_movimento");

PRAGMA foreign_keys=ON;
