import { useEffect, useState } from 'react'
import { fetchSalesReport } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { Logo } from '../components/Logo'
import { BarChart, PieChart, STATUS_COLORS, TYPE_COLORS } from '../components/SalesCharts'
import { ButtonBusy, PageSpinner } from '../components/Spinner'
import { money } from '../lib/format'
import { downloadSalesReport } from '../lib/reportPdf'
import type { SalesReport } from '../types'
import { alert, btn, control, kicker, muted, panel, stack, title } from '../ui'

function localDateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function monthStartKey() {
  const now = new Date()
  return localDateKey(new Date(now.getFullYear(), now.getMonth(), 1))
}

export function ReportsPage() {
  const [from, setFrom] = useState(monthStartKey)
  const [to, setTo] = useState(() => localDateKey())
  const [report, setReport] = useState<SalesReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!from || !to) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void fetchSalesReport(from, to)
      .then((data) => {
        if (!cancelled) setReport(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setReport(null)
          setError(errorMessage(err))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [from, to])

  return (
    <div className={stack}>
      <div>
        <Logo size="sm" className="mb-3" />
        <p className={kicker}>Admin</p>
        <h2 className={title}>Reports</h2>
        <p className={muted}>Choose a date range, review the charts, then download the PDF.</p>
      </div>
      <div className={`${panel} grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end`}>
        <label className="grid gap-1 text-sm">
          <span className={muted}>From</span>
          <input className={control} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className={muted}>To</span>
          <input className={control} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <button className={btn} disabled={!report || loading} onClick={() => report && downloadSalesReport(report)}>
          <ButtonBusy busy={loading} idle="Generate PDF" busyLabel="Building…" />
        </button>
      </div>
      {error && <p className={alert}>{error}</p>}
      {loading && <PageSpinner label="Building the report…" />}
      {report && !loading && (
        <div className={stack}>
          <div className={panel}>
            <span className={muted}>Total revenue</span>
            <b className="mt-1 block font-serif text-4xl font-medium">{money(report.revenue)}</b>
            <p className={muted}>
              {report.from} to {report.to} · {report.orders} {report.orders === 1 ? 'ticket' : 'tickets'}, cancelled orders excluded
            </p>
          </div>
          <div className={panel}>
            <h3 className="font-serif text-2xl">Total revenue</h3>
            <p className={`${muted} mb-3 text-sm`}>One bar for the selected range.</p>
            <BarChart
              points={[{ label: `${report.from} to ${report.to}`, revenue: report.revenue, orders: report.orders }]}
              caption="Total revenue for the selected range"
              xTitle="Range"
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={panel}>
              <h3 className="font-serif text-2xl">Completed vs cancelled</h3>
              <p className={`${muted} mb-3 text-sm`}>Comparison for the selected range.</p>
              <PieChart
                caption="Completed versus cancelled orders in range"
                slices={[
                  {
                    label: 'completed',
                    value: report.statusBreakdown.find((item) => item.status === 'completed')?.orders ?? 0,
                    color: STATUS_COLORS.completed,
                  },
                  {
                    label: 'cancelled',
                    value: report.statusBreakdown.find((item) => item.status === 'cancelled')?.orders ?? 0,
                    color: STATUS_COLORS.cancelled,
                  },
                ]}
              />
            </div>
            <div className={panel}>
              <h3 className="font-serif text-2xl">Order type</h3>
              <p className={`${muted} mb-3 text-sm`}>Comparison for the selected range.</p>
              <PieChart
                caption="Orders by type in range"
                slices={report.typeBreakdown.map((item) => ({
                  label: item.orderType,
                  value: item.orders,
                  color: TYPE_COLORS[item.orderType],
                }))}
              />
            </div>
          </div>
          {(report.monthCharts ?? []).length > 0 && (
            <div className={stack}>
              <div>
                <h3 className="font-serif text-2xl">Month charts</h3>
                <p className={muted}>Each month in the selected range, with that month’s revenue and pie charts.</p>
              </div>
              {(report.monthCharts ?? []).map((month) => (
                <div key={`${month.year}-${month.month}`} className={panel}>
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-2xl">{month.label}</h3>
                      <p className={`${muted} text-sm`}>Daily revenue for the days in this range.</p>
                    </div>
                    <div className="text-right">
                      <span className={muted}>Month revenue</span>
                      <b className="block font-serif text-3xl font-medium">{money(month.revenue)}</b>
                      <span className={muted}>
                        {month.orders} {month.orders === 1 ? 'ticket' : 'tickets'}
                      </span>
                    </div>
                  </div>
                  <BarChart
                    points={month.dailySales}
                    caption={`${month.label} daily sales`}
                    xTitle="Day"
                    formatTick={(point) => point.label}
                  />
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <div>
                      <h4 className="font-serif text-xl">Completed vs cancelled</h4>
                      <p className={`${muted} mb-3 text-sm`}>Comparison for {month.label}</p>
                      <PieChart
                        caption={`${month.label} completed versus cancelled orders`}
                        slices={[
                          {
                            label: 'completed',
                            value: month.statusBreakdown?.find((item) => item.status === 'completed')?.orders ?? 0,
                            color: STATUS_COLORS.completed,
                          },
                          {
                            label: 'cancelled',
                            value: month.statusBreakdown?.find((item) => item.status === 'cancelled')?.orders ?? 0,
                            color: STATUS_COLORS.cancelled,
                          },
                        ]}
                      />
                    </div>
                    <div>
                      <h4 className="font-serif text-xl">Order type</h4>
                      <p className={`${muted} mb-3 text-sm`}>Comparison for {month.label}</p>
                      <PieChart
                        caption={`${month.label} orders by type`}
                        slices={(month.typeBreakdown ?? []).map((item) => ({
                          label: item.orderType,
                          value: item.orders,
                          color: TYPE_COLORS[item.orderType],
                        }))}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
