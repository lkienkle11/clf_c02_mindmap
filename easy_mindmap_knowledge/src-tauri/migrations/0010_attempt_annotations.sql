ALTER TABLE attempt_questions ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0 CHECK (flagged IN (0, 1));
ALTER TABLE attempt_questions ADD COLUMN highlights TEXT NOT NULL DEFAULT '[]';
ALTER TABLE attempt_questions ADD COLUMN strokes TEXT NOT NULL DEFAULT '[]';
