import Groq from 'groq-sdk'
import { z } from 'zod'
import { currentMonth, totals, byCategory } from '@/lib/finance/aggregations'
import { formatMoney } from '@/lib/finance/rates'
import type { Transaction, Category } from '@/lib/types'
import type { Currency } from '@/lib/finance/rates'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! })
const MODEL = process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile'

// ── Contrato de salida del análisis ─────────────────────────────────────────
export const InsightSchema = z.object({
  /** Resumen analítico del hábito de consumo del mes (2-4 frases, markdown). */
  summary: z.string(),
  /** Categoría de mayor gasto detectada. */
  top_category: z.object({ name: z.string(), amount: z.number() }),
  /** Consejo de ahorro personalizado según el mayor gasto. */
  saving_tip: z.string(),
  /** Gastos atípicamente altos detectados. */
  anomalies: z.array(
    z.object({
      description: z.string(),
      amount: z.number(),
      category: z.string(),
      severity: z.enum(['low', 'medium', 'high']),
    }),
  ),
  /** Puntaje de salud financiera del mes (0-100). */
  health_score: z.number().min(0).max(100),
})

export type Insight = z.infer<typeof InsightSchema>

export interface InsightInput {
  transactions: Transaction[]
  categories: Category[]
  baseCurrency: Currency
}

/**
 * Genera insights financieros del mes actual para un hogar usando Groq.
 * Pre-agrega los datos (categorías, top gastos, totales) para enviar un
 * contexto compacto y barato en tokens, en vez de las transacciones crudas.
 */
export async function generateInsights(input: InsightInput): Promise<Insight> {
  const month = currentMonth(input.transactions)
  const { income, expenses, balance } = totals(month, input.baseCurrency)
  const cats = byCategory(month, input.categories, input.baseCurrency)

  // Top 10 gastos individuales para la detección de anomalías.
  const topExpenses = month
    .filter((t) => t.type === 'expense')
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10)
    .map((t) => {
      const cat = input.categories.find((c) => c.id === t.category_id)
      return {
        description: t.description ?? 'Sin descripción',
        amount: t.amount,
        currency: t.currency,
        category: cat?.name ?? 'Sin categoría',
      }
    })

  const context = {
    moneda_base: input.baseCurrency,
    total_ingresos: Math.round(income),
    total_gastos: Math.round(expenses),
    balance: Math.round(balance),
    gastos_por_categoria: cats.map((c) => ({ categoria: c.name, monto: Math.round(c.value) })),
    mayores_gastos: topExpenses,
    cantidad_transacciones: month.length,
  }

  const system = `Sos un analista financiero personal. Analizás los gastos e ingresos MENSUALES de un hogar y devolvés un reporte útil y motivador en español rioplatense.

Devolvé SIEMPRE un único objeto JSON EXACTAMENTE con esta forma:
{
  "summary": string,                         // 2 a 4 frases, podés usar markdown (negritas)
  "top_category": { "name": string, "amount": number },
  "saving_tip": string,                      // consejo concreto y accionable sobre la categoría de mayor gasto
  "anomalies": [                             // gastos atípicamente altos; [] si no hay
    { "description": string, "amount": number, "category": string, "severity": "low"|"medium"|"high" }
  ],
  "health_score": number                     // 0-100: 0=gasta mucho más de lo que ingresa, 100=ahorro sano
}

Reglas:
- Todos los montos en ${input.baseCurrency}.
- Detectá como anomalía cualquier gasto individual que sea desproporcionado respecto al resto de su categoría o del total.
- El consejo debe apuntar a la categoría de mayor gasto y ser específico (no genérico).
- Sé conciso, claro y con tono cercano.`

  const completion = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    max_tokens: 1024,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: `Datos del mes:\n${JSON.stringify(context, null, 2)}` },
    ],
  })

  const raw = completion.choices[0]?.message?.content
  const fallback: Insight = {
    summary: 'No hay suficientes datos este mes para generar un análisis.',
    top_category: { name: cats[0]?.name ?? '—', amount: Math.round(cats[0]?.value ?? 0) },
    saving_tip: 'Registrá tus gastos por WhatsApp para recibir consejos personalizados.',
    anomalies: [],
    health_score: balance >= 0 ? 70 : 40,
  }

  if (!raw) return fallback
  try {
    const parsed = InsightSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}

/** Helper de formato reutilizable por la UI del reporte. */
export function formatInsightAmount(amount: number, currency: Currency): string {
  return formatMoney(amount, currency)
}
