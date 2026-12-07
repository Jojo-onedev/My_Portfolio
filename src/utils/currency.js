/** Format a price with the product currency (FCFA by default). */
export function formatPrice(amount, currency = 'XOF', lang = 'fr') {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return '';

  const locale = lang === 'en' ? 'en-US' : 'fr-FR';

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value.toLocaleString(locale)} ${currency}`;
  }
}
