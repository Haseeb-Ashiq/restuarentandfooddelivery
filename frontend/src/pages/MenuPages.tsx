import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { PageSpinner } from '../components/Spinner'
import { mediaUrl, money, categoryId } from '../lib/format'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { addToCart } from '../store/slices/cartSlice'
import { loadCatalog } from '../store/slices/catalogSlice'
import type { MenuItem } from '../types'
import { alert, btn, btnGhost, chip, control, display, empty, grid, kicker, muted, page, title } from '../ui'

function DishCard({ item, categoryName, index = 0 }: { item: MenuItem; categoryName?: string; index?: number }) {
  const dispatch = useAppDispatch()
  const photo = mediaUrl(item.images?.[0])
  const [failed, setFailed] = useState(false)
  const showPhoto = Boolean(photo) && !failed

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)] transition duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_26px_60px_rgba(28,20,16,0.16)] motion-safe:animate-dish-in"
      style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
    >
      <div className="relative aspect-4/3 overflow-hidden bg-linear-to-br from-[#efe2d0] to-[#d7c3a6]">
        {showPhoto ? (
          <img
            className="absolute inset-0 h-full w-full object-cover object-center transition duration-500 ease-out group-hover:scale-105"
            src={photo}
            alt={item.name}
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="grid h-full place-items-center font-serif text-3xl text-ink-soft">{item.name.slice(0, 1)}</div>
        )}
        {item.isFeatured && (
          <span className="absolute top-3 left-3 rounded-full bg-ink/80 px-2.5 py-1 text-[0.7rem] font-medium tracking-wide text-cream backdrop-blur-sm">
            Featured
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-3">
          <strong>{item.name}</strong>
          <span className="font-serif text-xl">{money(item.price)}</span>
        </div>
        <p className={muted}>{categoryName || 'Kitchen'}</p>
        <p>{item.description || 'Prepared to order.'}</p>
        <button
          className={`${btn} mt-auto transition duration-200 hover:bg-ember-deep`}
          disabled={item.isAvailable === false}
          onClick={() =>
            dispatch(
              addToCart({
                menuItem: item._id,
                name: item.name,
                unitPrice: Number(item.price),
                image: item.images?.[0],
              }),
            )
          }
        >
          {item.isAvailable === false ? 'Sold out' : 'Add to cart'}
        </button>
      </div>
    </article>
  )
}

export function HomePage() {
  const dispatch = useAppDispatch()
  const { menus, categories, status, error } = useAppSelector((state) => state.catalog)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  const names = new Map(categories.map((category) => [category._id, category.name]))
  const featured = menus.filter((item) => item.isFeatured || item.isAvailable !== false).slice(0, 3)

  return (
    <div className={page}>
      <section className="grid items-end gap-10 py-6 pb-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <Logo size="lg" className="mb-5" />
          <p className={kicker}>Dining room · open tonight</p>
          <h1 className={display}>Supper, with the lights low.</h1>
          <p className="max-w-xl text-lg text-ink-soft">
            Wood fire, a short menu, and tables that stay yours for the evening. Order for the room, the counter, or the walk home.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className={btn} to="/menu">See the menu</Link>
            <Link className={btnGhost} to="/register">Keep a guest profile</Link>
          </div>
        </div>
        <aside className="flex min-h-70 flex-col justify-between rounded-[1.6rem] bg-ink bg-[radial-gradient(circle_at_80%_10%,rgba(232,176,92,0.45),transparent_32%),linear-gradient(160deg,#2a211c,#1c1410_60%)] p-6 text-[#f7f1e8]">
          <p className={`${kicker} text-gold`}>Tonight</p>
          <strong className="font-serif text-3xl font-medium">First seating at five. Last plates at ten.</strong>
          <div className="grid gap-1 text-[0.95rem] opacity-85">
            <span>Dine-in · takeaway · delivery</span>
            <span>Kitchen closes when the fire does</span>
          </div>
        </aside>
      </section>

      {error && <p className={alert}>{error}</p>}

      <div className="mt-6 mb-4 flex items-end justify-between gap-4">
        <h2 className={title}>From the pass</h2>
        <Link to="/menu">Full menu</Link>
      </div>
      {status === 'loading' && menus.length === 0 ? (
        <PageSpinner label="Setting the table…" />
      ) : featured.length === 0 ? (
        <p className={empty}>The kitchen has not posted dishes yet. Add them from the staff floor.</p>
      ) : (
        <div className={grid}>
          {featured.map((item, index) => (
            <DishCard key={item._id} item={item} categoryName={names.get(categoryId(item.category))} index={index} />
          ))}
        </div>
      )}
    </div>
  )
}

function menuHref(category: string, query: string) {
  const params = new URLSearchParams()
  if (category !== 'all') params.set('category', category)
  if (query.trim()) params.set('q', query)
  const search = params.toString()
  return search ? `/menu?${search}` : '/menu'
}

export function MenuPage() {
  const dispatch = useAppDispatch()
  const { menus, categories, error, status } = useAppSelector((state) => state.catalog)
  const [params, setParams] = useSearchParams()
  const filter = params.get('category') ?? 'all'
  const query = params.get('q') ?? ''

  useEffect(() => {
    if (menus.length === 0) void dispatch(loadCatalog())
  }, [dispatch, menus.length])

  const names = new Map(categories.map((category) => [category._id, category.name]))
  const needle = query.trim().toLowerCase()
  const visible = menus.filter((item) => {
    const matchesCategory = filter === 'all' || categoryId(item.category) === filter
    const haystack = `${item.name} ${item.description ?? ''} ${names.get(categoryId(item.category)) ?? ''}`.toLowerCase()
    return matchesCategory && haystack.includes(needle)
  })

  function updateQuery(next: string) {
    const nextParams = new URLSearchParams(params)
    if (next) nextParams.set('q', next)
    else nextParams.delete('q')
    setParams(nextParams, { replace: true })
  }

  return (
    <div className={page}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Logo size="sm" className="mb-3" />
          <p className={kicker}>The card</p>
          <h2 className={title}>What the kitchen is cooking</h2>
        </div>
        <input
          className={`${control} max-w-60`}
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          placeholder="Search dishes"
          aria-label="Search dishes"
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className={chip(filter === 'all')} to={menuHref('all', query)}>All</Link>
        {categories.map((category) => (
          <Link
            key={category._id}
            className={chip(filter === category._id)}
            to={menuHref(category._id, query)}
          >
            {category.name}
          </Link>
        ))}
      </div>
      {error && <p className={alert}>{error}</p>}
      {status === 'loading' && menus.length === 0 ? (
        <PageSpinner label="Setting the table…" />
      ) : visible.length === 0 ? (
        <p className={empty}>Nothing matches that yet.</p>
      ) : (
        <div className={grid}>
          {visible.map((item, index) => (
            <DishCard key={item._id} item={item} categoryName={names.get(categoryId(item.category))} index={index} />
          ))}
        </div>
      )}
    </div>
  )
}

export { DishCard }
