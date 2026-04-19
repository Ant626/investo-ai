import { Router, Request, Response } from 'express';
import { scrapeZillow } from '../scrapers/zillow.scraper';
import { scrapeRedfin } from '../scrapers/redfin.scraper';
import { PropertyListing } from '../types';

export const propertyRouter = Router();

// In-memory cache: id -> PropertyListing
const cache = new Map<string, PropertyListing>();

propertyRouter.get('/search', async (req: Request, res: Response) => {
  const query = req.query['query'] as string;
  const source = (req.query['source'] as string) || 'both';

  if (!query) {
    res.status(400).json({ error: 'query parameter is required' });
    return;
  }

  try {
    let results: PropertyListing[] = [];

    if (source === 'zillow') {
      results = await scrapeZillow(query);
    } else if (source === 'redfin') {
      results = await scrapeRedfin(query);
    } else {
      // Run both in parallel
      const [zillowResults, redfinResults] = await Promise.allSettled([
        scrapeZillow(query),
        scrapeRedfin(query),
      ]);

      if (zillowResults.status === 'fulfilled') results.push(...zillowResults.value);
      if (redfinResults.status === 'fulfilled') results.push(...redfinResults.value);
    }

    // Cache results for detail lookups
    results.forEach((listing) => cache.set(listing.id, listing));

    res.json({ results, total: results.length });
  } catch (err: any) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Failed to fetch property data', detail: err.message });
  }
});

propertyRouter.get('/:id', (req: Request, res: Response) => {
  const listing = cache.get(req.params['id'] as string);
  if (!listing) {
    res.status(404).json({ error: 'Property not found' });
    return;
  }
  res.json(listing);
});
