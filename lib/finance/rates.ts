export type Currency = 'ARS' | 'USD' | 'EUR'

export const CURRENCIES: Currency[] = ['ARS', 'USD', 'EUR']

/**
 * Tasas de referencia expresadas en USD (1 unidad = X USD). Placeholder.
 * En producción, hidratar desde una tabla `fx_rates` en Supabase actualizada
 * por un cron / Edge Function, y pasar las tasas reales a estos helpers.
 */
export const RATES_TO_USD: Record<Currency, number> = {
  USD: 1,
  EUR: 1.08,
  ARS: 1 / 1000, // ejemplo: 1000 ARS ≈ 1 USD
}

/**
 * Convierte un monto entre monedas (función pura, usable en cliente y servidor).
 */
export function convert(amount: number, from: Currency, to: Currency): number {
  if (from === to) return amount
  const usd = amount * RATES_TO_USD[from]
  return usd / RATES_TO_USD[to]
}

/** Formatea un monto en la moneda dada usando Intl. */
export function formatMoney(amount: number, currency: Currency): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'ARS' ? 0 : 2,
  }).format(amount)
}
