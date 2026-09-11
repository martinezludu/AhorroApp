'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { Currency } from '@/lib/finance/rates'

/** Obtiene el hogar activo del usuario autenticado (o null). */
async function getActiveHousehold(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()

  return data?.household_id ?? null
}

export interface BudgetInput {
  categoryId: string
  amountLimit: number
  currency: Currency
  period?: 'weekly' | 'monthly' | 'yearly'
}

/**
 * Crea o actualiza un límite de presupuesto por categoría.
 * upsert con conflicto en (household_id, category_id, period) — coincide con
 * el UNIQUE del esquema. RLS valida la pertenencia al hogar.
 */
export async function upsertBudget(input: BudgetInput) {
  const supabase = await createClient()
  const householdId = await getActiveHousehold(supabase)
  if (!householdId) return { error: 'No autorizado' }

  const { error } = await supabase.from('budget_limits').upsert(
    {
      household_id: householdId,
      category_id: input.categoryId,
      amount_limit: input.amountLimit,
      currency: input.currency,
      period: input.period ?? 'monthly',
    },
    { onConflict: 'household_id,category_id,period' },
  )

  if (error) return { error: error.message }
  revalidatePath('/dashboard')
  return { ok: true }
}

export interface GoalInput {
  id?: string
  name: string
  targetAmount: number
  currentAmount?: number
  currency: Currency
  dueDate?: string | null
}

/** Crea o actualiza una meta de ahorro. */
export async function upsertGoal(input: GoalInput) {
  const supabase = await createClient()
  const householdId = await getActiveHousehold(supabase)
  if (!householdId) return { error: 'No autorizado' }

  const row = {
    household_id: householdId,
    name: input.name,
    target_amount: input.targetAmount,
    current_amount: input.currentAmount ?? 0,
    currency: input.currency,
    due_date: input.dueDate ?? null,
  }

  const query = input.id
    ? supabase.from('savings_goals').update(row).eq('id', input.id)
    : supabase.from('savings_goals').insert(row)

  const { error } = await query
  if (error) return { error: error.message }
  revalidatePath('/dashboard')
  return { ok: true }
}
