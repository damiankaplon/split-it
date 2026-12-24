ALTER TABLE expense
    ADD COLUMN created_at TIMESTAMPTZ;

UPDATE expense
SET created_at = date;

ALTER TABLE expense
    ALTER COLUMN created_at SET NOT NULL;

CREATE INDEX idx_expense_project_created_at_id ON expense (project_id, created_at DESC, id DESC);
