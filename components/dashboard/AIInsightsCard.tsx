'use client'

import * as React from 'react'
import { Sparkles, ChevronDown, TrendingUp, AlertTriangle, Lightbulb, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatMoney, type Currency } from '@/lib/finance/rates'
import type { Insight } from '@/lib/insights'

const SEVERITY: Record<string, { variant: 'secondary' | 'warning' | 'destructive'; label: string }> = {
  low: { variant: 'secondary', label: 'Leve' },
  medium: { variant: 'warning', label: 'Moderado' },
  high: { variant: 'destructive', label: 'Alto' },
}

export function AIInsightsCard() {
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [insight, setInsight] = React.useState<Insight | null>(null)
  const [baseCurrency, setBaseCurrency] = React.useState<Currency>('ARS')
  const [error, setError] = React.useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/insights')
      if (!res.ok) throw new Error('No se pudo generar el análisis')
      const data = await res.json()
      setInsight(data.insight)
      setBaseCurrency(data.baseCurrency)
    } catch (e: any) {
      setError(e.message ?? 'Error inesperado')
    } finally {
      setLoading(false)
    }
  }

  function toggle() {
    const next = !open
    setOpen(next)
    if (next && !insight && !loading) load()
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader className="cursor-pointer" onClick={toggle}>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Insights de IA
            {insight && (
              <Badge variant="secondary" className="ml-1">
                Salud {insight.health_score}/100
              </Badge>
            )}
          </CardTitle>
          <ChevronDown
            className={`h-5 w-5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </CardHeader>

      {open && (
        <CardContent className="space-y-4">
          {loading && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin" /> Analizando tus finanzas del mes…
            </p>
          )}

          {error && (
            <div className="flex items-center justify-between rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={load}>
                Reintentar
              </Button>
            </div>
          )}

          {insight && !loading && (
            <>
              {/* Resumen */}
              <section>
                <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
                  <TrendingUp className="h-4 w-4 text-primary" /> Resumen del mes
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{insight.summary}</p>
              </section>

              {/* Consejo de ahorro */}
              <section className="rounded-lg bg-primary/10 p-3">
                <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
                  <Lightbulb className="h-4 w-4 text-amber-500" /> Consejo personalizado
                </h3>
                <p className="text-sm">{insight.saving_tip}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Mayor gasto: <b>{insight.top_category.name}</b> —{' '}
                  {formatMoney(insight.top_category.amount, baseCurrency)}
                </p>
              </section>

              {/* Anomalías */}
              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                  <AlertTriangle className="h-4 w-4 text-rose-500" /> Gastos atípicos
                </h3>
                {insight.anomalies.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Ninguno detectado. ¡Buen control este mes! 🎯
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {insight.anomalies.map((a, i) => {
                      const s = SEVERITY[a.severity] ?? SEVERITY.low
                      return (
                        <li
                          key={i}
                          className="flex items-center justify-between rounded-lg border p-2.5 text-sm"
                        >
                          <span>
                            <span className="font-medium">{a.description}</span>
                            <span className="block text-xs text-muted-foreground">{a.category}</span>
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="font-semibold text-rose-500">
                              {formatMoney(a.amount, baseCurrency)}
                            </span>
                            <Badge variant={s.variant}>{s.label}</Badge>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <div className="flex justify-end">
                <Button size="sm" variant="ghost" onClick={load} disabled={loading}>
                  <RefreshCw className="h-3.5 w-3.5" /> Regenerar
                </Button>
              </div>
            </>
          )}
        </CardContent>
      )}
    </Card>
  )
}
