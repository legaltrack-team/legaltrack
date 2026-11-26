-- CreateIndex: GIN trgm index for case search by number and title
CREATE INDEX IF NOT EXISTS "cases_number_trgm_idx" ON "cases" USING GIN ("number" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "cases_title_trgm_idx" ON "cases" USING GIN ("title" gin_trgm_ops);

-- CreateIndex: composite index for stale-only filter (firm + lawyer + lastUpdatedAt)
CREATE INDEX IF NOT EXISTS "cases_firm_lawyer_updated_idx" ON "cases" ("firm_id", "lawyer_id", "last_updated_at");

-- CreateIndex: index for search by number exact match (useful for autocomplete)
CREATE INDEX IF NOT EXISTS "cases_number_idx" ON "cases" ("number");