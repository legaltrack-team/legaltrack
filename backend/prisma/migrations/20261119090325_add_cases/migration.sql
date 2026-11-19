-- RenameEnum (сохраняем существующие данные в process_templates)
ALTER TYPE "TemplateAuthorType" RENAME TO "template_author_type";
ALTER TYPE "TemplateStatus" RENAME TO "template_status";

-- CreateEnum
CREATE TYPE "client_link_status" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED');

-- CreateEnum
CREATE TYPE "case_status" AS ENUM ('DRAFT', 'AWAITING_ASSIGNMENT', 'IN_PROGRESS', 'WAITING', 'SUSPENDED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "cases" (
    "id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "case_type_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "status" "case_status" NOT NULL DEFAULT 'DRAFT',
    "client_id" UUID,
    "client_link_status" "client_link_status" NOT NULL DEFAULT 'PENDING',
    "firm_id" UUID,
    "lawyer_id" UUID,
    "opened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cases_number_key" ON "cases"("number");

-- CreateIndex
CREATE INDEX "cases_client_id_status_idx" ON "cases"("client_id", "status");

-- CreateIndex
CREATE INDEX "cases_lawyer_id_status_idx" ON "cases"("lawyer_id", "status");

-- CreateIndex
CREATE INDEX "cases_firm_id_status_idx" ON "cases"("firm_id", "status");

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_case_type_id_fkey" FOREIGN KEY ("case_type_id") REFERENCES "case_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "process_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_lawyer_id_fkey" FOREIGN KEY ("lawyer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "firms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
