-- Receipt Scanner private OCR learning queue.
-- Only explicitly consented, redacted OCR text is stored. Images are never stored here.
CREATE TABLE IF NOT EXISTS receipt_learning_examples (
  id text PRIMARY KEY,
  owner_hash text NOT NULL,
  consent_version text NOT NULL,
  redacted_ocr_text text NOT NULL,
  extracted_fields jsonb NOT NULL,
  ocr_confidence integer NOT NULL DEFAULT 0 CHECK (ocr_confidence BETWEEN 0 AND 100),
  review_status text NOT NULL DEFAULT 'unreviewed'
    CHECK (review_status IN ('unreviewed', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS receipt_learning_examples_review_created_idx
  ON receipt_learning_examples (review_status, created_at);
CREATE INDEX IF NOT EXISTS receipt_learning_examples_owner_idx
  ON receipt_learning_examples (owner_hash);
