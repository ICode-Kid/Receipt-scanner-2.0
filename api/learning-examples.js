import { neon } from '@neondatabase/serverless';
import { createHmac, randomUUID } from 'node:crypto';

const CONSENT_VERSION = 'receipt-learning-v1';
const MAX_TEXT = 10000;

function redactReceiptText(value) {
  return String(value || '')
    .slice(0, 16000)
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .filter(line => !/(?:@|\b(?:phone|tel|mobile|address|street|road|avenue|apt\.?|suite|zip|postal|loyalty|member\s*(?:id|no)|customer\s*(?:id|no))\b)/i.test(line))
    .filter(line => !/^\s*\d{1,6}\s+.+\b(?:st|street|rd|road|ave|avenue|blvd|drive|dr|lane|ln|court|ct|way|pkwy)\b/i.test(line))
    .join('\n')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED EMAIL]')
    .replace(/\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g, '[REDACTED PHONE]')
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED PAYMENT NUMBER]')
    .replace(/\b\d{3}[-. ]\d{2}[-. ]\d{4}\b/g, '[REDACTED ID]')
    .slice(0, MAX_TEXT);
}

function ownerHash(token) {
  return createHmac('sha256', process.env.LEARNING_TOKEN_SECRET).update(token).digest('hex');
}

function cleanFields(input) {
  const r = input && typeof input === 'object' ? input : {};
  const number = n => Number.isFinite(Number(n)) ? Math.max(0, Math.min(Number(n), 1000000)) : 0;
  return {
    merchant: String(r.merchant || 'Unknown store').replace(/[\r\n]/g, ' ').replace(/\b\d{1,6}\b/g, '').slice(0, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) ? String(r.date) : null,
    category: ['Groceries','Fuel','Dining','Health','Home','Shopping','Travel','Utilities','Other'].includes(r.category) ? r.category : 'Other',
    subtotal: number(r.subtotal),
    tax: number(r.tax),
    tip: number(r.tip),
    total: number(r.total),
    currency: /^[A-Z]{3}$/.test(String(r.currency || '')) ? String(r.currency) : 'USD',
    items: Array.isArray(r.items) ? r.items.slice(0, 60).map(x => ({
      name: String(x?.name || 'Item').replace(/[\r\n]/g, ' ').slice(0, 80),
      quantity: number(x?.quantity) || 1,
      price: number(x?.price)
    })) : []
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed.' });
  if (!process.env.DATABASE_URL || !process.env.LEARNING_TOKEN_SECRET) {
    return res.status(503).json({ error: 'Learning storage is not connected yet.' });
  }

  try {
    const body = req.body || {};
    const token = String(body.ownerToken || '');
    if (!/^[a-f0-9-]{36}$/i.test(token)) return res.status(400).json({ error: 'Invalid owner token.' });
    const owner = ownerHash(token);
    const sql = neon(process.env.DATABASE_URL);

    await sql`
      CREATE TABLE IF NOT EXISTS receipt_learning_examples (
        id text PRIMARY KEY,
        owner_hash text NOT NULL,
        consent_version text NOT NULL,
        redacted_ocr_text text NOT NULL,
        extracted_fields jsonb NOT NULL,
        ocr_confidence integer NOT NULL DEFAULT 0,
        review_status text NOT NULL DEFAULT 'unreviewed',
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `;

    if (req.method === 'DELETE') {
      const id = String(body.id || '');
      if (!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({ error: 'Invalid example ID.' });
      const rows = await sql`DELETE FROM receipt_learning_examples WHERE id = ${id} AND owner_hash = ${owner} RETURNING id`;
      return res.status(rows.length ? 200 : 404).json({ deleted: rows.length === 1 });
    }

    if (body.consent !== true || body.consentVersion !== CONSENT_VERSION) {
      return res.status(400).json({ error: 'Explicit current consent is required.' });
    }
    const ocrText = redactReceiptText(body.ocrText);
    if (ocrText.length < 8) return res.status(400).json({ error: 'Not enough readable receipt text to contribute.' });
    const id = /^[a-f0-9-]{36}$/i.test(String(body.id || '')) ? String(body.id) : randomUUID();
    const fields = cleanFields(body.fields);
    const confidence = Math.max(0, Math.min(100, Math.round(Number(body.ocrConfidence) || 0)));

    await sql`
      INSERT INTO receipt_learning_examples
        (id, owner_hash, consent_version, redacted_ocr_text, extracted_fields, ocr_confidence)
      VALUES
        (${id}, ${owner}, ${CONSENT_VERSION}, ${ocrText}, ${JSON.stringify(fields)}::jsonb, ${confidence})
      ON CONFLICT (id) DO NOTHING
    `;
    return res.status(201).json({ saved: true, id, reviewStatus: 'unreviewed' });
  } catch (error) {
    console.error('Learning example operation failed:', error?.message || 'unknown error');
    return res.status(500).json({ error: 'Could not save the learning example.' });
  }
}
