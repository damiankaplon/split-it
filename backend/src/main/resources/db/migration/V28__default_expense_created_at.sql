ALTER TABLE expense
    ALTER COLUMN created_at SET DEFAULT clock_timestamp();
