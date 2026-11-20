-- CreateEnum
CREATE TYPE "case_stage_status" AS ENUM ('PENDING', 'ACTIVE', 'DONE', 'SKIPPED');

-- CreateTable
CREATE TABLE "case_stages" (
    "id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "status" "case_stage_status" NOT NULL DEFAULT 'PENDING',
    "planned_end" TIMESTAMPTZ(3),
    "actual_start" TIMESTAMPTZ(3),
    "actual_end" TIMESTAMPTZ(3),
    "client_note" TEXT NOT NULL,

    CONSTRAINT "case_stages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "case_stages_case_id_order_idx" ON "case_stages"("case_id", "order");

-- AddForeignKey
ALTER TABLE "case_stages" ADD CONSTRAINT "case_stages_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
