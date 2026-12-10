const numbers = new Intl.NumberFormat('en-US');
const and = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const or = new Intl.ListFormat('en-GB', { type: 'disjunction' });
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

const euros = (amount: number, minDigits: number, maxDigits: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(amount);

/** 85000 → "85,000" */
export const formatNumber = (value: number) => numbers.format(value);

/** 4200000 → "4.2M", 4000000 → "4M" */
export const formatCompact = (value: number) => compact.format(value);

/** Whole amounts without cents, others with two: 15 → "€15", 12.5 → "€12.50", 1690 → "€1,690" */
export const formatMoney = (amount: number) => {
  const digits = Number.isInteger(amount) ? 0 : 2;

  return euros(amount, digits, digits);
};

/** EUR cents, as Stripe counts them: 1500 → "€15", 923 → "€9.23" */
export const formatCents = (cents: number) => formatMoney(cents / 100);

/** A price per unit in EUR cents, with up to three decimals, as the cloud app writes it: 23 → "€0.23", 14.375 → "€0.144" */
export const formatUnitPrice = (cents: number) => euros(cents / 100, 2, 3);

/** "2026-11-23", or that day as a Date → "23 November 2026" */
export const formatDate = (date: string | Date) => dates.format(new Date(date));

/** "https://pusher.com/channels/pricing/" → "pusher.com/channels/pricing" */
export const formatSource = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** 250 → "250 GB", 1000 → "1 TB" */
export const formatGigabytes = (gb: number) =>
  gb >= 1_000 ? `${formatNumber(gb / 1_000)} TB` : `${formatNumber(gb)} GB`;

/** 1 → "1 app", 3 → "3 apps" */
export const plural = (count: number, one: string, many = `${one}s`) =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;

/** Whole hours as hours, others as minutes: 60 → "1 hour", 120 → "2 hours", 5 → "5 minutes", 90 → "90 minutes" */
export const formatMinutes = (minutes: number) =>
  minutes % 60 === 0 ? plural(minutes / 60, 'hour') : plural(minutes, 'minute');

/** ["a", "b", "c"] → "a, b and c" */
export const listAnd = (items: string[]) => and.format(items);

/** ["a", "b", "c"] → "a, b or c" */
export const listOr = (items: string[]) => or.format(items);

/** Wraps each item in <code>, for lists rendered with set:html. */
export const asCode = (items: string[]) => items.map((item) => `<code>${item}</code>`);
