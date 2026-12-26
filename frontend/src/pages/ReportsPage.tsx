import { useEffect, useState } from 'react'
import { fetchSalesReport } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { Logo } from '../components/Logo'
import { BarChart, PieChart, STATUS_COLORS, TYPE_COLORS } from '../components/SalesCharts'
import { ButtonBusy, PageSpinner } from '../components/Spinner'
import { money } from '../lib/format'
import { downloadSalesReport } from '../lib/reportPdf'
import { orderTypeLabel, useI18n } from '../i18n/LanguageContext'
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
  const { t } = useI18n()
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
        <p className={kicker}>{t('admin')}</p>
        <h2 className={title}>{t('reports')}</h2>
        <p className={muted}>{t('reportsLead')}</p>
      </div>
      <div className={`${panel} grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end`}>
        <label className="grid gap-1 text-sm">
          <span className={muted}>{t('from')}</span>
          <input className={control} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className={muted}>{t('to')}</span>
          <input className={control} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <button className={btn} disabled={!report || loading} onClick={() => report && downloadSalesReport(report)}>
          <ButtonBusy busy={loading} idle={t('generatePdf')} busyLabel={t('building')} />
        </button>
      </div>
      {error && <p className={alert}>{error}</p>}
      {loading && <PageSpinner label={t('buildingReport')} />}
      {report && !loading && (
        <div className={stack}>
          <div className={panel}>
            <span className={muted}>{t('totalRevenue')}</span>
            <b className="mt-1 block font-serif text-4xl font-medium">{money(report.revenue)}</b>
            <p className={muted}>
              {t('rangeTickets', {
                from: report.from,
                to: report.to,
                count: report.orders,
                tickets: report.orders === 1 ? t('ticketOne') : t('ticketMany'),
              })}
            </p>
          </div>
          <div className={panel}>
            <h3 className="font-serif text-2xl">{t('totalRevenue')}</h3>
            <p className={`${muted} mb-3 text-sm`}>{t('oneBarRange')}</p>
            <BarChart
              points={[{ label: `${report.from} ${t('to')} ${report.to}`, revenue: report.revenue, orders: report.orders }]}
              caption={t('totalRevenueRange')}
              xTitle={t('range')}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={panel}>
              <h3 className="font-serif text-2xl">{t('completedVsCancelled')}</h3>
              <p className={`${muted} mb-3 text-sm`}>{t('comparisonRange')}</p>
              <PieChart
                caption={t('completedVsCancelledRange')}
                slices={[
                  {
                    label: t('completed'),
                    value: report.statusBreakdown.find((item) => item.status === 'completed')?.orders ?? 0,
                    color: STATUS_COLORS.completed,
                  },
                  {
                    label: t('cancelled'),
                    value: report.statusBreakdown.find((item) => item.status === 'cancelled')?.orders ?? 0,
                    color: STATUS_COLORS.cancelled,
                  },
                ]}
              />
            </div>
            <div className={panel}>
              <h3 className="font-serif text-2xl">{t('orderType')}</h3>
              <p className={`${muted} mb-3 text-sm`}>{t('comparisonRange')}</p>
              <PieChart
                caption={t('ordersByTypeRange')}
                slices={report.typeBreakdown.map((item) => ({
                  label: orderTypeLabel(t, item.orderType),
                  value: item.orders,
                  color: TYPE_COLORS[item.orderType],
                }))}
              />
            </div>
          </div>
          {(report.monthCharts ?? []).length > 0 && (
            <div className={stack}>
              <div>
                <h3 className="font-serif text-2xl">{t('monthCharts')}</h3>
                <p className={muted}>{t('monthChartsLead')}</p>
              </div>
              {(report.monthCharts ?? []).map((month) => (
                <div key={`${month.year}-${month.month}`} className={panel}>
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-2xl">{month.label}</h3>
                      <p className={`${muted} text-sm`}>{t('dailyRevenueRange')}</p>
                    </div>
                    <div className="text-end">
                      <span className={muted}>{t('monthRevenue')}</span>
                      <b className="block font-serif text-3xl font-medium">{money(month.revenue)}</b>
                      <span className={muted}>
                        {month.orders} {month.orders === 1 ? t('ticketOne') : t('ticketMany')}
                      </span>
                    </div>
                  </div>
                  <BarChart
                    points={month.dailySales}
                    caption={t('monthDailySales', { label: month.label })}
                    xTitle={t('day')}
                    formatTick={(point) => point.label}
                  />
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <div>
                      <h4 className="font-serif text-xl">{t('completedVsCancelled')}</h4>
                      <p className={`${muted} mb-3 text-sm`}>{t('comparisonFor', { label: month.label })}</p>
                      <PieChart
                        caption={t('monthCompletedVsCancelled', { label: month.label })}
                        slices={[
                          {
                            label: t('completed'),
                            value: month.statusBreakdown?.find((item) => item.status === 'completed')?.orders ?? 0,
                            color: STATUS_COLORS.completed,
                          },
                          {
                            label: t('cancelled'),
                            value: month.statusBreakdown?.find((item) => item.status === 'cancelled')?.orders ?? 0,
                            color: STATUS_COLORS.cancelled,
                          },
                        ]}
                      />
                    </div>
                    <div>
                      <h4 className="font-serif text-xl">{t('orderType')}</h4>
                      <p className={`${muted} mb-3 text-sm`}>{t('comparisonFor', { label: month.label })}</p>
                      <PieChart
                        caption={t('monthOrdersByType', { label: month.label })}
                        slices={(month.typeBreakdown ?? []).map((item) => ({
                          label: orderTypeLabel(t, item.orderType),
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
