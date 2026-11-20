-- CreateEnum
CREATE TYPE "link_request_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');

-- CreateTable
CREATE TABLE "client_link_request" (
    "id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "client_id" UUID,
    "email" TEXT,
    "token_hash" TEXT,
    "status" "link_request_status" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_link_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "client_link_request_case_id_created_at_idx" ON "client_link_request"("case_id", "created_at");

-- CreateIndex
CREATE INDEX "client_link_request_client_id_status_idx" ON "client_link_request"("client_id", "status");

-- CreateIndex
CREATE INDEX "client_link_request_email_idx" ON "client_link_request"("email");

-- AddForeignKey
ALTER TABLE "client_link_request" ADD CONSTRAINT "client_link_request_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_link_request" ADD CONSTRAINT "client_link_request_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_link_request" ADD CONSTRAINT "client_link_request_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
