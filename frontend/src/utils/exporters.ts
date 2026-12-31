import type Konva from 'konva'
import { writePsd } from 'ag-psd'
import type { StudioLayer, StudioTemplate } from '../types/editor'

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportStageImage(stage: Konva.Stage | null, format: 'png' | 'jpeg', width: number, height: number) {
  if (!stage) return
  const scaleX = stage.scaleX() || 1
  const pixelRatio = Math.max(1, width / (stage.width() / scaleX) / scaleX)
  const dataUrl = stage.toDataURL({
    mimeType: format === 'png' ? 'image/png' : 'image/jpeg',
    quality: 0.94,
    pixelRatio,
  })
  fetch(dataUrl)
    .then((r) => r.blob())
    .then((blob) => downloadBlob(blob, `post-template-${width}x${height}.${format === 'png' ? 'png' : 'jpg'}`))
}

export function exportTemplateJsonFile(tpl: StudioTemplate) {
  const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' })
  const safeName = tpl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'template'
  downloadBlob(blob, `${safeName}.template.json`)
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export async function exportLayeredPsd(
  width: number,
  height: number,
  backgroundColor: string,
  cleanBgBase64: string | null,
  layers: StudioLayer[]
) {
  const children: any[] = []

  // Background layer
  const bgCanvas = document.createElement('canvas')
  bgCanvas.width = width
  bgCanvas.height = height
  const bgCtx = bgCanvas.getContext('2d')!
  bgCtx.fillStyle = backgroundColor || '#ffffff'
  bgCtx.fillRect(0, 0, width, height)
  if (cleanBgBase64) {
    try {
      const bgImg = await loadImg(cleanBgBase64)
      bgCtx.drawImage(bgImg, 0, 0, width, height)
    } catch {
      // keep solid bg
    }
  }
  children.push({ name: 'Background', canvas: bgCanvas })

  // Each layer sorted by zIndex
  const sorted = [...layers].filter((l) => !l.hidden).sort((a, b) => a.zIndex - b.zIndex)
  for (const layer of sorted) {
    if (layer.type === 'text') {
      children.push({
        name: layer.name || 'Text',
        left: Math.round(layer.x),
        top: Math.round(layer.y),
        opacity: Math.round((layer.opacity ?? 1) * 255),
        text: {
          text: layer.content || 'Text',
          style: {
            font: { name: layer.fontFamily || 'Inter' },
            fontSize: layer.fontSize || 28,
            fillColor: hexToRgbObj(layer.color || '#111111'),
          },
        },
      })
      continue
    }

    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(layer.w))
    c.height = Math.max(1, Math.round(layer.h))
    const ctx = c.getContext('2d')!

    if ((layer.type === 'photo' || layer.type === 'logo') && (layer.imageSrc || layer.cropBase64)) {
      try {
        const img = await loadImg(layer.imageSrc || layer.cropBase64!)
        ctx.drawImage(img, 0, 0, c.width, c.height)
      } catch {
        ctx.fillStyle = layer.fill || '#cbd5e1'
        ctx.fillRect(0, 0, c.width, c.height)
      }
    } else {
      ctx.fillStyle = layer.fill || '#cbd5e1'
      ctx.fillRect(0, 0, c.width, c.height)
    }

    children.push({
      name: layer.name || layer.type,
      left: Math.round(layer.x),
      top: Math.round(layer.y),
      opacity: Math.round((layer.opacity ?? 1) * 255),
      canvas: c,
    })
  }

  const buffer = writePsd({ width, height, children })
  downloadBlob(new Blob([buffer], { type: 'application/octet-stream' }), `post-template-${width}x${height}.psd`)
}

function hexToRgbObj(hex: string) {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16) || 0
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}
