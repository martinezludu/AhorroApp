import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { DashboardClient } from '@/components/dashboard/dashboard-client'
import type {
  DashboardData,
  Transaction,
  Category,
  BudgetLimit,
  SavingsGoal,
  HouseholdMember,
} from '@/lib/types'
import type { Currency } from '@/lib/finance/rates'

/**
 * Página principal del dashboard (Server Component).
 *
 * Todas las consultas usan el cliente con sesión del usuario => las políticas
 * RLS filtran automáticamente por el household_id del usuario. No hace falta
 * (ni conviene) filtrar manualmente por hogar salvo para elegir el activo.
 */
export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Hogar activo del usuario (tomamos el primero; multi-hogar es una extensión).
  const { data: membership } = await supabase
    .from('household_members')
    .select('household_id, households(id, base_currency)')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()

  const household = membership?.households as { id: string; base_currency: Currency } | undefined
  if (!household) redirect('/onboarding')

  // Consultas en paralelo (todas bajo RLS del hogar).
  const [membersRes, categoriesRes, budgetsRes, goalsRes, txRes] = await Promise.all([
    supabase
      .from('household_members')
      .select('user_id, role, profiles(full_name)')
      .eq('household_id', household.id),
    supabase
      .from('categories')
      .select('id, name, type, icon, color')
      .or(`household_id.is.null,household_id.eq.${household.id}`),
    supabase
      .from('budget_limits')
      .select('id, category_id, amount_limit, currency, period')
      .eq('household_id', household.id),
    supabase
      .from('savings_goals')
      .select('id, name, target_amount, current_amount, currency, due_date')
      .eq('household_id', household.id),
    supabase
      .from('transactions')
      .select('*')
      .eq('household_id', household.id)
      .order('occurred_at', { ascending: false })
      .limit(500),
  ])

  const members: HouseholdMember[] = (membersRes.data ?? []).map((m: any) => ({
    user_id: m.user_id,
    role: m.role,
    full_name: m.profiles?.full_name ?? null,
  }))

  const data: DashboardData = {
    householdId: household.id,
    baseCurrency: household.base_currency,
    members,
    categories: (categoriesRes.data ?? []) as Category[],
    budgets: (budgetsRes.data ?? []) as BudgetLimit[],
    goals: (goalsRes.data ?? []) as SavingsGoal[],
    initialTransactions: (txRes.data ?? []) as Transaction[],
  }

  return <DashboardClient data={data} />
}
