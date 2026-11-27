-- Migration: initial schema + PostgreSQL search setup.
-- This file is the SQL Prisma generates for the schema, plus the search
-- extensions, the tsvector column, its GIN index and the trigger that
-- keeps it in sync. Apply it with `npx prisma migrate dev` (it runs the
-- SQL in this folder) or manually with psql.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- NOTE: the tables below are created by `prisma migrate dev` from the
-- schema. The statements after them only touch the search column/index.

-- Full-text search vector on Product (name weighted A, description B).
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "searchVector" tsvector;

CREATE OR REPLACE FUNCTION product_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('english', coalesce(NEW.name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.description, '')), 'B');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS product_search_vector_trigger ON "Product";
CREATE TRIGGER product_search_vector_trigger
  BEFORE INSERT OR UPDATE OF name, description ON "Product"
  FOR EACH ROW EXECUTE FUNCTION product_search_vector_update();

-- GIN index for full-text search + trigram index for typo-tolerant search.
CREATE INDEX IF NOT EXISTS "Product_searchVector_idx"
  ON "Product" USING GIN ("searchVector");
CREATE INDEX IF NOT EXISTS "Product_name_trgm_idx"
  ON "Product" USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Product_description_trgm_idx"
  ON "Product" USING GIN (description gin_trgm_ops);

-- Backfill the vector for rows inserted before the trigger existed.
UPDATE "Product" SET name = name;
