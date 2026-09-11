'use client'

import * as React from 'react'
import { Wifi, WifiOff } from 'lucide-react'
import { useRealtimeTransactions } from '@/lib/hooks/use-realtime-transactions'
import {
  currentMonth,
  totals,
  byCategory,
  dailyIncomeExpense,
  byMember,
  budgetUsage,
} from '@/lib/finance/aggregations'
import { CurrencyProvider, CurrencyToggle, useCurrency } from '@/components/dashboard/currency-context'
import { KpiCards } from '@/components/dashboard/kpi-cards'
import { CategoryDonut } from '@/components/dashboard/category-donut'
import { IncomeExpenseChart } from '@/components/dashboard/income-expense-chart'
import { RecentTransactions } from '@/components/dashboard/recent-transactions'
import { CoupleMode } from '@/components/dashboard/couple-mode'
import { SavingsGoals } from '@/components/dashboard/savings-goals'
import { BudgetAlerts } from '@/components/dashboard/budget-alerts'
import { AIInsightsCard } from '@/components/dashboard/AIInsightsCard'
import type { DashboardData } from '@/lib/types'

export function DashboardClient({ data }: { data: DashboardData }) {
  return (
    <CurrencyProvider base={data.baseCurrency}>
      <DashboardInner data={data} />
    </CurrencyProvider>
  )
}

function DashboardInner({ data }: { data: DashboardData }) {
  const { display } = useCurrency()
  const { transactions, connected } = useRealtimeTransactions(
    data.householdId,
    data.initialTransactions,
  )

  // Todas las métricas se recalculan cuando cambian las transacciones (Realtime)
  // o la moneda de visualización.
  const monthTxs = React.useMemo(() => currentMonth(transactions), [transactions])
  const kpis = React.useMemo(() => totals(monthTxs, display), [monthTxs, display])
  const cats = React.useMemo(
    () => byCategory(monthTxs, data.categories, display),
    [monthTxs, data.categories, display],
  )
  const daily = React.useMemo(() => dailyIncomeExpense(monthTxs, display), [monthTxs, display])
  const couple = React.useMemo(
    () => byMember(monthTxs, data.members, display),
    [monthTxs, data.members, display],
  )
  const budgets = React.useMemo(
    () => budgetUsage(monthTxs, data.budgets, data.categories, display),
    [monthTxs, data.budgets, data.categories, display],
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {connected ? (
              <>
                <Wifi className="h-3 w-3 text-emerald-500" /> En tiempo real
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" /> Conectando…
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Moneda</span>
          <CurrencyToggle />
        </div>
      </header>

      <KpiCards income={kpis.income} expenses={kpis.expenses} balance={kpis.balance} />

      <AIInsightsCard />

      <div className="grid gap-6 lg:grid-cols-2">
        <IncomeExpenseChart data={daily} />
        <CategoryDonut data={cats} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <CoupleMode rows={couple.rows} difference={couple.difference} />
        <SavingsGoals goals={data.goals} baseCurrency={data.baseCurrency} />
        <BudgetAlerts usage={budgets} categories={data.categories} baseCurrency={data.baseCurrency} />
      </div>

      <RecentTransactions
        transactions={transactions}
        categories={data.categories}
        members={data.members}
      />
    </div>
  )
}
