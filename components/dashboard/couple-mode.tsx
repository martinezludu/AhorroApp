'use client'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useCurrency } from '@/components/dashboard/currency-context'

interface MemberRow {
  userId: string
  name: string
  expenses: number
  income: number
}

export function CoupleMode({
  rows,
  difference,
}: {
  rows: MemberRow[]
  difference: number
}) {
  const { fmt } = useCurrency()
  const totalExpenses = rows.reduce((s, r) => s + r.expenses, 0)

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Modo Pareja</CardTitle>
        <CardDescription>Quién aportó qué este mes</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((r) => {
          const pct = totalExpenses > 0 ? (r.expenses / totalExpenses) * 100 : 0
          return (
            <div key={r.userId} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{r.name}</span>
                <span className="text-muted-foreground">{fmt(r.expenses)}</span>
              </div>
              <Progress value={pct} />
            </div>
          )
        })}

        {rows.length >= 2 && (
          <div className="rounded-lg bg-muted p-3 text-sm">
            {Math.abs(difference) < 0.01 ? (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                ¡Están a mano! 🤝
              </span>
            ) : (
              <span>
                <span className="font-medium">
                  {difference > 0 ? rows[0].name : rows[1].name}
                </span>{' '}
                aportó <span className="font-semibold">{fmt(Math.abs(difference))}</span> más.
                Para equilibrar, la otra persona debería poner{' '}
                <span className="font-semibold">{fmt(Math.abs(difference) / 2)}</span>.
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
