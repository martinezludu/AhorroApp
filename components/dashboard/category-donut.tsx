'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useCurrency } from '@/components/dashboard/currency-context'

interface Slice {
  id: string
  name: string
  icon: string
  color: string
  value: number
}

export function CategoryDonut({ data }: { data: Slice[] }) {
  const { fmt } = useCurrency()
  const total = data.reduce((s, d) => s + d.value, 0)

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Gastos por categoría</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Todavía no hay gastos este mes.
          </p>
        ) : (
          <div className="flex flex-col items-center gap-4 lg:flex-row">
            <div className="relative h-56 w-full lg:w-1/2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {data.map((d) => (
                      <Cell key={d.id} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => fmt(v)}
                    contentStyle={{ borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xs text-muted-foreground">Total</span>
                <span className="text-lg font-bold">{fmt(total)}</span>
              </div>
            </div>

            <ul className="w-full space-y-2 lg:w-1/2">
              {data.slice(0, 6).map((d) => (
                <li key={d.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    <span>
                      {d.icon} {d.name}
                    </span>
                  </span>
                  <span className="font-medium">
                    {total > 0 ? Math.round((d.value / total) * 100) : 0}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
