ALTER TYPE "document_status" ADD VALUE 'REJECTED';

ALTER TABLE "documents"
  ADD COLUMN "review_comment" TEXT,
  ADD COLUMN "reviewed_by" UUID,
  ADD COLUMN "replaces_document_id" UUID,
  ADD COLUMN "deleted_at" TIMESTAMPTZ(3),
  ADD CONSTRAINT "documents_replaces_document_id_fkey"
    FOREIGN KEY ("replaces_document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "documents_replaces_document_id_idx" ON "documents"("replaces_document_id");
CREATE INDEX "documents_deleted_at_object_removed_at_idx" ON "documents"("deleted_at", "object_removed_at");
