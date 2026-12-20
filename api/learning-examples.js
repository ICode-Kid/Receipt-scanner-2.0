import { put, list, del } from '@vercel/blob';
import { createHmac, randomUUID } from 'node:crypto';

const CONSENT_VERSION = 'receipt-learning-v2';
const MAX_TEXT = 6000;
const MAX_EXAMPLES_PER_OWNER = 100;
const SENSITIVE_PROVIDER = /pharmacy|hospital|clinic|medical|doctor|dentist|therapy|counseling|urgent care|laboratory|lab services|health center/i;

function ownerHash(token) {
  return createHmac('sha256', process.env.LEARNING_TOKEN_SECRET).update(token).digest('hex');
}

// Keep only a likely store heading and common receipt-summary lines.
// Product/item lines are deliberately excluded because they can reveal private purchases.
function redactReceiptText(value) {
  const lines = String(value || '').slice(0, 12000).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const blocked = /(?:@|\b(?:phone|tel|mobile|address|street|road|avenue|apt\.?|suite|zip|postal|loyalty|member\s*(?:id|no)|customer\s*(?:id|no)|order\s*(?:id|no)|account\s*(?:id|no))\b)/i;
  const header = lines.find(line =>
    line.length >= 2 &&
    line.length <= 60 &&
    !/\d/.test(line) &&
    !blocked.test(line) &&
    !SENSITIVE_PROVIDER.test(line) &&
    /^[\p{L}\p{M}&'., -]+$/u.test(line)
  );
  const summaryLines = lines.filter(line =>
    /\b(?:subtotal|sub-total|tax|sales tax|total|grand total|tip|gratuity|discount|savings|amount due|balance|cash|change|debit|credit|visa|mastercard|receipt|invoice|transaction|purchase|sale)\b/i.test(line) &&
    !blocked.test(line) &&
    !SENSITIVE_PROVIDER.test(line)
  );
  return [...new Set([header, ...summaryLines].filter(Boolean))]
    .join('\n')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED EMAIL]')
    .replace(/\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g, '[REDACTED PHONE]')
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED PAYMENT NUMBER]')
    .replace(/\b\d{3}[-. ]\d{2}[-. ]\d{4}\b/g, '[REDACTED ID]')
    .slice(0, MAX_TEXT);
}

function cleanFields(input) {
  const r = input && typeof input === 'object' ? input : {};
  const number = n => Number.isFinite(Number(n)) ? Math.max(0, Math.min(Number(n), 1000000)) : 0;
  const rawMerchant = String(r.merchant || '').replace(/[\r\n]/g, ' ').replace(/\b\d{1,6}\b/g, '').trim();
  const merchant = rawMerchant.length <= 60 && !SENSITIVE_PROVIDER.test(rawMerchant) ? rawMerchant : 'Unknown store';
  const category = ['Groceries','Fuel','Dining','Home','Shopping','Travel','Utilities','Other'].includes(r.category) ? r.category : 'Other';
  return {
    merchant: merchant || 'Unknown store',
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) ? String(r.date) : null,
    category,
    subtotal: number(r.subtotal),
    tax: number(r.tax),
    tip: number(r.tip),
    total: number(r.total),
    currency: /^[A-Z]{3}$/.test(String(r.currency || '')) ? String(r.currency) : 'USD'
  };
}

function hasStorageCredentials() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed.' });
  if (req.method === 'POST') return res.status(410).json({ error: 'Receipt learning contributions are disabled.' });
  if (!hasStorageCredentials() || !process.env.LEARNING_TOKEN_SECRET) {
    return res.status(503).json({ error: 'Private learning storage is not connected yet.' });
  }

  try {
    const body = req.body || {};
    const token = String(body.ownerToken || '');
    if (!/^[a-f0-9-]{36}$/i.test(token)) return res.status(400).json({ error: 'Invalid owner token.' });
    const owner = ownerHash(token);
    const ownerPrefix = `learning-examples/${owner}/`;

    if (req.method === 'DELETE') {
      const id = String(body.id || '');
      if (!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({ error: 'Invalid example ID.' });
      const pathname = `${ownerPrefix}${id}.json`;
      const existing = await list({ prefix: pathname, limit: 1 });
      const match = existing.blobs.find(blob => blob.pathname === pathname);
      if (!match) return res.status(404).json({ deleted: false });
      await del(match.url);
      return res.status(200).json({ deleted: true });
    }

    if (body.consent !== true || body.guardianApproved !== true || body.consentVersion !== CONSENT_VERSION) {
      return res.status(400).json({ error: 'Current receipt permission and parent/guardian approval are required.' });
    }

    const redactedOcrText = redactReceiptText(body.ocrText);
    if (redactedOcrText.length < 8) return res.status(400).json({ error: 'Not enough safe receipt-summary text to contribute.' });

    const existing = await list({ prefix: ownerPrefix, limit: MAX_EXAMPLES_PER_OWNER + 1 });
    if (existing.blobs.length >= MAX_EXAMPLES_PER_OWNER || existing.hasMore) {
      return res.status(429).json({ error: 'This device has reached its learning-example limit.' });
    }

    const id = /^[a-f0-9-]{36}$/i.test(String(body.id || '')) ? String(body.id) : randomUUID();
    const record = {
      id,
      schemaVersion: 1,
      consentVersion: CONSENT_VERSION,
      createdAt: new Date().toISOString(),
      ocrConfidence: Math.max(0, Math.min(100, Math.round(Number(body.ocrConfidence) || 0))),
      redactedOcrText,
      extractedFields: cleanFields(body.fields),
      reviewStatus: 'unreviewed'
    };
    const pathname = `${ownerPrefix}${id}.json`;
    const blob = await put(pathname, JSON.stringify(record), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false
    });
    return res.status(201).json({ saved: true, id, reviewStatus: 'unreviewed', private: true });
  } catch (error) {
    console.error('Learning example operation failed:', error?.message || 'unknown error');
    return res.status(500).json({ error: 'Could not save the learning example.' });
  }
}
