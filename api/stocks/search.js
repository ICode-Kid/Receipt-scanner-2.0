export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const query = String(req.query?.q || '').trim().slice(0, 60);
  if (query.length < 1) return res.status(400).json({ error: 'Enter a company name or ticker.' });
  const token = process.env.FINNHUB_API_KEY;
  if (!token) return res.status(503).json({ error: 'Stock search is not configured yet.' });
  try {
    const upstream = await fetch('https://finnhub.io/api/v1/search?q=' + encodeURIComponent(query) + '&exchange=US', {
      headers: { 'X-Finnhub-Token': token, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000)
    });
    if (!upstream.ok) return res.status(upstream.status === 429 ? 429 : 502).json({ error: upstream.status === 429 ? 'Search rate limit reached. Try again shortly.' : 'Stock search is temporarily unavailable.' });
    const data = await upstream.json();
    return res.status(200).json({ results: (Array.isArray(data.result) ? data.result : []).slice(0, 12).map(x => ({ symbol: x.displaySymbol || x.symbol, description: x.description, type: x.type })) });
  } catch {
    return res.status(502).json({ error: 'Could not reach the market data provider.' });
  }
}
