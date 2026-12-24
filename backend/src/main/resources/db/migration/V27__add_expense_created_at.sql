ALTER TABLE expense
    ADD COLUMN created_at TIMESTAMPTZ;

UPDATE expense
SET created_at = date;

ALTER TABLE expense
    ALTER COLUMN created_at SET NOT NULL;
