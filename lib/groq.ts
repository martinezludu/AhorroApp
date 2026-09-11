import Groq from 'groq-sdk'
import { ParseResultSchema, type ParseResult } from '@/lib/ai/schema'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! })

/**
 * Modelo de Groq. llama-3.3-70b-versatile ofrece buena calidad de extracción
 * en español y es gratuito/rápido. Configurable vía GROQ_MODEL.
 */
const MODEL = process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile'

function buildSystemPrompt(opts: {
  baseCurrency: string
  categories: string[]
  now: string
}) {
  return `Sos un asistente de finanzas personales que interpreta mensajes de WhatsApp escritos de forma coloquial (español rioplatense) y los convierte en transacciones estructuradas.

Devolvé SIEMPRE un único objeto JSON con EXACTAMENTE esta forma:
{
  "is_transaction": boolean,
  "transaction": {
    "type": "expense" | "income",
    "amount": number,
    "currency": "ARS" | "USD" | "EUR",
    "category": string,
    "description": string,
    "confidence": number
  } | null,
  "reply": string | null
}

Reglas:
- Detectá si el mensaje describe un GASTO ("expense") o un INGRESO ("income").
- Si no se menciona la moneda, asumí la moneda base del hogar: ${opts.baseCurrency}.
- Interpretá montos coloquiales:
  * "15k" o "15 mil" = 15000
  * "2 lucas" = 2000
  * "un palo" o "1 palo" = 1000000
  * "100 mil de freelo" = 100000 (ingreso, categoría Freelance)
  * "20 usd" o "20 dólares" = 20 con currency "USD"
- Elegí la categoría MÁS parecida de esta lista cuando aplique; si ninguna encaja, proponé una nueva breve.
  Categorías existentes: ${opts.categories.join(', ') || '(ninguna aún)'}.
- "description" corta, clara y en español.
- Si el mensaje NO es una transacción (saludo, pregunta, consulta de saldo), poné "is_transaction": false, "transaction": null y escribí una respuesta útil en "reply".
- Si parece una transacción pero falta el monto, poné "is_transaction": false y pedí la aclaración en "reply".
- "confidence" es un número entre 0 y 1 según qué tan seguro estás de la extracción.
- Fecha/hora actual de referencia: ${opts.now}.

Ejemplos:
- "compré super por 15k" -> {"is_transaction":true,"transaction":{"type":"expense","amount":15000,"currency":"${opts.baseCurrency}","category":"Supermercado","description":"Compra en el supermercado","confidence":0.95},"reply":null}
- "pagué 20 usd de la tarjeta" -> {"is_transaction":true,"transaction":{"type":"expense","amount":20,"currency":"USD","category":"Servicios","description":"Pago de tarjeta","confidence":0.9},"reply":null}
- "me entraron 100 mil de freelo" -> {"is_transaction":true,"transaction":{"type":"income","amount":100000,"currency":"${opts.baseCurrency}","category":"Freelance","description":"Ingreso por trabajo freelance","confidence":0.95},"reply":null}
- "hola cómo va?" -> {"is_transaction":false,"transaction":null,"reply":"¡Hola! Contame un gasto o ingreso y lo anoto. Ej: \\"Gasté 5000 en el super\\"."}`
}

export interface ParseOptions {
  /** Texto del mensaje del usuario (ya transcrito si venía de audio). */
  message: string
  /** Moneda base del hogar, para cuando el mensaje no especifica una. */
  baseCurrency?: 'ARS' | 'USD' | 'EUR'
  /** Categorías conocidas del hogar, para mapear consistentemente. */
  categories?: string[]
}

/**
 * Envía el mensaje a Groq (Llama 3.3) en modo JSON estricto y devuelve la
 * transacción parseada y validada con Zod. Firma idéntica al parser anterior
 * (Claude), así el webhook no necesita cambios en su lógica.
 */
export async function parseTransaction(opts: ParseOptions): Promise<ParseResult> {
  const system = buildSystemPrompt({
    baseCurrency: opts.baseCurrency ?? 'ARS',
    categories: opts.categories ?? [],
    now: new Date().toISOString(),
  })

  const completion = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    max_tokens: 512,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: opts.message },
    ],
  })

  const raw = completion.choices[0]?.message?.content
  const fallback: ParseResult = {
    is_transaction: false,
    transaction: null,
    reply: 'No pude entender el mensaje. ¿Podés reformularlo? Ej: "Gasté 5000 en el super".',
  }

  if (!raw) return fallback

  // El modelo puede alucinar campos; validamos estrictamente con Zod.
  try {
    const parsed = ParseResultSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}
