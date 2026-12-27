import { Canvas, Circle, FabricImage, FabricObject, Line, Rect, Textbox } from 'fabric'

FabricObject.ownDefaults.originX = 'left'
FabricObject.ownDefaults.originY = 'top'

export type DesignKind = 'menu' | 'offer'

export type DesignSize = {
  id: string
  kind: DesignKind
  width: number
  height: number
  labelKey: 'sizeMenuSquare' | 'sizeMenuWide' | 'sizeOfferPoster' | 'sizeOfferStory'
}

export const designSizes: DesignSize[] = [
  { id: 'menu-square', kind: 'menu', width: 1080, height: 1080, labelKey: 'sizeMenuSquare' },
  { id: 'menu-wide', kind: 'menu', width: 1200, height: 800, labelKey: 'sizeMenuWide' },
  { id: 'offer-poster', kind: 'offer', width: 1080, height: 1350, labelKey: 'sizeOfferPoster' },
  { id: 'offer-story', kind: 'offer', width: 1080, height: 1920, labelKey: 'sizeOfferStory' },
]

export const brandColors = ['#1c1410', '#f4efe6', '#fffaf4', '#c4512c', '#e7c27a', '#6d5e52', '#3e5344', '#ffffff']

export const designFonts = [
  { id: 'Fraunces', label: 'Fraunces' },
  { id: 'Outfit', label: 'Outfit' },
  { id: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic' },
  { id: 'Noto Nastaliq Urdu', label: 'Noto Nastaliq Urdu' },
]

export function pinTopLeft(canvas: Canvas) {
  canvas.getObjects().forEach((object) => {
    if (object.originX === 'left' && object.originY === 'top') return
    // Saved studio files stored the intended top-left point while Fabric 7 treated it as the center.
    object.set({ originX: 'left', originY: 'top' })
    object.setCoords()
  })
}

export function sizeForKind(kind: DesignKind) {
  return designSizes.find((size) => size.kind === kind) ?? designSizes[0]
}

export function blankBackground(kind: DesignKind) {
  return kind === 'offer' ? '#1c1410' : '#f4efe6'
}

export function applyBlankCanvas(canvas: Canvas, kind: DesignKind) {
  canvas.clear()
  canvas.backgroundColor = blankBackground(kind)
  canvas.requestRenderAll()
}

export function fitCanvas(canvas: Canvas, width: number, height: number, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / width, maxHeight / height, 1)
  canvas.setDimensions({ width: width * scale, height: height * scale })
  canvas.setZoom(scale)
  canvas.requestRenderAll()
  return scale
}

export async function exportCanvasPng(canvas: Canvas, width: number, height: number) {
  const zoom = canvas.getZoom()
  canvas.setZoom(1)
  canvas.setDimensions({ width, height })
  canvas.discardActiveObject()
  canvas.requestRenderAll()
  const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 1 })
  canvas.setZoom(zoom)
  canvas.setDimensions({ width: width * zoom, height: height * zoom })
  canvas.requestRenderAll()
  const response = await fetch(dataUrl)
  return response.blob()
}

async function addLogo(canvas: Canvas, left: number, top: number, size: number) {
  try {
    const image = await FabricImage.fromURL('/logo-mark.png', { crossOrigin: 'anonymous' })
    image.scaleToWidth(size)
    image.set({ left, top })
    canvas.add(image)
  } catch {
    // Logo is optional if the asset fails to load.
  }
}

export async function applyMenuTemplate(canvas: Canvas, width: number, height: number) {
  canvas.clear()
  canvas.backgroundColor = '#f4efe6'
  canvas.add(
    new Rect({
      left: 48,
      top: 48,
      width: width - 96,
      height: height - 96,
      fill: 'transparent',
      stroke: '#e7c27a',
      strokeWidth: 4,
      selectable: true,
    }),
  )
  await addLogo(canvas, 80, 80, 120)
  canvas.add(
    new Textbox('Rue & Ember', {
      left: 220,
      top: 108,
      width: width - 300,
      fontFamily: 'Fraunces',
      fontSize: 42,
      fill: '#1c1410',
    }),
  )
  canvas.add(
    new Textbox('Tonight on the card', {
      left: 80,
      top: height * 0.42,
      width: width - 160,
      fontFamily: 'Outfit',
      fontSize: 28,
      fill: '#c4512c',
    }),
  )
  canvas.add(
    new Textbox('Charred lamb', {
      left: 80,
      top: height * 0.5,
      width: width - 160,
      fontFamily: 'Fraunces',
      fontSize: Math.round(width * 0.08),
      fill: '#1c1410',
    }),
  )
  canvas.add(
    new Textbox('Rosemary, smoked salt, and a quiet red sauce.', {
      left: 80,
      top: height * 0.64,
      width: width - 160,
      fontFamily: 'Outfit',
      fontSize: 28,
      fill: '#6d5e52',
    }),
  )
  canvas.add(
    new Textbox('$28', {
      left: 80,
      top: height - 180,
      width: 240,
      fontFamily: 'Fraunces',
      fontSize: 56,
      fill: '#9a3b1c',
    }),
  )
  canvas.requestRenderAll()
}

export async function applyOfferTemplate(canvas: Canvas, width: number, height: number) {
  canvas.clear()
  canvas.backgroundColor = '#1c1410'
  canvas.add(
    new Rect({
      left: 0,
      top: 0,
      width,
      height: 18,
      fill: '#c4512c',
    }),
  )
  await addLogo(canvas, width / 2 - 70, 70, 140)
  canvas.add(
    new Textbox('HOUSE OFFER', {
      left: 80,
      top: height * 0.28,
      width: width - 160,
      fontFamily: 'Outfit',
      fontSize: 28,
      fill: '#e7c27a',
      textAlign: 'center',
    }),
  )
  canvas.add(
    new Textbox('Two plates,\none fire.', {
      left: 80,
      top: height * 0.36,
      width: width - 160,
      fontFamily: 'Fraunces',
      fontSize: Math.round(width * 0.09),
      fill: '#f4efe6',
      textAlign: 'center',
    }),
  )
  canvas.add(
    new Circle({
      left: width / 2 - 110,
      top: height * 0.62,
      radius: 110,
      fill: '#c4512c',
    }),
  )
  canvas.add(
    new Textbox('20%\nOFF', {
      left: width / 2 - 90,
      top: height * 0.62 + 48,
      width: 180,
      fontFamily: 'Fraunces',
      fontSize: 48,
      fill: '#fffaf4',
      textAlign: 'center',
    }),
  )
  canvas.add(
    new Line([80, height - 120, width - 80, height - 120], {
      stroke: '#e7c27a',
      strokeWidth: 2,
    }),
  )
  canvas.add(
    new Textbox('Tonight only · 12 Lantern Street', {
      left: 80,
      top: height - 96,
      width: width - 160,
      fontFamily: 'Outfit',
      fontSize: 24,
      fill: '#e7c27a',
      textAlign: 'center',
    }),
  )
  canvas.requestRenderAll()
}
