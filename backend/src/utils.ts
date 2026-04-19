import crypto from 'crypto';

export function randomDelay(min: number, max: number): Promise<void> {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function generateId(source: string, address: string): string {
  return crypto
    .createHash('md5')
    .update(`${source}:${address}`)
    .digest('hex')
    .slice(0, 12);
}

export function normalizePrice(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[$,+/mo\s]/gi, '').replace(/k$/i, '000');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}
