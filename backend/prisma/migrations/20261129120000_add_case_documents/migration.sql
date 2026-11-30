CREATE TYPE "document_status" AS ENUM ('SCANNING', 'PENDING_REVIEW', 'ACCEPTED', 'INFECTED');

CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "uploader_name_snapshot" TEXT NOT NULL,
    "uploader_role" "user_role" NOT NULL,
    "consent_id" UUID,
    "status" "document_status" NOT NULL DEFAULT 'SCANNING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "upload_confirmed_at" TIMESTAMPTZ(3),
    "cleanup_started_at" TIMESTAMPTZ(3),
    "object_removed_at" TIMESTAMPTZ(3),
    "scan_failed_at" TIMESTAMPTZ(3),
    CONSTRAINT "documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "documents_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "documents_consent_id_fkey" FOREIGN KEY ("consent_id") REFERENCES "user_consents"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "documents_storage_key_key" ON "documents"("storage_key");
CREATE INDEX "documents_case_id_idx" ON "documents"("case_id");
CREATE INDEX "documents_consent_id_idx" ON "documents"("consent_id");
CREATE INDEX "documents_status_object_removed_at_upload_confirmed_at_id_idx"
    ON "documents"("status", "object_removed_at", "upload_confirmed_at", "id");
