-- CreateTable
CREATE TABLE "idempotent_operations" (
    "salon_id" TEXT NOT NULL,
    "operation_scope" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "request_fingerprint" TEXT NOT NULL,
    "result" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotent_operations_pkey" PRIMARY KEY ("salon_id","operation_scope","operation_id")
);

-- CreateTable
CREATE TABLE "domain_event_outbox" (
    "event_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "salon_id" TEXT NOT NULL,
    "aggregate_type" TEXT NOT NULL,
    "aggregate_id" TEXT NOT NULL,
    "operation_scope" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "event_index" INTEGER NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "domain_event_outbox_pkey" PRIMARY KEY ("event_id")
);

-- CreateIndex
CREATE INDEX "domain_event_outbox_salon_id_created_at_event_id_idx" ON "domain_event_outbox"("salon_id", "created_at", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "domain_event_outbox_salon_id_operation_scope_operation_id_e_key" ON "domain_event_outbox"("salon_id", "operation_scope", "operation_id", "event_index");

-- AddForeignKey
ALTER TABLE "idempotent_operations" ADD CONSTRAINT "idempotent_operations_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "domain_event_outbox" ADD CONSTRAINT "domain_event_outbox_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "domain_event_outbox" ADD CONSTRAINT "domain_event_outbox_salon_id_operation_scope_operation_id_fkey" FOREIGN KEY ("salon_id", "operation_scope", "operation_id") REFERENCES "idempotent_operations"("salon_id", "operation_scope", "operation_id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "domain_event_outbox" ADD CONSTRAINT "event_version_index_valid" CHECK (schema_version = 1 AND event_index >= 0);
ALTER TABLE "domain_event_outbox" ADD CONSTRAINT "event_payload_tenant_matches" CHECK (payload->>'salonId' = salon_id AND payload->>'agendamentoId' = aggregate_id);
