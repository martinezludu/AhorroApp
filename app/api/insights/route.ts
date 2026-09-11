import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateInsights } from '@/lib/insights'
import type { Currency } from '@/lib/finance/rates'

/**
 * GET /api/insights
 * Devuelve el análisis de IA del mes para el hogar del usuario autenticado.
 * Usa el cliente con sesión => RLS garantiza que solo se leen datos del hogar.
 */
export async function GET() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // Hogar activo.
  const { data: membership } = await supabase
    .from('household_members')
    .select('household_id, households(id, base_currency)')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()

  const household = membership?.households as { id: string; base_currency: Currency } | undefined
  if (!household) return NextResponse.json({ error: 'Sin hogar' }, { status: 404 })

  // Transacciones del mes actual + categorías (RLS aplica).
  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)

  const [txRes, catRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('*')
      .eq('household_id', household.id)
      .gte('occurred_at', startOfMonth.toISOString()),
    supabase
      .from('categories')
      .select('id, name, type, icon, color')
      .or(`household_id.is.null,household_id.eq.${household.id}`),
  ])

  try {
    const insight = await generateInsights({
      transactions: (txRes.data ?? []) as any,
      categories: (catRes.data ?? []) as any,
      baseCurrency: household.base_currency,
    })
    return NextResponse.json({ insight, baseCurrency: household.base_currency })
  } catch (e) {
    console.error('Insights error', e)
    return NextResponse.json({ error: 'No se pudo generar el análisis' }, { status: 500 })
  }
}
