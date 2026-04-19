import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { PropertyListing } from '../types';
import { randomDelay, generateId, normalizePrice } from '../utils';

chromium.use(StealthPlugin());

interface ScrapedCard {
  price: string;
  address: string;
  beds: number;
  baths: number;
  sqft: number;
  imageUrl: string;
  listingUrl: string;
}

export async function scrapeZillow(query: string): Promise<PropertyListing[]> {
  const headless = process.env.HEADLESS !== 'false';
  const timeout = parseInt(process.env.SCRAPE_TIMEOUT_MS || '30000');

  const browser = await chromium.launch({ headless });
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
  });

  const page = await context.newPage();
  const results: PropertyListing[] = [];

  try {
    const searchUrl = `https://www.zillow.com/homes/${encodeURIComponent(query)}_rb/`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout });
    await randomDelay(2000, 4000);

    // Wait for listing cards to appear
    await page.waitForSelector('[data-test="property-card"]', { timeout }).catch(() => null);

    const listings = await page.evaluate(() => {
      const cards = document.querySelectorAll('[data-test="property-card"]');
      const results: ScrapedCard[] = [];

      cards.forEach((card: Element) => {
        try {
          const priceEl = card.querySelector('[data-test="property-card-price"]');
          const addressEl = card.querySelector('address');
          const detailsEl = card.querySelector('[data-test="property-card-details"]');
          const imgEl = card.querySelector('img');
          const linkEl = card.querySelector('a[href*="/homedetails/"]');

          const price = priceEl?.textContent?.trim() || '';
          const address = addressEl?.textContent?.trim() || '';
          const details = detailsEl?.textContent?.trim() || '';
          const imageUrl = imgEl?.src || '';
          const listingUrl = linkEl ? `https://www.zillow.com${linkEl.getAttribute('href')}` : '';

          // Parse beds/baths/sqft from details string like "3 bds | 2 ba | 1,200 sqft"
          const bedsMatch = details.match(/(\d+)\s*bd/i);
          const bathsMatch = details.match(/([\d.]+)\s*ba/i);
          const sqftMatch = details.match(/([\d,]+)\s*sqft/i);

          results.push({
            price,
            address,
            beds: bedsMatch ? parseInt(bedsMatch[1]) : 0,
            baths: bathsMatch ? parseFloat(bathsMatch[1]) : 0,
            sqft: sqftMatch ? parseInt(sqftMatch[1].replace(/,/g, '')) : 0,
            imageUrl,
            listingUrl,
          });
        } catch {
          // skip malformed card
        }
      });

      return results;
    });

    for (const item of listings.slice(0, 20)) {
      const listingPrice = normalizePrice(item.price);
      if (!listingPrice || !item.address) continue;

      results.push({
        id: generateId('zillow', item.address),
        source: 'zillow',
        address: item.address,
        listingPrice,
        beds: item.beds,
        baths: item.baths,
        sqft: item.sqft,
        imageUrl: item.imageUrl,
        listingUrl: item.listingUrl,
      });
    }

    // Attempt to get rent Zestimate for first few results
    for (let i = 0; i < Math.min(results.length, 3); i++) {
      const listing = results[i];
      if (!listing.listingUrl) continue;
      await randomDelay(1500, 3000);
      try {
        const detailPage = await context.newPage();
        await detailPage.goto(listing.listingUrl, { waitUntil: 'domcontentloaded', timeout });
        await randomDelay(1500, 2500);

        const detail = await detailPage.evaluate(() => {
          const rentEl = document.querySelector('[data-testid="rent-zestimate"]');
          const zestimateEl = document.querySelector('[data-testid="zestimate"]');
          const taxEl = document.querySelector('[data-testid="tax-history-table"] td');
          const spans = Array.from(document.querySelectorAll('span')) as HTMLElement[];
          const hoaEl = spans.find(
            (el: HTMLElement) => el.textContent?.toLowerCase().includes('hoa')
          );

          return {
            rentZestimate: rentEl?.textContent?.trim() || '',
            zestimate: zestimateEl?.textContent?.trim() || '',
            tax: taxEl?.textContent?.trim() || '',
            hoa: (hoaEl?.nextElementSibling as HTMLElement | null)?.textContent?.trim() || '',
          };
        });

        listing.rentZestimate = normalizePrice(detail.rentZestimate) || undefined;
        listing.zestimate = normalizePrice(detail.zestimate) || undefined;

        await detailPage.close();
      } catch {
        // detail fetch failed, continue without it
      }
    }
  } finally {
    await browser.close();
  }

  return results;
}
