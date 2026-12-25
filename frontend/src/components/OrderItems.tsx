import { useState } from 'react'
import { mediaUrl, money } from '../lib/format'
import { useAppSelector } from '../store/hooks'
import type { MenuItem, OrderLine } from '../types'
import { muted } from '../ui'

function menuItemId(value: OrderLine['menuItem'] | { _id?: string }) {
  if (!value) return ''
  return typeof value === 'string' ? value : value._id ?? ''
}

export function OrderItemPhoto({
  name,
  image,
  className = 'size-14 rounded-xl',
}: {
  name: string
  image?: string
  className?: string
}) {
  const photo = mediaUrl(image)
  const [failed, setFailed] = useState(false)

  if (!photo || failed) {
    return (
      <div className={`grid shrink-0 place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-lg text-ink-soft ${className}`}>
        {name.slice(0, 1)}
      </div>
    )
  }

  return (
    <img
      className={`shrink-0 object-cover object-center ${className}`}
      src={photo}
      alt={name}
      onError={() => setFailed(true)}
    />
  )
}

function photoFor(menus: MenuItem[], item: OrderLine) {
  const id = menuItemId(item.menuItem)
  return menus.find((menu) => menu._id === id)?.images?.[0]
}

export function OrderItems({
  items,
  detailed = false,
}: {
  items: OrderLine[]
  detailed?: boolean
}) {
  const menus = useAppSelector((state) => state.catalog.menus)

  if (detailed) {
    return (
      <div className="grid gap-3">
        {items.map((item, index) => (
          <div className="flex items-center justify-between gap-3" key={`${menuItemId(item.menuItem)}-${index}`}>
            <div className="flex min-w-0 items-center gap-3">
              <OrderItemPhoto name={item.name} image={photoFor(menus, item)} />
              <div className="min-w-0">
                <p>
                  {item.quantity} × {item.name}
                </p>
                {item.specialInstructions && <p className={`${muted} text-sm`}>{item.specialInstructions}</p>}
              </div>
            </div>
            <span>{money((item.subtotal ?? item.unitPrice * item.quantity) || 0)}</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, index) => (
        <div
          className="flex items-center gap-2 rounded-full border border-line bg-cream/70 py-1 pr-3 pl-1"
          key={`${menuItemId(item.menuItem)}-${index}`}
          title={`${item.quantity} × ${item.name}`}
        >
          <OrderItemPhoto name={item.name} image={photoFor(menus, item)} className="size-9 rounded-full" />
          <span className="whitespace-nowrap text-sm">
            {item.quantity} × {item.name}
          </span>
        </div>
      ))}
    </div>
  )
}
