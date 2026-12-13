import { timingSafeEqual } from 'node:crypto';
import { runSalesReview } from '../server/sales-review.js';

export default async function handler(req: any, res: any) {
  const secret = process.env.CRON_SECRET;
  const provided = Buffer.from(String(req.headers.authorization || ''));
  const expected = Buffer.from(`Bearer ${secret || ''}`);
  if (req.method !== 'GET' || !secret || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  let processed = 0;
  try {
    // A review can consume up to 50 seconds including fallback and database calls.
    // Process one lease per invocation to avoid terminating subsequent work.
    if (await runSalesReview()) processed++;
    return res.status(200).json({ processed });
  } catch {
    return res.status(503).json({ processed, error: 'Sales review unavailable. Pending work remains queued.' });
  }
}
