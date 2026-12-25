import { useEffect, useState } from 'react'
import { fetchSalesStats } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { PageSpinner } from './Spinner'
import { money } from '../lib/format'
import type { OrderStatus, OrderType, SalesPoint, SalesStats } from '../types'
import { alert, empty, muted, panel, stack } from '../ui'

function compactMoney(value: number) {
  if (value >= 1000) {
    const thousands = value / 1000
    return `$${thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)}k`
  }
  if (value >= 100) return `$${Math.round(value)}`
  return money(value).replace('.00', '')
}

function niceMax(value: number) {
  if (value <= 0) return 1
  const exponent = Math.floor(Math.log10(value))
  const base = 10 ** exponent
  const scaled = value / base
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10
  return nice * base
}

function hourLabel(hour?: number, fallback = '') {
  if (hour === undefined) return fallback
  const suffix = hour < 12 ? 'AM' : 'PM'
  const display = hour % 12 || 12
  return `${display} ${suffix}`
}

function hourTick(hour?: number, fallback = '') {
  if (hour === undefined) return fallback
  const suffix = hour < 12 ? 'a' : 'p'
  const display = hour % 12 || 12
  return `${display}${suffix}`
}

function ticketLabel(count: number) {
  return `${count} ${count === 1 ? 'ticket' : 'tickets'}`
}

export const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: '#c47a2c',
  preparing: '#c4512c',
  ready: '#24456d',
  served: '#3e5344',
  dispatch: '#24456d',
  delivered: '#3e5344',
  completed: '#2f6b45',
  cancelled: '#9d2c2c',
}

export const TYPE_COLORS: Record<OrderType, string> = {
  'dine-in': '#c4512c',
  takeaway: '#c47a2c',
  delivery: '#24456d',
}

interface PieSlice {
  label: string
  value: number
  color: string
}

function polar(cx: number, cy: number, radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180
  return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)] as const
}

function slicePath(cx: number, cy: number, radius: number, start: number, end: number) {
  const [x1, y1] = polar(cx, cy, radius, start)
  const [x2, y2] = polar(cx, cy, radius, end)
  const large = end - start > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`
}

function percent(value: number, total: number) {
  if (total === 0) return '0%'
  const amount = (value / total) * 100
  return `${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(1)}%`
}

export function PieChart({ slices, caption }: { slices: PieSlice[]; caption: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const visible = slices.filter((slice) => slice.value > 0)

  if (total === 0) {
    return <p className={empty}>No orders yet.</p>
  }

  let cursor = 0
  const arcs = visible.map((slice) => {
    const start = cursor
    const sweep = (slice.value / total) * 360
    cursor += sweep
    return { ...slice, start, end: cursor, mid: start + sweep / 2 }
  })

  return (
    <div className="grid items-center gap-4 sm:grid-cols-[12rem_1fr]">
      <svg viewBox="0 0 200 200" className="mx-auto h-48 w-48" role="img" aria-label={caption}>
        {arcs.length === 1 ? (
          <circle cx="100" cy="100" r="78" fill={arcs[0].color} />
        ) : (
          arcs.map((slice) => (
            <path key={slice.label} d={slicePath(100, 100, 78, slice.start, slice.end)} fill={slice.color} />
          ))
        )}
        {arcs.map((slice) => {
          const share = slice.value / total
          if (share < 0.08) return null
          const [x, y] = polar(100, 100, 46, slice.mid)
          return (
            <text
              key={`${slice.label}-label`}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#fffaf4"
              fontSize="11"
              fontWeight="600"
            >
              {percent(slice.value, total)}
            </text>
          )
        })}
      </svg>
      <ul className="grid gap-2 text-sm">
        {slices.map((slice) => (
          <li key={slice.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 capitalize">
              <span className="size-2.5 rounded-full" style={{ background: slice.color }} />
              {slice.label}
            </span>
            <span className={muted}>
              {percent(slice.value, total)} · {ticketLabel(slice.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BarChart({
  points,
  caption,
  xTitle,
  formatTick,
}: {
  points: SalesPoint[]
  caption: string
  xTitle: string
  formatTick?: (point: SalesPoint, index: number) => string
}) {
  const peak = Math.max(...points.map((point) => point.revenue), 0)
  const max = niceMax(peak)
  const ticks = [max, max / 2, 0]
  const hasSales = peak > 0
  const peakPoint = points.reduce((best, point) => (point.revenue > best.revenue ? point : best), points[0])

  if (!hasSales) {
    return <p className={empty}>No sales in this period yet.</p>
  }

  return (
    <div>
      <p className={`${muted} mb-3 text-sm`}>
        Peak: {peakPoint.hour !== undefined ? hourLabel(peakPoint.hour, peakPoint.label) : peakPoint.label} · {money(peakPoint.revenue)} · {ticketLabel(peakPoint.orders)}
      </p>
      <div className="grid grid-cols-[3.2rem_1fr] gap-2">
        <div className="flex h-72 flex-col pt-10 text-right text-[0.7rem] text-bark">
          <div className="flex flex-1 flex-col justify-between">
            {ticks.map((tick) => (
              <span key={tick}>{compactMoney(tick)}</span>
            ))}
          </div>
        </div>
        <div>
          <div className="relative h-72" role="img" aria-label={caption}>
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute right-0 left-0 border-t border-line"
                style={{ top: `calc(2.5rem + ${(max - tick) / max} * (100% - 2.5rem))` }}
              />
            ))}
            <div className={`absolute inset-x-0 top-10 bottom-0 flex items-end gap-1 ${points.length === 1 ? 'justify-center' : ''}`}>
              {points.map((point, index) => {
                const height = point.revenue > 0 ? Math.max((point.revenue / max) * 100, 4) : 0
                const tick = formatTick ? formatTick(point, index) : point.label
                return (
                  <div key={point.label} className={`relative h-full min-w-0 ${points.length === 1 ? 'w-24 flex-none' : 'flex-1'}`}>
                    {point.revenue > 0 && (
                      <span
                        className="absolute left-1/2 z-10 w-max -translate-x-1/2 text-center text-[0.65rem] font-medium leading-tight text-ink"
                        style={{ bottom: `calc(${height}% + 0.2rem)` }}
                      >
                        {compactMoney(point.revenue)}
                        <span className="block font-normal text-bark">{ticketLabel(point.orders)}</span>
                      </span>
                    )}
                    <span className="sr-only">
                      {tick}: {money(point.revenue)} from {ticketLabel(point.orders)}
                    </span>
                    <div
                      className={`absolute bottom-0 w-full rounded-t-md ${point.revenue > 0 ? 'bg-ember' : 'bg-transparent'}`}
                      style={{ height: `${height}%` }}
                      title={`${tick} · ${money(point.revenue)} · ${ticketLabel(point.orders)}`}
                    />
                  </div>
                )
              })}
            </div>
          </div>
          <div className={`mt-2 flex gap-1 text-[0.65rem] text-bark ${points.length === 1 ? 'justify-center' : ''}`}>
            {points.map((point, index) => {
              const tick = formatTick ? formatTick(point, index) : point.label
              const show = points.length <= 12 || index % 3 === 0
              return (
                <span key={point.label} className={`min-w-0 text-center leading-tight ${points.length === 1 ? 'w-40 flex-none' : 'flex-1'}`}>
                  {show ? tick : ''}
                </span>
              )
            })}
          </div>
          <p className="mt-1 text-center text-xs font-medium uppercase tracking-[0.12em] text-bark">{xTitle}</p>
        </div>
      </div>
      <p className="mt-2 text-xs font-medium uppercase tracking-[0.12em] text-bark">Revenue</p>
    </div>
  )
}

export function AdminSalesPanel({ refreshKey }: { refreshKey?: string }) {
  const [statsData, setStatsData] = useState<SalesStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void fetchSalesStats()
      .then((data) => {
        if (!cancelled) setStatsData(data)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  if (loading && !statsData) return <PageSpinner label="Loading sales…" />
  if (error) return <p className={alert}>{error}</p>
  if (!statsData) return null
  const statusBreakdown = statsData.statusBreakdown ?? []
  const typeBreakdown = statsData.typeBreakdown ?? []

  return (
    <div className={stack}>
      <div>
        <h3 className="font-serif text-2xl">Revenue</h3>
        <p className={muted}>Cancelled tickets are left out of these totals.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className={panel}>
          <span className={muted}>Today</span>
          <b className="block font-serif text-4xl font-medium">{money(statsData.revenue.today)}</b>
          <span className={muted}>{ticketLabel(statsData.revenue.todayOrders)}</span>
        </div>
        <div className={panel}>
          <span className={muted}>This month</span>
          <b className="block font-serif text-4xl font-medium">{money(statsData.revenue.month)}</b>
          <span className={muted}>{ticketLabel(statsData.revenue.monthOrders)}</span>
        </div>
        <div className={panel}>
          <span className={muted}>All sales</span>
          <b className="block font-serif text-4xl font-medium">{money(statsData.revenue.total)}</b>
          <span className={muted}>{ticketLabel(statsData.revenue.totalOrders)}</span>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={panel}>
          <h3 className="font-serif text-2xl">Today sales</h3>
          <p className={`${muted} mb-3 text-sm`}>Hourly revenue for today.</p>
          <BarChart
            points={statsData.todaySales}
            caption="Today sales by hour"
            xTitle="Hour"
            formatTick={(point) => hourTick(point.hour, point.label)}
          />
        </div>
        <div className={panel}>
          <h3 className="font-serif text-2xl">Month sales</h3>
          <p className={`${muted} mb-3 text-sm`}>Monthly revenue for the last 12 months.</p>
          <BarChart points={statsData.monthSales} caption="Sales by month" xTitle="Month" />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={panel}>
          <h3 className="font-serif text-2xl">Completed vs cancelled</h3>
          <p className={`${muted} mb-3 text-sm`}>Share of tickets that finished or were cancelled.</p>
          <PieChart
            caption="Completed versus cancelled orders"
            slices={[
              {
                label: 'completed',
                value: statusBreakdown.find((item) => item.status === 'completed')?.orders ?? 0,
                color: STATUS_COLORS.completed,
              },
              {
                label: 'cancelled',
                value: statusBreakdown.find((item) => item.status === 'cancelled')?.orders ?? 0,
                color: STATUS_COLORS.cancelled,
              },
            ]}
          />
        </div>
        <div className={panel}>
          <h3 className="font-serif text-2xl">Order type</h3>
          <p className={`${muted} mb-3 text-sm`}>Share of dine-in, takeaway, and delivery tickets.</p>
          <PieChart
            caption="Orders by type"
            slices={typeBreakdown.map((item) => ({
              label: item.orderType,
              value: item.orders,
              color: TYPE_COLORS[item.orderType],
            }))}
          />
        </div>
      </div>
    </div>
  )
}
