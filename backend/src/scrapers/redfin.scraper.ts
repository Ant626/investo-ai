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

export async function scrapeRedfin(query: string): Promise<PropertyListing[]> {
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
    const searchUrl = `https://www.redfin.com/city/search?location=${encodeURIComponent(query)}`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout });
    await randomDelay(2000, 4000);

    await page.waitForSelector('.HomeCardContainer', { timeout }).catch(() => null);

    const listings = await page.evaluate(() => {
      const cards = document.querySelectorAll('.HomeCardContainer');
      const results: ScrapedCard[] = [];

      cards.forEach((card: Element) => {
        try {
          const priceEl = card.querySelector('.homecardV2Price, .price');
          const addressEl = card.querySelector('.homeAddressV2, .address');
          const bedsEl = card.querySelector('[data-rf-test-id="abp-beds"]');
          const bathsEl = card.querySelector('[data-rf-test-id="abp-baths"]');
          const sqftEl = card.querySelector('[data-rf-test-id="abp-sqFt"]');
          const imgEl = card.querySelector('img');
          const linkEl = card.querySelector('a');

          const price = priceEl?.textContent?.trim() || '';
          const address = addressEl?.textContent?.trim() || '';
          const bedsText = bedsEl?.textContent?.trim() || '0';
          const bathsText = bathsEl?.textContent?.trim() || '0';
          const sqftText = sqftEl?.textContent?.replace(/,/g, '').trim() || '0';
          const imageUrl = imgEl?.src || '';
          const path = linkEl?.getAttribute('href') || '';

          results.push({
            price,
            address,
            beds: parseInt(bedsText) || 0,
            baths: parseFloat(bathsText) || 0,
            sqft: parseInt(sqftText) || 0,
            imageUrl,
            listingUrl: path ? `https://www.redfin.com${path}` : '',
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
        id: generateId('redfin', item.address),
        source: 'redfin',
        address: item.address,
        listingPrice,
        beds: item.beds,
        baths: item.baths,
        sqft: item.sqft,
        imageUrl: item.imageUrl,
        listingUrl: item.listingUrl,
      });
    }

    // Fetch tax info from detail pages for first few results
    for (let i = 0; i < Math.min(results.length, 3); i++) {
      const listing = results[i];
      if (!listing.listingUrl) continue;
      await randomDelay(1500, 3000);
      try {
        const detailPage = await context.newPage();
        await detailPage.goto(listing.listingUrl, { waitUntil: 'domcontentloaded', timeout });
        await randomDelay(1500, 2500);

        const detail = await detailPage.evaluate(() => {
          const valueEls = Array.from(document.querySelectorAll('.amenity-group .keyDetails-value')) as HTMLElement[];
          const taxEl = valueEls.find(
            (el: HTMLElement, i: number, arr: HTMLElement[]) =>
              arr[i - 1]?.textContent?.toLowerCase().includes('tax')
          );
          const groupEls = Array.from(document.querySelectorAll('.amenity-group')) as HTMLElement[];
          const hoaEl = groupEls.find(
            (el: HTMLElement) => el.textContent?.toLowerCase().includes('hoa')
          );
          const daysEl = document.querySelector('.daysOnRedfin .statsValue');

          return {
            tax: taxEl?.textContent?.trim() || '',
            hoa: (hoaEl?.querySelector('.keyDetails-value') as HTMLElement | null)?.textContent?.trim() || '',
            daysOnMarket: daysEl?.textContent?.trim() || '',
          };
        });

        listing.annualTaxes = normalizePrice(detail.tax) || undefined;
        listing.monthlyHOA = normalizePrice(detail.hoa) || undefined;
        listing.daysOnMarket = parseInt(detail.daysOnMarket) || undefined;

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
