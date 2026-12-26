export const page = 'mx-auto w-[min(1120px,calc(100%-8vw))] pb-16 pt-9'
export const narrow = `${page} max-w-lg`
export const kicker = 'text-xs font-semibold uppercase tracking-[0.18em] text-ember-deep'
export const title = 'font-serif text-[clamp(1.8rem,3vw,2.5rem)] font-medium tracking-tight'
export const display = 'my-2 font-serif text-[clamp(3rem,6vw,5.4rem)] font-medium leading-[0.92] tracking-tight'
export const btn =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-ember px-4 py-2.5 font-medium text-white disabled:cursor-wait disabled:opacity-60'
export const btnGhost =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-current bg-transparent px-4 py-2.5 font-medium disabled:cursor-wait disabled:opacity-60'
export const btnSmall = 'px-3 py-1.5 text-sm'
export const btnDanger =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-red-200 bg-transparent px-3 py-1.5 text-sm text-danger disabled:cursor-wait disabled:opacity-60'
export const panel = 'rounded-2xl border border-line bg-paper p-4 shadow-[0_18px_50px_rgba(28,20,16,0.06)]'
export const chatBox =
  'flex max-h-[min(32rem,62vh)] min-h-72 flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.06)]'
export const chatScroll = 'min-h-0 flex-1 overflow-y-auto bg-[#f7f1e8] p-4'

export function chatBubble(mine: boolean) {
  return mine
    ? 'ms-auto max-w-[min(28rem,85%)] rounded-2xl rounded-ee-md bg-ember px-3.5 py-2.5 text-white shadow-[0_8px_20px_rgba(196,81,44,0.18)]'
    : 'me-auto max-w-[min(28rem,85%)] rounded-2xl rounded-es-md border border-line bg-paper px-3.5 py-2.5 text-ink shadow-[0_8px_20px_rgba(28,20,16,0.05)]'
}

export function chatMeta(mine: boolean) {
  return mine ? 'text-xs text-white/80' : 'text-xs text-bark'
}
export const stack = 'grid gap-3'
export const split = 'grid items-start gap-4 lg:grid-cols-[1.4fr_0.8fr]'
export const splitEven = 'grid items-start gap-4 md:grid-cols-2'
export const muted = 'text-bark'
export const alert = 'rounded-xl bg-[#f8e8e2] px-3 py-2.5 text-[#6e2616]'
export const ok = 'mt-4 rounded-xl bg-moss px-3 py-2.5 text-olive'
export const empty = 'py-8 text-bark'
export const grid = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
export const stats = 'grid grid-cols-2 gap-3 lg:grid-cols-4'
export const sheet =
  'w-full border-collapse text-start [&_td]:border-b [&_td]:border-line [&_td]:px-1.5 [&_td]:py-3 [&_td]:align-middle [&_th]:border-b [&_th]:border-line [&_th]:px-1.5 [&_th]:py-3 [&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.08em] [&_th]:text-bark'
export const control =
  'w-full rounded-xl border border-line bg-white px-3 py-2.5 outline-none focus:border-ember'

export function pill(status?: string) {
  const tone =
    status === 'available' || status === 'completed' || status === 'served' || status === 'delivered'
      ? 'bg-moss text-olive'
      : status === 'occupied' || status === 'preparing' || status === 'pending'
        ? 'bg-[#f8e7cf] text-[#8a4b12]'
        : status === 'out_of_service' || status === 'cancelled'
          ? 'bg-[#f8e4e4] text-danger'
          : status === 'ready' || status === 'reserved' || status === 'dispatch'
            ? 'bg-[#e7eef8] text-[#24456d]'
            : 'bg-[#efe6da] text-ink'
  return `inline-flex items-center rounded-full px-2 py-0.5 text-xs capitalize ${tone}`
}

export function chip(active: boolean) {
  return `cursor-pointer rounded-full border px-3 py-1.5 text-sm ${
    active ? 'border-ink bg-ink text-cream' : 'border-line bg-transparent text-ink'
  }`
}
