export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const symbol = String(req.query?.symbol || '').trim().toUpperCase();
  if (!/^[A-Z.]{1,12}$/.test(symbol)) return res.status(400).json({ error: 'Enter a valid stock ticker.' });
  const token = process.env.FINNHUB_API_KEY;
  if (!token) return res.status(503).json({ error: 'Stock data is not configured yet.' });
  try {
    const upstream = await fetch('https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(symbol), {
      headers: { 'X-Finnhub-Token': token, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000)
    });
    if (!upstream.ok) return res.status(upstream.status === 429 ? 429 : 502).json({ error: upstream.status === 429 ? 'Market data rate limit reached. Try again shortly.' : 'Market data provider is temporarily unavailable.' });
    const q = await upstream.json();
    if (!Number.isFinite(q.c) || !Number.isFinite(q.pc) || q.c <= 0) return res.status(404).json({ error: 'No quote is currently available for this ticker.' });
    return res.status(200).json({ symbol, price: q.c, change: q.d, changePercent: q.dp, high: q.h, low: q.l, open: q.o, previousClose: q.pc, asOf: q.t, source: 'Finnhub', delayedOrRealtime: 'According to your Finnhub plan and exchange entitlements' });
  } catch {
    return res.status(502).json({ error: 'Could not reach the market data provider.' });
  }
}
