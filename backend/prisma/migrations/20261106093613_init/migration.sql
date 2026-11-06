-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'BLOCKED', 'ANONYMIZED');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "consent_type" AS ENUM ('REGISTRATION', 'SPECIAL_DATA');

-- CreateEnum
CREATE TYPE "owner_type" AS ENUM ('USER', 'FIRM');

-- CreateEnum
CREATE TYPE "credential_type" AS ENUM ('ADVOCATE_LICENSE', 'LEGAL_SERVICES_LICENSE', 'ATTESTATION_CERTIFICATE');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT,
    "role" "user_role" NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "photo_key" TEXT,
    "client_code" TEXT,
    "firm_id" UUID,
    "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    "email_verified_at" TIMESTAMPTZ(3),
    "totp_secret" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anonymized_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lawyer_profiles" (
    "user_id" UUID NOT NULL,
    "description" TEXT,
    "contacts" JSONB NOT NULL DEFAULT '{}',
    "legal_consultation_name" TEXT,
    "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "rating_avg" DECIMAL(2,1),
    "reviews_count" INTEGER NOT NULL DEFAULT 0,
    "completed_cases_count" INTEGER NOT NULL DEFAULT 0,
    "is_hidden_by_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lawyer_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "firms" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "unp" VARCHAR(9) NOT NULL,
    "description" TEXT,
    "logo_key" TEXT,
    "contacts" JSONB NOT NULL DEFAULT '{}',
    "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "rating_avg" DECIMAL(2,1),
    "reviews_count" INTEGER NOT NULL DEFAULT 0,
    "completed_cases_count" INTEGER NOT NULL DEFAULT 0,
    "is_hidden_by_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "firms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_areas" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "practice_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_types" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "practice_area_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "case_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lawyer_practice_areas" (
    "lawyer_id" UUID NOT NULL,
    "practice_area_id" UUID NOT NULL,

    CONSTRAINT "lawyer_practice_areas_pkey" PRIMARY KEY ("lawyer_id","practice_area_id")
);

-- CreateTable
CREATE TABLE "firm_practice_areas" (
    "firm_id" UUID NOT NULL,
    "practice_area_id" UUID NOT NULL,

    CONSTRAINT "firm_practice_areas_pkey" PRIMARY KEY ("firm_id","practice_area_id")
);

-- CreateTable
CREATE TABLE "user_consents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "consent_type" NOT NULL,
    "text_version" TEXT NOT NULL,
    "given_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" VARCHAR(45) NOT NULL,
    "user_agent" TEXT NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credentials" (
    "id" UUID NOT NULL,
    "owner_type" "owner_type" NOT NULL,
    "owner_id" UUID NOT NULL,
    "type" "credential_type" NOT NULL,
    "number" TEXT NOT NULL,
    "registry_number" VARCHAR(14),
    "registry_record_id" TEXT,
    "issued_by" TEXT NOT NULL,
    "issued_at" DATE NOT NULL,
    "scan_key" TEXT NOT NULL,
    "status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "reject_reason" TEXT,
    "next_recheck_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_client_code_key" ON "users"("client_code");

-- CreateIndex
CREATE INDEX "users_firm_id_idx" ON "users"("firm_id");

-- CreateIndex
CREATE UNIQUE INDEX "firms_owner_user_id_key" ON "firms"("owner_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "firms_unp_key" ON "firms"("unp");

-- CreateIndex
CREATE UNIQUE INDEX "practice_areas_code_key" ON "practice_areas"("code");

-- CreateIndex
CREATE UNIQUE INDEX "case_types_code_key" ON "case_types"("code");

-- CreateIndex
CREATE INDEX "case_types_practice_area_id_idx" ON "case_types"("practice_area_id");

-- CreateIndex
CREATE INDEX "lawyer_practice_areas_practice_area_id_idx" ON "lawyer_practice_areas"("practice_area_id");

-- CreateIndex
CREATE INDEX "firm_practice_areas_practice_area_id_idx" ON "firm_practice_areas"("practice_area_id");

-- CreateIndex
CREATE INDEX "user_consents_user_id_type_idx" ON "user_consents"("user_id", "type");

-- CreateIndex
CREATE INDEX "credentials_owner_type_owner_id_idx" ON "credentials"("owner_type", "owner_id");

-- CreateIndex
CREATE INDEX "credentials_status_next_recheck_at_idx" ON "credentials"("status", "next_recheck_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "firms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lawyer_profiles" ADD CONSTRAINT "lawyer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firms" ADD CONSTRAINT "firms_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_types" ADD CONSTRAINT "case_types_practice_area_id_fkey" FOREIGN KEY ("practice_area_id") REFERENCES "practice_areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lawyer_practice_areas" ADD CONSTRAINT "lawyer_practice_areas_lawyer_id_fkey" FOREIGN KEY ("lawyer_id") REFERENCES "lawyer_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lawyer_practice_areas" ADD CONSTRAINT "lawyer_practice_areas_practice_area_id_fkey" FOREIGN KEY ("practice_area_id") REFERENCES "practice_areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firm_practice_areas" ADD CONSTRAINT "firm_practice_areas_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "firms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firm_practice_areas" ADD CONSTRAINT "firm_practice_areas_practice_area_id_fkey" FOREIGN KEY ("practice_area_id") REFERENCES "practice_areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_consents" ADD CONSTRAINT "user_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credentials" ADD CONSTRAINT "credentials_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 1. email хранится только в нижнем регистре (приложение тоже приводит к lower-case)
ALTER TABLE "users" ADD CONSTRAINT users_email_lowercase
  CHECK (email = lower(email));

-- 2. clientCode только у CLIENT, firmId только у FIRM_LAWYER
ALTER TABLE "users" ADD CONSTRAINT users_role_fields
  CHECK (
    (role = 'CLIENT') = (client_code IS NOT NULL)
    AND (role = 'FIRM_LAWYER') = (firm_id IS NOT NULL)
  );

-- 3. УНП: ровно 9 цифр
ALTER TABLE "firms" ADD CONSTRAINT firms_unp_format
  CHECK (unp ~ '^[0-9]{9}$');

-- 4. Номер в ЕРЛ: ровно 14 цифр (или NULL)
ALTER TABLE "credentials" ADD CONSTRAINT credentials_registry_number_format
  CHECK (registry_number IS NULL OR registry_number ~ '^[0-9]{14}$');

-- 5. Рейтинг 1..5 (или NULL, пока нет отзывов) и неотрицательные счётчики
ALTER TABLE "lawyer_profiles" ADD CONSTRAINT lawyer_profiles_rating_range
  CHECK (rating_avg IS NULL OR rating_avg BETWEEN 1 AND 5);
ALTER TABLE "lawyer_profiles" ADD CONSTRAINT lawyer_profiles_counters_nonneg
  CHECK (reviews_count >= 0 AND completed_cases_count >= 0);

ALTER TABLE "firms" ADD CONSTRAINT firms_rating_range
  CHECK (rating_avg IS NULL OR rating_avg BETWEEN 1 AND 5);
ALTER TABLE "firms" ADD CONSTRAINT firms_counters_nonneg
  CHECK (reviews_count >= 0 AND completed_cases_count >= 0);
