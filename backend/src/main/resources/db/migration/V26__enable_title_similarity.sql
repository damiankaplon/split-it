-- Tags are suggested from the project's expenses with similar titles: pg_trgm compares titles by
-- their trigrams, unaccent lets "Żabka" match the "ZABKA" of a bank statement. Both ship with
-- PostgreSQL and are trusted, so the database owner can create them without being a superuser.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
