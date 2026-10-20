-- AlterTable
ALTER TABLE "mensagens_disparo" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lease_owner" TEXT,
ADD COLUMN     "lease_until" TIMESTAMP(3),
ADD COLUMN     "next_attempt_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "resultado_incerto" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "outbox_consumptions" (
    "salon_id" TEXT NOT NULL,
    "consumer_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROCESSANDO',
    "lease_owner" TEXT NOT NULL,
    "lease_until" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "reason" TEXT,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "outbox_consumptions_pkey" PRIMARY KEY ("salon_id","consumer_id","event_id")
);

-- CreateIndex
CREATE INDEX "outbox_consumptions_salon_id_consumer_id_status_lease_until_idx" ON "outbox_consumptions"("salon_id", "consumer_id", "status", "lease_until");

-- CreateIndex
CREATE UNIQUE INDEX "domain_event_outbox_salon_id_event_id_key" ON "domain_event_outbox"("salon_id", "event_id");

-- AddForeignKey
ALTER TABLE "outbox_consumptions" ADD CONSTRAINT "outbox_consumptions_salon_id_event_id_fkey" FOREIGN KEY ("salon_id", "event_id") REFERENCES "domain_event_outbox"("salon_id", "event_id") ON DELETE RESTRICT ON UPDATE CASCADE;
