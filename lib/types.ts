import type { Currency } from '@/lib/finance/rates'

export type TxType = 'expense' | 'income'

export interface Category {
  id: string
  name: string
  type: TxType
  icon: string | null
  color: string | null
}

export interface Transaction {
  id: string
  household_id: string
  user_id: string
  type: TxType
  amount: number
  currency: Currency
  amount_base: number | null
  fx_rate: number | null
  category_id: string | null
  description: string | null
  source: string
  occurred_at: string
  created_at: string
}

export interface HouseholdMember {
  user_id: string
  full_name: string | null
  role: 'owner' | 'member'
}

export interface BudgetLimit {
  id: string
  category_id: string
  amount_limit: number
  currency: Currency
  period: 'weekly' | 'monthly' | 'yearly'
}

export interface SavingsGoal {
  id: string
  name: string
  target_amount: number
  current_amount: number
  currency: Currency
  due_date: string | null
}

export interface DashboardData {
  householdId: string
  baseCurrency: Currency
  members: HouseholdMember[]
  categories: Category[]
  budgets: BudgetLimit[]
  goals: SavingsGoal[]
  initialTransactions: Transaction[]
}
