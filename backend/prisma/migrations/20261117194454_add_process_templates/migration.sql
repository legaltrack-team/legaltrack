-- CreateEnum
CREATE TYPE "TemplateAuthorType" AS ENUM ('SYSTEM', 'USER', 'FIRM');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "process_templates" (
    "id" UUID NOT NULL,
    "case_type_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "author_type" "TemplateAuthorType" NOT NULL,
    "author_id" TEXT,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "parent_template_id" TEXT,
    "review_comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "process_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "process_template_stage" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "client_description" TEXT NOT NULL,
    "typical_duration_days" INTEGER,

    CONSTRAINT "process_template_stage_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "process_templates" ADD CONSTRAINT "process_templates_case_type_id_fkey" FOREIGN KEY ("case_type_id") REFERENCES "case_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "process_template_stage" ADD CONSTRAINT "process_template_stage_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "process_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
