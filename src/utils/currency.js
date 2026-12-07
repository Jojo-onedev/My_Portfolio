/**
 * Minimum amount accepted by the Mobile Money operators for a "goods and
 * services" payment, per currency. SebPay itself accepts sessions from
 * 100 XOF, but Orange Money Burkina Faso refuses merchant payments below
 * 500 XOF, so anything lower fails on the hosted checkout page.
 */
const MIN_CHECKOUT_AMOUNTS = {
  XOF: 500,
};

/** Return the minimum checkout amount for a currency (0 when unknown). */
export function getMinimumCheckoutAmount(currency = 'XOF') {
  const code = String(currency || 'XOF').toUpperCase();
  return MIN_CHECKOUT_AMOUNTS[code] || 0;
}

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
