/**
 * Compat: la lógica de conversión server-side vive ahora en `lib/currency.ts`
 * (servicio con tasas en vivo + fallback). Reexportamos para no romper imports.
 */
export { convertToBase, convertLive, getRates } from '@/lib/currency'
export type { Currency } from '@/lib/finance/rates'
