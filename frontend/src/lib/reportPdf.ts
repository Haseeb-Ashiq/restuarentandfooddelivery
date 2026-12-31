import { jsPDF } from 'jspdf'
import { currentCurrency, money } from './format'
import { readStoredLanguage } from '../i18n/LanguageContext'
import { dictionaries, type MessageKey } from '../i18n/messages'
import type { MonthChart, SalesPoint, SalesReport } from '../types'

type Vars = Record<string, string | number>

function t(key: MessageKey, vars?: Vars) {
  const lang = readStoredLanguage()
  const template = dictionaries[lang][key] ?? dictionaries.en[key]
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''))
}

function orderTypeText(type?: string) {
  if (type === 'delivery') return t('delivery')
  if (type === 'takeaway') return t('takeaway')
  if (type === 'dine-in') return t('dineIn')
  return type || ''
}

interface PdfSlice {
  label: string
  value: number
  color: [number, number, number]
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ]
}

function percent(value: number, total: number) {
  if (total === 0) return '0%'
  const amount = (value / total) * 100
  return `${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(1)}%`
}

function compactMoney(value: number) {
  const currency = currentCurrency()
  const prefix = currency === 'USD' ? '$' : `${currency} `
  if (value >= 1000) {
    const thousands = value / 1000
    return `${prefix}${thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)}k`
  }
  if (value >= 100) return `${prefix}${Math.round(value)}`
  return money(value).replace('.00', '')
}

function ticketLabel(count: number) {
  return `${count} ${count === 1 ? t('ticketOne') : t('ticketMany')}`
}

async function loadLogoDataUrl() {
  try {
    const response = await fetch('/logo-mark.png')
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function drawHeader(doc: jsPDF, report: SalesReport, logoDataUrl?: string | null) {
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setFillColor(28, 20, 16)
  doc.rect(0, 0, pageWidth, 64, 'F')
  if (logoDataUrl) doc.addImage(logoDataUrl, 'PNG', 28, 12, 40, 40)
  doc.setTextColor(246, 239, 228)
  doc.setFontSize(18)
  doc.text(t('salesReport'), logoDataUrl ? 78 : 40, 30)
  doc.setFontSize(11)
  doc.text(`${report.from} ${t('to')} ${report.to}`, logoDataUrl ? 78 : 40, 48)
}

function ensureSpace(doc: jsPDF, report: SalesReport, y: number, needed: number, logoDataUrl?: string | null) {
  const pageHeight = doc.internal.pageSize.getHeight()
  if (y + needed <= pageHeight - 36) return y
  doc.addPage()
  drawHeader(doc, report, logoDataUrl)
  return 88
}

function drawBars(
  doc: jsPDF,
  points: SalesPoint[],
  x: number,
  y: number,
  width: number,
  height: number,
  options?: { showValues?: boolean; tickEvery?: number },
) {
  const showValues = options?.showValues ?? true
  const tickEvery = options?.tickEvery ?? 1
  const max = Math.max(...points.map((point) => point.revenue), 1)
  const gap = points.length > 16 ? 3 : 8
  const rawWidth = (width - gap * (points.length + 1)) / Math.max(points.length, 1)
  const barWidth = points.length === 1 ? Math.min(Math.max(rawWidth, 4), 92) : Math.max(rawWidth, 4)
  const usedWidth = points.length * barWidth + (points.length + 1) * gap
  const offset = Math.max((width - usedWidth) / 2, 0)
  doc.setDrawColor(228, 216, 200)
  doc.line(x, y + height, x + width, y + height)

  points.forEach((point, index) => {
    const barHeight = point.revenue > 0 ? Math.max((point.revenue / max) * (height - 18), 4) : 0
    const barX = x + offset + gap + index * (barWidth + gap)
    const barY = y + height - barHeight
    doc.setFillColor(196, 81, 44)
    if (barHeight > 0) doc.rect(barX, barY, barWidth, barHeight, 'F')
    if (showValues && point.revenue > 0) {
      doc.setFontSize(barWidth < 18 ? 6 : 8)
      doc.setTextColor(28, 20, 16)
      doc.text(compactMoney(point.revenue), barX + barWidth / 2, barY - 4, { align: 'center' })
    }
    const showTick = index % tickEvery === 0 || index === points.length - 1
    if (showTick) {
      doc.setFontSize(points.length > 16 ? 7 : 8)
      doc.setTextColor(109, 94, 82)
      doc.text(point.label, barX + barWidth / 2, y + height + 12, { align: 'center' })
    }
  })
}

function drawPie(doc: jsPDF, slices: PdfSlice[], cx: number, cy: number, radius: number) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  if (total === 0) {
    doc.setTextColor(109, 94, 82)
    doc.setFontSize(10)
    doc.text(t('noOrders'), cx, cy, { align: 'center' })
    return
  }

  let start = -Math.PI / 2
  slices
    .filter((slice) => slice.value > 0)
    .forEach((slice) => {
      const sweep = (slice.value / total) * Math.PI * 2
      const end = start + sweep
      const steps = Math.max(Math.ceil((sweep / Math.PI) * 24), 8)
      doc.setFillColor(...slice.color)
      for (let step = 0; step < steps; step += 1) {
        const a1 = start + (sweep * step) / steps
        const a2 = start + (sweep * (step + 1)) / steps
        doc.triangle(
          cx,
          cy,
          cx + Math.cos(a1) * radius,
          cy + Math.sin(a1) * radius,
          cx + Math.cos(a2) * radius,
          cy + Math.sin(a2) * radius,
          'F',
        )
      }
      const mid = start + sweep / 2
      if (slice.value / total >= 0.08) {
        doc.setTextColor(255, 250, 244)
        doc.setFontSize(9)
        doc.text(percent(slice.value, total), cx + Math.cos(mid) * radius * 0.55, cy + Math.sin(mid) * radius * 0.55, {
          align: 'center',
        })
      }
      start = end
    })
}

function drawLegend(doc: jsPDF, slices: PdfSlice[], x: number, y: number) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  slices.forEach((slice, index) => {
    const rowY = y + index * 16
    doc.setFillColor(...slice.color)
    doc.circle(x, rowY, 4, 'F')
    doc.setTextColor(28, 20, 16)
    doc.setFontSize(9)
    doc.text(slice.label, x + 10, rowY + 3)
    doc.setTextColor(109, 94, 82)
    doc.text(`${percent(slice.value, total)} · ${slice.value}`, x + 78, rowY + 3)
  })
}

function drawMonthRevenueTable(doc: jsPDF, points: SalesPoint[], x: number, y: number) {
  const soldDays = points.filter((point) => point.revenue > 0)
  if (soldDays.length === 0) {
    doc.setTextColor(109, 94, 82)
    doc.setFontSize(10)
    doc.text(t('noSalesMonth'), x, y)
    return y + 18
  }

  doc.setFontSize(9)
  doc.setTextColor(109, 94, 82)
  doc.text(t('day'), x, y)
  doc.text(t('revenue'), x + 70, y)
  doc.text(t('tickets'), x + 160, y)
  let rowY = y + 14
  soldDays.forEach((point) => {
    doc.setTextColor(28, 20, 16)
    doc.text(point.label, x, rowY)
    doc.text(money(point.revenue), x + 70, rowY)
    doc.setTextColor(109, 94, 82)
    doc.text(String(point.orders), x + 160, rowY)
    rowY += 13
  })
  return rowY + 8
}

function monthOutcomeSlices(month: MonthChart): PdfSlice[] {
  return [
    {
      label: t('completed'),
      value: month.statusBreakdown?.find((item) => item.status === 'completed')?.orders ?? 0,
      color: hexToRgb('#2f6b45'),
    },
    {
      label: t('cancelled'),
      value: month.statusBreakdown?.find((item) => item.status === 'cancelled')?.orders ?? 0,
      color: hexToRgb('#9d2c2c'),
    },
  ]
}

function monthTypeSlices(month: MonthChart): PdfSlice[] {
  return (month.typeBreakdown ?? []).map((item) => ({
    label: orderTypeText(item.orderType),
    value: item.orders,
    color: hexToRgb(item.orderType === 'dine-in' ? '#c4512c' : item.orderType === 'takeaway' ? '#c47a2c' : '#24456d'),
  }))
}

function drawMonthChart(doc: jsPDF, report: SalesReport, month: MonthChart, startY: number, logoDataUrl?: string | null) {
  const pageWidth = doc.internal.pageSize.getWidth()
  let y = ensureSpace(doc, report, startY, 250, logoDataUrl)

  doc.setTextColor(28, 20, 16)
  doc.setFontSize(14)
  doc.text(month.label, 40, y)
  doc.setFontSize(11)
  doc.setTextColor(109, 94, 82)
  doc.text(t('monthRevenue'), pageWidth - 40, y - 10, { align: 'right' })
  doc.setTextColor(28, 20, 16)
  doc.setFontSize(16)
  doc.text(money(month.revenue), pageWidth - 40, y + 8, { align: 'right' })
  doc.setFontSize(10)
  doc.setTextColor(109, 94, 82)
  doc.text(ticketLabel(month.orders), pageWidth - 40, y + 22, { align: 'right' })
  doc.text(t('dailyRevenueRange'), 40, y + 18)

  const chartTop = y + 36
  const showValues = month.dailySales.length <= 16
  drawBars(doc, month.dailySales, 40, chartTop, pageWidth - 80, 140, {
    showValues,
    tickEvery: month.dailySales.length > 20 ? 2 : 1,
  })

  y = chartTop + 168
  if (!showValues) {
    y = ensureSpace(doc, report, y, 40 + month.dailySales.filter((point) => point.revenue > 0).length * 13, logoDataUrl)
    y = drawMonthRevenueTable(doc, month.dailySales, 40, y)
  }

  y = ensureSpace(doc, report, y, 190, logoDataUrl)
  const outcomeSlices = monthOutcomeSlices(month)
  const typeSlices = monthTypeSlices(month)
  doc.setTextColor(28, 20, 16)
  doc.setFontSize(12)
  doc.text(t('completedVsCancelled'), 40, y)
  doc.text(t('orderType'), 330, y)
  drawPie(doc, outcomeSlices, 92, y + 78, 46)
  drawLegend(doc, outcomeSlices, 150, y + 62)
  drawPie(doc, typeSlices, 372, y + 78, 46)
  drawLegend(doc, typeSlices, 430, y + 54)
  return y + 150
}

export async function downloadSalesReport(report: SalesReport) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const logoDataUrl = await loadLogoDataUrl()
  drawHeader(doc, report, logoDataUrl)

  doc.setTextColor(109, 94, 82)
  doc.setFontSize(11)
  doc.text(t('totalRevenue'), 40, 96)
  doc.setTextColor(28, 20, 16)
  doc.setFontSize(26)
  doc.text(money(report.revenue), 40, 124)
  doc.setFontSize(11)
  doc.setTextColor(109, 94, 82)
  doc.text(
    t('ticketsCancelledExcluded', {
      count: report.orders,
      tickets: report.orders === 1 ? t('ticketOne') : t('ticketMany'),
    }),
    40,
    144,
  )

  doc.setTextColor(28, 20, 16)
  doc.setFontSize(14)
  doc.text(t('totalRevenue'), 40, 176)
  doc.setFontSize(10)
  doc.setTextColor(109, 94, 82)
  doc.text(t('oneBarRange'), 40, 192)
  drawBars(
    doc,
    [{ label: `${report.from} ${t('to')} ${report.to}`, revenue: report.revenue, orders: report.orders }],
    40,
    206,
    pageWidth - 80,
    130,
  )

  const completed = report.statusBreakdown.find((item) => item.status === 'completed')?.orders ?? 0
  const cancelled = report.statusBreakdown.find((item) => item.status === 'cancelled')?.orders ?? 0
  const outcomeSlices: PdfSlice[] = [
    { label: t('completed'), value: completed, color: hexToRgb('#2f6b45') },
    { label: t('cancelled'), value: cancelled, color: hexToRgb('#9d2c2c') },
  ]
  const typeSlices: PdfSlice[] = report.typeBreakdown.map((item) => ({
    label: orderTypeText(item.orderType),
    value: item.orders,
    color: hexToRgb(item.orderType === 'dine-in' ? '#c4512c' : item.orderType === 'takeaway' ? '#c47a2c' : '#24456d'),
  }))

  doc.setTextColor(28, 20, 16)
  doc.setFontSize(14)
  doc.text(t('completedVsCancelled'), 40, 372)
  drawPie(doc, outcomeSlices, 92, 455, 48)
  drawLegend(doc, outcomeSlices, 150, 438)

  doc.setFontSize(14)
  doc.setTextColor(28, 20, 16)
  doc.text(t('orderType'), 330, 372)
  drawPie(doc, typeSlices, 372, 455, 48)
  drawLegend(doc, typeSlices, 430, 430)

  let y = 540
  const months = report.monthCharts ?? []
  if (months.length > 0) {
    y = ensureSpace(doc, report, y, 306, logoDataUrl)
    doc.setTextColor(28, 20, 16)
    doc.setFontSize(16)
    doc.text(t('monthCharts'), 40, y)
    doc.setFontSize(10)
    doc.setTextColor(109, 94, 82)
    doc.text(t('monthChartsLead'), 40, y + 16)
    y += 40
    months.forEach((month) => {
      y = drawMonthChart(doc, report, month, y, logoDataUrl)
    })
  }

  doc.save(`rue-ember-report-${report.from}-to-${report.to}.pdf`)
}
