import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { parseTransaction } from '@/lib/groq'
import { convertToBase } from '@/lib/finance/currency'
import { sendWhatsAppMessage } from '@/lib/whatsapp/send'

/**
 * Webhook de WhatsApp — Meta Cloud API.
 *
 * GET  → verificación del webhook (handshake de Meta con hub.verify_token).
 * POST → recepción de mensajes entrantes; procesa y responde por la Graph API.
 */

// ── Verificación del webhook (Meta) ─────────────────────────────────────────
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams
  const mode = params.get('hub.mode')
  const token = params.get('hub.verify_token')
  const challenge = params.get('hub.challenge')

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 })
  }
  return new NextResponse('Forbidden', { status: 403 })
}

// ── Recepción de mensajes ───────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  let payload: any
  try {
    payload = await req.json()
  } catch {
    return NextResponse.json({ ok: true }) // ignorar cuerpos inválidos
  }

  // TODO (producción): validar la firma X-Hub-Signature-256 con APP_SECRET.

  const message = extractTextMessage(payload)

  // Meta reintenta si no respondemos 200 rápido. Confirmamos siempre 200 y
  // procesamos; si no hay mensaje de texto, salimos.
  if (!message) return NextResponse.json({ ok: true })

  const { from, text } = message

  // Procesamiento (no bloqueamos el 200 más de lo necesario).
  await handleIncoming(from, text)

  return NextResponse.json({ ok: true })
}

// ── Lógica de negocio ───────────────────────────────────────────────────────
async function handleIncoming(from: string, text: string) {
  const supabase = createAdminClient()
  const phone = normalizePhone(from)

  // 1) Identificar usuario + hogar por teléfono.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, household_members(household_id, households(id, base_currency))')
    .eq('whatsapp_phone', phone)
    .maybeSingle()

  const household = profile?.household_members?.[0]?.households
  if (!profile || !household) {
    await sendWhatsAppMessage(
      from,
      'Tu número no está vinculado a AhorroApp. Registrate en la web y agregá este número en tu perfil. 📲',
    )
    return
  }

  // 2) Categorías del hogar (globales + propias) para mapeo consistente.
  const { data: cats } = await supabase
    .from('categories')
    .select('name')
    .or(`household_id.is.null,household_id.eq.${household.id}`)

  // 3) Extraer transacción con Groq.
  const result = await parseTransaction({
    message: text,
    baseCurrency: household.base_currency,
    categories: (cats ?? []).map((c) => c.name),
  })

  if (!result.is_transaction || !result.transaction) {
    await sendWhatsAppMessage(from, result.reply ?? 'No pude registrar eso.')
    return
  }

  const tx = result.transaction

  // 4) Resolver / crear categoría.
  const categoryId = await resolveCategoryId(supabase, {
    householdId: household.id,
    name: tx.category,
    type: tx.type,
  })

  // 5) Convertir a moneda base e insertar.
  const { amountBase, fxRate } = await convertToBase(
    tx.amount,
    tx.currency,
    household.base_currency,
  )

  const { error } = await supabase.from('transactions').insert({
    household_id: household.id,
    user_id: profile.id,
    type: tx.type,
    amount: tx.amount,
    currency: tx.currency,
    amount_base: amountBase,
    fx_rate: fxRate,
    category_id: categoryId,
    description: tx.description,
    source: 'whatsapp',
    raw_message: text,
  })

  if (error) {
    console.error('Insert error', error)
    await sendWhatsAppMessage(from, 'Ups, no pude guardar la transacción. Probá de nuevo. 🙈')
    return
  }

  // 6) Confirmación formateada.
  await sendWhatsAppMessage(from, formatConfirmation(tx))
}

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Extrae el primer mensaje de texto entrante del payload de Meta. */
function extractTextMessage(payload: any): { from: string; text: string } | null {
  const msg = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]
  if (!msg || msg.type !== 'text') return null
  return { from: String(msg.from), text: String(msg.text?.body ?? '').trim() }
}

/** Meta entrega el número sin '+'. Lo guardamos en E.164 (+...) en `profiles`. */
function normalizePhone(from: string): string {
  return from.startsWith('+') ? from : `+${from}`
}

async function resolveCategoryId(
  supabase: ReturnType<typeof createAdminClient>,
  args: { householdId: string; name: string; type: 'expense' | 'income' },
): Promise<string | null> {
  const { data: existing } = await supabase
    .from('categories')
    .select('id')
    .eq('type', args.type)
    .ilike('name', args.name)
    .or(`household_id.is.null,household_id.eq.${args.householdId}`)
    .maybeSingle()

  if (existing) return existing.id

  const { data: created } = await supabase
    .from('categories')
    .insert({ household_id: args.householdId, name: args.name, type: args.type })
    .select('id')
    .single()

  return created?.id ?? null
}

function formatConfirmation(tx: {
  type: 'expense' | 'income'
  amount: number
  currency: string
  category: string
  description: string
}): string {
  const emoji = tx.type === 'expense' ? '💸' : '✅'
  const monto = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: tx.currency,
    maximumFractionDigits: 0,
  }).format(tx.amount)
  const verbo = tx.type === 'expense' ? 'Gasto' : 'Ingreso'
  return `${emoji} Guardado: ${monto} en *${tx.category}*\n_${tx.description}_ (${verbo})`
}
