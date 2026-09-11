import { RATES_TO_USD, type Currency } from '@/lib/finance/rates'

export type { Currency }
export { CURRENCIES, formatMoney } from '@/lib/finance/rates'

/**
 * Servicio de tipos de cambio.
 *
 * Obtiene cotizaciones reales de una API gratuita (open.er-api.com, sin API
 * key) y las cachea en memoria por 1 hora. Si la red falla, cae a las tasas
 * estáticas de `rates.ts`, así la app nunca se rompe por FX.
 *
 * Las tasas se normalizan a "USD por 1 unidad" (RATES_TO_USD), igual que el
 * fallback estático, para reutilizar la lógica de conversión.
 */

const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hora
let cache: { at: number; rates: Record<Currency, number> } | null = null

async function fetchLiveRates(): Promise<Record<Currency, number>> {
  // Devuelve "1 USD = X <currency>"; lo invertimos a "1 <currency> = Y USD".
  const res = await fetch('https://open.er-api.com/v6/latest/USD', {
    // Revalida en el servidor cada hora (Next fetch cache).
    next: { revalidate: 3600 },
  })
  if (!res.ok) throw new Error(`FX API ${res.status}`)
  const data = (await res.json()) as { rates: Record<string, number> }

  return {
    USD: 1,
    EUR: data.rates.EUR ? 1 / data.rates.EUR : RATES_TO_USD.EUR,
    ARS: data.rates.ARS ? 1 / data.rates.ARS : RATES_TO_USD.ARS,
  }
}

/** Tasas actuales (USD por unidad), con caché y fallback estático. */
export async function getRates(): Promise<Record<Currency, number>> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.rates
  try {
    const rates = await fetchLiveRates()
    cache = { at: Date.now(), rates }
    return rates
  } catch (e) {
    console.warn('FX fallback a tasas estáticas:', e)
    return RATES_TO_USD
  }
}

/** Convierte un monto entre monedas usando tasas en vivo. */
export async function convertLive(
  amount: number,
  from: Currency,
  to: Currency,
): Promise<number> {
  if (from === to) return amount
  const rates = await getRates()
  return (amount * rates[from]) / rates[to]
}

/** Convierte a la moneda base del hogar (uso en webhook / servidor). */
export async function convertToBase(
  amount: number,
  from: Currency,
  base: Currency,
): Promise<{ amountBase: number; fxRate: number }> {
  if (from === base) return { amountBase: round2(amount), fxRate: 1 }
  const rates = await getRates()
  const fxRate = rates[from] / rates[base]
  return { amountBase: round2(amount * fxRate), fxRate }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
