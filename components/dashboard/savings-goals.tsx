'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatMoney, type Currency } from '@/lib/finance/rates'
import { GoalDialog } from '@/components/dashboard/goal-dialog'
import type { SavingsGoal } from '@/lib/types'

export function SavingsGoals({
  goals,
  baseCurrency,
}: {
  goals: SavingsGoal[]
  baseCurrency: Currency
}) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>Metas de ahorro</CardTitle>
        <GoalDialog baseCurrency={baseCurrency} />
      </CardHeader>
      <CardContent className="space-y-5">
        {goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no definiste metas de ahorro.
          </p>
        ) : (
          goals.map((g) => {
            const pct = g.target_amount > 0
              ? Math.min((g.current_amount / g.target_amount) * 100, 100)
              : 0
            return (
              <div key={g.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{g.name}</span>
                  <span className="text-muted-foreground">
                    {formatMoney(g.current_amount, g.currency)} /{' '}
                    {formatMoney(g.target_amount, g.currency)}
                  </span>
                </div>
                <Progress
                  value={pct}
                  indicatorClassName={pct >= 100 ? 'bg-emerald-500' : 'bg-primary'}
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{Math.round(pct)}% completado</span>
                  {g.due_date && (
                    <span>
                      Meta: {new Date(g.due_date).toLocaleDateString('es-AR', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </div>
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
