import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Canvas, Circle, Ellipse, FabricImage, FabricObject, IText, Line, Polygon, Rect, Textbox, Triangle } from 'fabric'
import { fetchDesign, saveDesign, updateMenu } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageSpinner } from '../components/Spinner'
import {
  applyBlankCanvas,
  applyMenuTemplate,
  applyOfferTemplate,
  blankBackground,
  brandColors,
  designFonts,
  designSizes,
  exportCanvasPng,
  fitCanvas,
  pinTopLeft,
  sizeForKind,
  type DesignKind,
} from '../lib/designCanvas'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { staffCan } from '../lib/privileges'
import { useI18n } from '../i18n/LanguageContext'
import type { MessageKey } from '../i18n/messages'
import { alert, btn, btnGhost, btnSmall, control, kicker, muted } from '../ui'

type ShapeKind = 'rect' | 'rounded' | 'circle' | 'ellipse' | 'triangle' | 'line' | 'diamond'

type SelectedState = {
  type: string
  text: string
  fill: string
  stroke: string
  strokeWidth: number
  fontFamily: string
  fontSize: number
  opacity: number
}

const shapeTypes = new Set(['rect', 'circle', 'ellipse', 'triangle', 'polygon', 'polyline', 'line'])

const emojis = ['🍽️', '🔥', '🍷', '🥩', '🥗', '🍰', '☕', '🍋', '🌶️', '⭐', '🎉', '❤️', '👑', '🕯️', '🍞', '🐟', '🧀', '🍇']

const toolBtn =
  'inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-line bg-paper px-3 text-sm text-ink hover:border-ink disabled:cursor-wait disabled:opacity-60'

function readSelected(object: FabricObject | undefined): SelectedState | null {
  if (!object) return null
  const textObject = object as FabricObject & { text?: string; fontFamily?: string; fontSize?: number }
  return {
    type: object.type ?? 'object',
    text: textObject.text ?? '',
    fill: typeof object.fill === 'string' ? object.fill : '#1c1410',
    stroke: typeof object.stroke === 'string' && object.stroke.startsWith('#') ? object.stroke : '#1c1410',
    strokeWidth: object.stroke && object.stroke !== 'transparent' ? object.strokeWidth ?? 0 : 0,
    fontFamily: textObject.fontFamily ?? 'Outfit',
    fontSize: textObject.fontSize ?? 32,
    opacity: object.opacity ?? 1,
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 border-b border-line pb-3 last:border-0 last:pb-0">
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ember-deep">{title}</h3>
      {children}
    </section>
  )
}

function ShapeMark({ kind }: { kind: ShapeKind }) {
  const common = 'fill-none stroke-current stroke-[1.8]'
  if (kind === 'rect') return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><rect className={common} x="8" y="12" width="32" height="24" rx="2" /></svg>
  if (kind === 'rounded') return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><rect className={common} x="8" y="12" width="32" height="24" rx="10" /></svg>
  if (kind === 'circle') return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><circle className={common} cx="24" cy="24" r="12" /></svg>
  if (kind === 'ellipse') return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><ellipse className={common} cx="24" cy="24" rx="16" ry="10" /></svg>
  if (kind === 'triangle') return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><path className={common} d="M24 10 40 36H8Z" /></svg>
  if (kind === 'line') return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><path className={common} d="M8 34 40 14" /></svg>
  return <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true"><path className={common} d="M24 8 40 24 24 40 8 24Z" /></svg>
}

export function DesignEditorPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const menus = useAppSelector((state) => state.catalog.menus)
  const staff = useAppSelector((state) => state.auth.staff)
  const canvasEl = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLElement>(null)
  const fabricRef = useRef<Canvas | null>(null)
  const sizeRef = useRef({
    width: sizeForKind(params.get('kind') === 'offer' ? 'offer' : 'menu').width,
    height: sizeForKind(params.get('kind') === 'offer' ? 'offer' : 'menu').height,
  })
  const historyRef = useRef<string[]>([])
  const historyIndex = useRef(-1)
  const locking = useRef(false)
  const [kind, setKind] = useState<DesignKind>(params.get('kind') === 'offer' ? 'offer' : 'menu')
  const [name, setName] = useState(params.get('kind') === 'offer' ? t('untitledOffer') : t('untitledMenu'))
  const [width, setWidth] = useState(sizeForKind(params.get('kind') === 'offer' ? 'offer' : 'menu').width)
  const [height, setHeight] = useState(sizeForKind(params.get('kind') === 'offer' ? 'offer' : 'menu').height)
  const [designId, setDesignId] = useState(id && id !== 'new' ? id : '')
  const canSave = staffCan(staff, 'designs', designId ? 'edit' : 'create')
  const [selected, setSelected] = useState<SelectedState | null>(null)
  const [background, setBackground] = useState(blankBackground(params.get('kind') === 'offer' ? 'offer' : 'menu'))
  const [menuId, setMenuId] = useState('')
  const [loading, setLoading] = useState(Boolean(id && id !== 'new'))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<'object' | 'canvas' | null>(null)
  sizeRef.current = { width, height }

  const shapes: { kind: ShapeKind; label: MessageKey }[] = [
    { kind: 'rect', label: 'shapeRectangle' },
    { kind: 'rounded', label: 'addRounded' },
    { kind: 'circle', label: 'shapeCircle' },
    { kind: 'ellipse', label: 'addEllipse' },
    { kind: 'triangle', label: 'addTriangle' },
    { kind: 'line', label: 'addLine' },
    { kind: 'diamond', label: 'addDiamond' },
  ]

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  useEffect(() => {
    const canvasNode = canvasEl.current
    if (!canvasNode) return
    const canvas = new Canvas(canvasNode, {
      width,
      height,
      backgroundColor: background,
      preserveObjectStacking: true,
    })
    fabricRef.current = canvas

    const syncSelection = () => setSelected(readSelected(canvas.getActiveObject() ?? undefined))
    const pushHistory = () => {
      if (locking.current) return
      const json = JSON.stringify(canvas.toJSON())
      historyRef.current = historyRef.current.slice(0, historyIndex.current + 1)
      historyRef.current.push(json)
      historyIndex.current = historyRef.current.length - 1
    }

    canvas.on('selection:created', syncSelection)
    canvas.on('selection:updated', syncSelection)
    canvas.on('selection:cleared', () => setSelected(null))
    canvas.on('object:modified', () => {
      syncSelection()
      pushHistory()
    })
    canvas.on('object:added', pushHistory)
    canvas.on('object:removed', pushHistory)
    canvas.on('text:editing:exited', pushHistory)

    const fit = () => refit(canvas)
    void document.fonts.ready.then(() => {
      fit()
      setReady(true)
    })
    window.addEventListener('resize', fit)
    const observer = stageRef.current ? new ResizeObserver(fit) : null
    if (stageRef.current && observer) observer.observe(stageRef.current)

    return () => {
      window.removeEventListener('resize', fit)
      observer?.disconnect()
      void canvas.dispose()
      fabricRef.current = null
    }
    // Canvas is created once; size changes are applied through helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!ready || !id || id === 'new') {
      if (ready && (!id || id === 'new')) startBlank(kind, width, height)
      return
    }
    let cancelled = false
    setLoading(true)
    void fetchDesign(id)
      .then(async (design) => {
        if (cancelled) return
        const canvas = fabricRef.current
        if (!canvas) return
        locking.current = true
        setDesignId(design._id)
        setName(design.name)
        setKind(design.kind)
        setWidth(design.width)
        setHeight(design.height)
        await canvas.loadFromJSON(design.canvasJson)
        pinTopLeft(canvas)
        setBackground(typeof canvas.backgroundColor === 'string' ? canvas.backgroundColor : '#f4efe6')
        refit(canvas, design.width, design.height)
        canvas.requestRenderAll()
        historyRef.current = [JSON.stringify(canvas.toJSON())]
        historyIndex.current = 0
        locking.current = false
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, ready])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const canvas = fabricRef.current
      if (!canvas) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      const active = canvas.getActiveObject() as (FabricObject & { isEditing?: boolean }) | undefined
      if (active?.isEditing) return
      if ((event.key === 'Delete' || event.key === 'Backspace') && active) {
        event.preventDefault()
        setPendingDelete('object')
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        void undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function refit(canvas: Canvas, designWidth = sizeRef.current.width, designHeight = sizeRef.current.height) {
    const stage = stageRef.current
    if (!stage) return
    fitCanvas(
      canvas,
      designWidth,
      designHeight,
      Math.max(180, stage.clientWidth - 48),
      Math.max(180, stage.clientHeight - 48),
    )
  }

  function startBlank(nextKind: DesignKind, nextWidth: number, nextHeight: number) {
    const canvas = fabricRef.current
    if (!canvas) return
    locking.current = true
    setKind(nextKind)
    setWidth(nextWidth)
    setHeight(nextHeight)
    applyBlankCanvas(canvas, nextKind)
    setBackground(blankBackground(nextKind))
    refit(canvas, nextWidth, nextHeight)
    historyRef.current = [JSON.stringify(canvas.toJSON())]
    historyIndex.current = 0
    locking.current = false
    setLoading(false)
    setSelected(null)
  }

  async function startTemplate(nextKind: DesignKind, nextWidth: number, nextHeight: number) {
    const canvas = fabricRef.current
    if (!canvas) return
    locking.current = true
    setKind(nextKind)
    setWidth(nextWidth)
    setHeight(nextHeight)
    if (nextKind === 'offer') await applyOfferTemplate(canvas, nextWidth, nextHeight)
    else await applyMenuTemplate(canvas, nextWidth, nextHeight)
    setBackground(typeof canvas.backgroundColor === 'string' ? canvas.backgroundColor : '#f4efe6')
    refit(canvas, nextWidth, nextHeight)
    historyRef.current = [JSON.stringify(canvas.toJSON())]
    historyIndex.current = 0
    locking.current = false
    setLoading(false)
    setSelected(null)
  }

  function clearCanvas() {
    const canvas = fabricRef.current
    if (!canvas) return
    locking.current = true
    canvas.discardActiveObject()
    canvas.remove(...canvas.getObjects())
    canvas.backgroundColor = background
    canvas.requestRenderAll()
    locking.current = false
    historyRef.current = historyRef.current.slice(0, historyIndex.current + 1)
    historyRef.current.push(JSON.stringify(canvas.toJSON()))
    historyIndex.current = historyRef.current.length - 1
    setSelected(null)
  }

  function deleteSelectedObject() {
    const canvas = fabricRef.current
    const object = canvas?.getActiveObject()
    if (!canvas || !object) return
    canvas.remove(object)
    canvas.discardActiveObject()
    canvas.requestRenderAll()
    setSelected(null)
  }

  async function restoreHistory(index: number) {
    const canvas = fabricRef.current
    const json = historyRef.current[index]
    if (!canvas || !json) return
    locking.current = true
    await canvas.loadFromJSON(json)
    pinTopLeft(canvas)
    refit(canvas)
    canvas.requestRenderAll()
    historyIndex.current = index
    locking.current = false
    setSelected(readSelected(canvas.getActiveObject() ?? undefined))
    setBackground(typeof canvas.backgroundColor === 'string' ? canvas.backgroundColor : background)
  }

  async function undo() {
    if (historyIndex.current <= 0) return
    await restoreHistory(historyIndex.current - 1)
  }

  async function redo() {
    if (historyIndex.current >= historyRef.current.length - 1) return
    await restoreHistory(historyIndex.current + 1)
  }

  function place(object: FabricObject) {
    const canvas = fabricRef.current
    if (!canvas) return
    canvas.add(object)
    canvas.setActiveObject(object)
    canvas.requestRenderAll()
  }

  function addText(heading: boolean) {
    place(
      new Textbox(heading ? t('designHeading') : t('designBody'), {
        left: 80,
        top: 80,
        width: Math.min(640, width - 160),
        fontFamily: heading ? 'Fraunces' : 'Outfit',
        fontSize: heading ? 64 : 32,
        fill: kind === 'offer' ? '#f4efe6' : '#1c1410',
      }),
    )
  }

  function addEmoji(emoji: string) {
    place(
      new Textbox(emoji, {
        left: 120,
        top: 120,
        width: 140,
        fontSize: 72,
        textAlign: 'center',
      }),
    )
  }

  function addShape(shape: ShapeKind) {
    const fill = kind === 'offer' ? '#e7c27a' : '#c4512c'
    if (shape === 'circle') return place(new Circle({ left: 120, top: 120, radius: 70, fill }))
    if (shape === 'ellipse') return place(new Ellipse({ left: 120, top: 140, rx: 110, ry: 64, fill }))
    if (shape === 'triangle') return place(new Triangle({ left: 140, top: 120, width: 160, height: 140, fill }))
    if (shape === 'line') return place(new Line([0, 0, 220, 0], { left: 120, top: 180, stroke: fill, strokeWidth: 8 }))
    if (shape === 'diamond') {
      return place(
        new Polygon(
          [
            { x: 80, y: 0 },
            { x: 160, y: 80 },
            { x: 80, y: 160 },
            { x: 0, y: 80 },
          ],
          { left: 140, top: 120, fill },
        ),
      )
    }
    place(
      new Rect({
        left: 120,
        top: 120,
        width: 220,
        height: 140,
        rx: shape === 'rounded' ? 28 : 0,
        ry: shape === 'rounded' ? 28 : 0,
        fill,
      }),
    )
  }

  async function addImageFile(file: File) {
    const canvas = fabricRef.current
    if (!canvas) return
    const url = URL.createObjectURL(file)
    try {
      const image = await FabricImage.fromURL(url)
      image.scaleToWidth(Math.min(480, width * 0.5))
      image.set({ left: 100, top: 100 })
      place(image)
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  async function addLogo() {
    const image = await FabricImage.fromURL('/logo-mark.png')
    image.scaleToWidth(140)
    image.set({ left: 80, top: 80 })
    place(image)
  }

  function updateSelected(patch: Partial<SelectedState>) {
    const canvas = fabricRef.current
    const object = canvas?.getActiveObject()
    if (!canvas || !object) return
    if (patch.fill) object.set('fill', patch.fill)
    if (patch.stroke) {
      object.set('stroke', patch.stroke)
      if ((object.strokeWidth ?? 0) === 0) object.set('strokeWidth', 4)
    }
    if (patch.strokeWidth !== undefined) {
      object.set('strokeWidth', patch.strokeWidth)
      if (patch.strokeWidth > 0 && (!object.stroke || object.stroke === 'transparent')) {
        object.set('stroke', selected?.stroke ?? '#1c1410')
      }
      if (patch.strokeWidth === 0 && object.type !== 'line') object.set('stroke', null)
    }
    if (patch.stroke || patch.strokeWidth !== undefined) object.setCoords()
    if (patch.opacity !== undefined) object.set('opacity', patch.opacity)
    if (patch.text !== undefined || patch.fontFamily || patch.fontSize) {
      const textObject = object as IText
      if (patch.text !== undefined) textObject.set('text', patch.text)
      if (patch.fontFamily) textObject.set('fontFamily', patch.fontFamily)
      if (patch.fontSize) textObject.set('fontSize', patch.fontSize)
    }
    canvas.requestRenderAll()
    setSelected(readSelected(object))
  }

  function changeBackground(color: string) {
    const canvas = fabricRef.current
    if (!canvas) return
    canvas.backgroundColor = color
    canvas.requestRenderAll()
    setBackground(color)
  }

  function layer(action: 'front' | 'back' | 'duplicate' | 'delete') {
    const canvas = fabricRef.current
    const object = canvas?.getActiveObject()
    if (!canvas || !object) return
    if (action === 'front') canvas.bringObjectToFront(object)
    if (action === 'back') canvas.sendObjectToBack(object)
    if (action === 'delete') {
      setPendingDelete('object')
      return
    }
    if (action === 'duplicate') {
      void object.clone().then((clone: FabricObject) => {
        clone.set({ left: (object.left ?? 0) + 24, top: (object.top ?? 0) + 24 })
        canvas.add(clone)
        canvas.setActiveObject(clone)
        canvas.requestRenderAll()
      })
    }
    canvas.requestRenderAll()
  }

  async function persist() {
    const canvas = fabricRef.current
    if (!canvas) return null
    setSaving(true)
    setError(null)
    try {
      const preview = await exportCanvasPng(canvas, width, height)
      const saved = await saveDesign({
        id: designId || undefined,
        name: name.trim() || (kind === 'offer' ? t('untitledOffer') : t('untitledMenu')),
        kind,
        width,
        height,
        canvasJson: JSON.stringify(canvas.toJSON()),
        preview,
      })
      setDesignId(saved._id)
      if (!id || id === 'new') navigate(`/staff/designs/${saved._id}`, { replace: true })
      return saved
    } catch (reason) {
      setError(errorMessage(reason))
      return null
    } finally {
      setSaving(false)
    }
  }

  async function download() {
    const canvas = fabricRef.current
    if (!canvas) return
    const blob = await exportCanvasPng(canvas, width, height)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${name.trim() || 'design'}.png`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function applyToMenu() {
    const canvas = fabricRef.current
    if (!canvas || !menuId) return
    setSaving(true)
    setError(null)
    try {
      const blob = await exportCanvasPng(canvas, width, height)
      const file = new File([blob], `${name.trim() || 'menu-design'}.png`, { type: 'image/png' })
      await updateMenu(menuId, {}, [file])
      await persist()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  const sizes = designSizes.filter((size) => size.kind === kind)
  const textSelected = selected?.type === 'textbox' || selected?.type === 'i-text' || selected?.type === 'text'
  const shapeSelected = Boolean(selected && shapeTypes.has(selected.type))

  return (
    <div className="grid min-h-[34rem] w-full min-w-0 gap-3 max-lg:overflow-visible lg:h-[calc(100dvh-10.5rem)] lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden" dir="ltr">
      <header className="relative z-20 flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className={kicker}>{t('designs')}</p>
          <h2 className="font-serif text-2xl font-medium tracking-tight">{t('designStudio')}</h2>
        </div>
        <div className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto lg:w-auto">
          <button className={toolBtn} type="button" onClick={() => void undo()}>{t('undo')}</button>
          <button className={toolBtn} type="button" onClick={() => void redo()}>{t('redo')}</button>
          <button className={toolBtn} type="button" onClick={() => setPendingDelete('canvas')}>{t('clearCanvas')}</button>
          <button className={toolBtn} type="button" onClick={() => void download()}>{t('downloadPng')}</button>
          {canSave && (
          <button className={`${btn} shrink-0 whitespace-nowrap`} type="button" disabled={saving} onClick={() => void persist()}>
            {saving ? t('saving') : t('saveDesign')}
          </button>
          )}
          <Link className={`${btnGhost} ${btnSmall} shrink-0 whitespace-nowrap`} to="/staff/designs">
            {t('backToDesigns')}
          </Link>
        </div>
      </header>
      <div className="grid min-h-0 min-w-0 gap-3 lg:grid-cols-[17rem_minmax(0,1fr)_17rem]">
        <aside className="min-h-0 min-w-0 overflow-y-auto rounded-2xl border border-line bg-paper p-3 shadow-[0_18px_50px_rgba(28,20,16,0.06)] max-lg:max-h-[28rem]">
          <div className="grid gap-3">
            <Section title={t('sectionDocument')}>
              <label className="grid gap-1 text-sm">
                <span className={muted}>{t('designName')}</span>
                <input className={control} value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <label className="grid gap-1 text-sm">
                <span className={muted}>{t('designKind')}</span>
                <select
                  className={control}
                  value={kind}
                  onChange={(event) => {
                    const next = event.target.value as DesignKind
                    const size = sizeForKind(next)
                    startBlank(next, size.width, size.height)
                  }}
                >
                  <option value="menu">{t('menuDesign')}</option>
                  <option value="offer">{t('offerDesign')}</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className={muted}>{t('designSize')}</span>
                <select
                  className={control}
                  value={`${width}x${height}`}
                  onChange={(event) => {
                    const size = sizes.find((item) => `${item.width}x${item.height}` === event.target.value)
                    if (size) startBlank(kind, size.width, size.height)
                  }}
                >
                  {sizes.map((size) => (
                    <option key={size.id} value={`${size.width}x${size.height}`}>
                      {t(size.labelKey)}
                    </option>
                  ))}
                </select>
              </label>
            </Section>
            <Section title={t('sectionText')}>
              <div className="grid grid-cols-2 gap-2">
                <button className={toolBtn} type="button" onClick={() => addText(true)}>{t('designHeading')}</button>
                <button className={toolBtn} type="button" onClick={() => addText(false)}>{t('designText')}</button>
              </div>
            </Section>
            <Section title={t('sectionShapes')}>
              <div className="grid grid-cols-3 gap-2">
                {shapes.map((shape) => (
                  <button
                    key={shape.kind}
                    type="button"
                    className="grid h-20 place-items-center gap-1 rounded-2xl border border-line bg-cream text-xs text-ink hover:border-ink"
                    onClick={() => addShape(shape.kind)}
                  >
                    <ShapeMark kind={shape.kind} />
                    <span>{t(shape.label)}</span>
                  </button>
                ))}
              </div>
            </Section>
            <Section title={t('sectionImages')}>
              <div className="grid grid-cols-2 gap-2">
                <button className={toolBtn} type="button" onClick={() => void addLogo()}>{t('addLogo')}</button>
                <label className={`${toolBtn} cursor-pointer`}>
                  {t('uploadImage')}
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void addImageFile(file)
                      event.target.value = ''
                    }}
                  />
                </label>
              </div>
            </Section>
            <Section title={t('sectionEmojis')}>
              <div className="grid grid-cols-6 gap-1">
                {emojis.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="grid size-10 place-items-center rounded-xl border border-line bg-cream text-xl hover:border-ink"
                    aria-label={emoji}
                    onClick={() => addEmoji(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </Section>
            <Section title={t('sectionCanvas')}>
              <div className="grid grid-cols-2 gap-2">
                <button className={toolBtn} type="button" onClick={() => setPendingDelete('canvas')}>{t('clearCanvas')}</button>
                <button className={toolBtn} type="button" onClick={() => void startTemplate(kind, width, height)}>{t('resetTemplate')}</button>
              </div>
            </Section>
          </div>
        </aside>
        <section ref={stageRef} className="design-stage relative grid min-h-[22rem] min-w-0 place-items-center overflow-hidden rounded-2xl border border-line p-4 lg:min-h-0 lg:p-6">
          {error && <p className={`${alert} absolute inset-x-4 top-4 z-10`}>{error}</p>}
          {loading && (
            <div className="absolute inset-0 z-10 grid place-items-center bg-[#d9c4a8]/80">
              <PageSpinner label={t('loadingDesign')} />
            </div>
          )}
          <canvas ref={canvasEl} />
        </section>
        <aside className="min-h-0 min-w-0 overflow-y-auto rounded-2xl border border-line bg-paper p-3 shadow-[0_18px_50px_rgba(28,20,16,0.06)] max-lg:max-h-[28rem]">
          <div className="grid gap-3">
            <Section title={t('sectionColors')}>
              <label className="grid gap-1 text-sm">
                <span className={muted}>{t('background')}</span>
                <input className="h-10 w-full" type="color" value={background} onChange={(event) => changeBackground(event.target.value)} />
              </label>
              <div className="flex flex-wrap gap-2">
                {brandColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={color}
                    className="size-8 shrink-0 rounded-full border border-line"
                    style={{ background: color }}
                    onClick={() => {
                      if (!selected) return changeBackground(color)
                      if (selected.type === 'line') return updateSelected({ stroke: color })
                      updateSelected({ fill: color })
                    }}
                  />
                ))}
              </div>
            </Section>
            <Section title={t('designProperties')}>
              {selected ? (
                <div className="grid gap-2">
                  {textSelected && (
                    <>
                      <label className="grid gap-1 text-sm">
                        <span className={muted}>{t('designText')}</span>
                        <textarea className={control} rows={3} value={selected.text} onChange={(event) => updateSelected({ text: event.target.value })} />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className={muted}>{t('font')}</span>
                        <select className={control} value={selected.fontFamily} onChange={(event) => updateSelected({ fontFamily: event.target.value })}>
                          {designFonts.map((font) => (
                            <option key={font.id} value={font.id}>{font.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className={muted}>{t('fontSize')}</span>
                        <input className={control} type="number" min={12} max={180} value={selected.fontSize} onChange={(event) => updateSelected({ fontSize: Number(event.target.value) })} />
                      </label>
                    </>
                  )}
                  {selected.type !== 'line' && (
                    <label className="grid gap-1 text-sm">
                      <span className={muted}>{t('fillColor')}</span>
                      <input className="h-10 w-full" type="color" value={selected.fill.startsWith('#') ? selected.fill : '#1c1410'} onChange={(event) => updateSelected({ fill: event.target.value })} />
                    </label>
                  )}
                  {shapeSelected && (
                    <>
                      <label className="grid gap-1 text-sm">
                        <span className={muted}>{t('strokeColor')}</span>
                        <input className="h-10 w-full" type="color" value={selected.stroke} onChange={(event) => updateSelected({ stroke: event.target.value })} />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className={muted}>{t('strokeWidth')}</span>
                        <input
                          className={control}
                          type="number"
                          min={0}
                          max={40}
                          value={selected.strokeWidth}
                          onChange={(event) => updateSelected({ strokeWidth: Math.max(0, Number(event.target.value) || 0) })}
                        />
                      </label>
                    </>
                  )}
                  <label className="grid gap-1 text-sm">
                    <span className={muted}>{t('opacity')}</span>
                    <input className="w-full" type="range" min={0.1} max={1} step={0.05} value={selected.opacity} onChange={(event) => updateSelected({ opacity: Number(event.target.value) })} />
                  </label>
                </div>
              ) : (
                <p className={`${muted} text-sm`}>{t('selectObjectHint')}</p>
              )}
            </Section>
            <Section title={t('sectionArrange')}>
              <div className="grid grid-cols-2 gap-2">
                <button className={`${toolBtn} h-auto min-h-10 px-2 text-xs`} type="button" disabled={!selected} onClick={() => layer('front')}>{t('bringForward')}</button>
                <button className={`${toolBtn} h-auto min-h-10 px-2 text-xs`} type="button" disabled={!selected} onClick={() => layer('back')}>{t('sendBack')}</button>
                <button className={`${toolBtn} h-auto min-h-10 px-2 text-xs`} type="button" disabled={!selected} onClick={() => layer('duplicate')}>{t('duplicate')}</button>
                <button className={`${toolBtn} h-auto min-h-10 px-2 text-xs`} type="button" disabled={!selected} onClick={() => layer('delete')}>{t('delete')}</button>
              </div>
            </Section>
            {kind === 'menu' && (
              <Section title={t('menu')}>
                <label className="grid gap-1 text-sm">
                  <span className={muted}>{t('applyToDish')}</span>
                  <select className={control} value={menuId} onChange={(event) => setMenuId(event.target.value)}>
                    <option value="">{t('chooseDish')}</option>
                    {menus.map((item) => (
                      <option key={item._id} value={item._id}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <button className={toolBtn} type="button" disabled={!menuId || saving} onClick={() => void applyToMenu()}>
                  {t('useOnMenu')}
                </button>
              </Section>
            )}
          </div>
        </aside>
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        title={t('confirmDelete')}
        message={pendingDelete === 'canvas' ? t('confirmClearCanvas') : t('confirmDeleteObject')}
        confirmLabel={pendingDelete === 'canvas' ? t('clearCanvas') : t('delete')}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete === 'canvas') clearCanvas()
          if (pendingDelete === 'object') deleteSelectedObject()
          setPendingDelete(null)
        }}
      />
    </div>
  )
}
