-- CreateEnum
CREATE TYPE "actor_type" AS ENUM ('USER', 'ANONYMOUS', 'SYSTEM');

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_type" "actor_type" NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID,
    "case_id" UUID,
    "before" JSONB,
    "after" JSONB,
    "ip" VARCHAR(45),
    "user_agent" TEXT,
    "request_id" VARCHAR(64) NOT NULL,
    "prev_hash" CHAR(64) NOT NULL,
    "hash" CHAR(64) NOT NULL,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id","occurred_at")
) PARTITION BY RANGE ("occurred_at");

-- CreateIndex
CREATE INDEX "audit_log_case_id_occurred_at_idx" ON "audit_log"("case_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_log_entity_type_entity_id_occurred_at_idx" ON "audit_log"("entity_type", "entity_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_log_actor_id_occurred_at_idx" ON "audit_log"("actor_id", "occurred_at");

-- Forbidding changes for the app_role
REVOKE UPDATE, DELETE, TRUNCATE ON "audit_log" FROM app_role;

-- Function for creating partitions
CREATE OR REPLACE FUNCTION audit_ensure_partitions(months_ahead int DEFAULT 3)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  m         date;
  part_name text;
  created   int := 0;
BEGIN
  -- защита от гонки при одновременном запуске джобы из нескольких инстансов
  PERFORM pg_advisory_xact_lock(hashtext('audit_ensure_partitions'));

  FOR i IN 0..months_ahead LOOP
    m         := (date_trunc('month', now() AT TIME ZONE 'UTC') + make_interval(months => i))::date;
    part_name := format('audit_log_%s', to_char(m, 'YYYY_MM'));

    IF to_regclass(format('public.%I', part_name)) IS NULL THEN
      EXECUTE format(
        'CREATE TABLE public.%I PARTITION OF public.audit_log FOR VALUES FROM (%L) TO (%L)',
        part_name,
        to_char(m, 'YYYY-MM-DD') || ' 00:00:00+00',                                -- границы строго в UTC
        to_char((m + interval '1 month')::date, 'YYYY-MM-DD') || ' 00:00:00+00'
      );
      created := created + 1;
    END IF;

    EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON public.%I FROM app_role', part_name);
  END LOOP;

  RETURN created;
END
$$;

-- Вызывать функцию может только app_role (и владелец), не PUBLIC
REVOKE ALL ON FUNCTION audit_ensure_partitions(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION audit_ensure_partitions(int) TO app_role;

-- First partitions: current month + 3 months ahead (call only by migrations)
SELECT audit_ensure_partitions(3);


