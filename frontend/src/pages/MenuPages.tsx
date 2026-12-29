import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { PageSpinner } from '../components/Spinner'
import { MenuPrice } from '../components/MenuPrice'
import { mediaUrl, categoryId } from '../lib/format'
import { salePrice } from '../lib/menuPrice'
import { averageRating, dishReviews } from '../lib/reviews'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { addToCart } from '../store/slices/cartSlice'
import { loadCatalog } from '../store/slices/catalogSlice'
import type { MenuItem } from '../types'
import { alert, btn, btnGhost, chip, control, display, empty, grid, kicker, muted, page, title } from '../ui'
import { useI18n } from '../i18n/LanguageContext'

function DishCard({ item, categoryName, index = 0 }: { item: MenuItem; categoryName?: string; index?: number }) {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const photo = mediaUrl(item.images?.[0])
  const [failed, setFailed] = useState(false)
  const showPhoto = Boolean(photo) && !failed
  const reviews = dishReviews(item)
  const rating = averageRating(item)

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
          <span className="absolute top-3 start-3 rounded-full bg-ink/80 px-2.5 py-1 text-[0.7rem] font-medium tracking-wide text-cream backdrop-blur-sm">
            {t('featured')}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-3">
          <strong>{item.name}</strong>
          <MenuPrice item={item} className="font-serif text-xl" />
        </div>
        <p className={muted}>{categoryName || t('kitchen')}</p>
        {reviews.length > 0 && (
          <p className="text-sm text-ember-deep">
            {'★'.repeat(Math.round(rating))}
            <span className={`${muted} ms-2`}>{t('reviewCount', { count: reviews.length })}</span>
          </p>
        )}
        <p>{item.description || t('preparedToOrder')}</p>
        {reviews[0]?.review && <p className={`${muted} text-sm`}>{reviews[reviews.length - 1]?.review}</p>}
        <button
          className={`${btn} mt-auto transition duration-200 hover:bg-ember-deep`}
          disabled={item.isAvailable === false}
          onClick={() =>
            dispatch(
              addToCart({
                menuItem: item._id,
                name: item.name,
                unitPrice: salePrice(item),
                image: item.images?.[0],
              }),
            )
          }
        >
          {item.isAvailable === false ? t('soldOut') : t('addToCart')}
        </button>
      </div>
    </article>
  )
}

export function HomePage() {
  const { t } = useI18n()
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
          <p className={kicker}>{t('diningRoomOpen')}</p>
          <h1 className={display}>{t('homeHeadline')}</h1>
          <p className="max-w-xl text-lg text-ink-soft">
            {t('homeLead')}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className={btn} to="/menu">{t('seeTheMenu')}</Link>
            <Link className={btnGhost} to="/register">{t('keepGuestProfile')}</Link>
          </div>
        </div>
        <aside className="flex min-h-70 flex-col justify-between rounded-[1.6rem] bg-ink bg-[radial-gradient(circle_at_80%_10%,rgba(232,176,92,0.45),transparent_32%),linear-gradient(160deg,#2a211c,#1c1410_60%)] p-6 text-[#f7f1e8]">
          <p className={`${kicker} text-gold`}>{t('tonight')}</p>
          <strong className="font-serif text-3xl font-medium">{t('seatingHours')}</strong>
          <div className="grid gap-1 text-[0.95rem] opacity-85">
            <span>{t('serviceModes')}</span>
            <span>{t('kitchenCloses')}</span>
          </div>
        </aside>
      </section>

      {error && <p className={alert}>{error}</p>}

      <div className="mt-6 mb-4 flex items-end justify-between gap-4">
        <h2 className={title}>{t('fromThePass')}</h2>
        <Link to="/menu">{t('fullMenu')}</Link>
      </div>
      {status === 'loading' && menus.length === 0 ? (
        <PageSpinner label={t('settingTheTable')} />
      ) : featured.length === 0 ? (
        <p className={empty}>{t('noDishesYet')}</p>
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
  const { t } = useI18n()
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
          <p className={kicker}>{t('theCard')}</p>
          <h2 className={title}>{t('kitchenCooking')}</h2>
        </div>
        <input
          className={`${control} max-w-60`}
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          placeholder={t('searchDishes')}
          aria-label={t('searchDishes')}
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className={chip(filter === 'all')} to={menuHref('all', query)}>{t('all')}</Link>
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
        <PageSpinner label={t('settingTheTable')} />
      ) : visible.length === 0 ? (
        <p className={empty}>{t('nothingMatches')}</p>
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
