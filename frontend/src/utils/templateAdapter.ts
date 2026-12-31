import { TEMPLATES } from '@/lib/templates'
import type { AnyElement } from '@/lib/types'
import type { StudioLayer, StudioTemplate } from '../types/editor'

function mapCanvixElement(el: AnyElement, idx: number): StudioLayer | null {
  const anyEl = el as any
  const base = {
    id: el.id || `cx_${idx}`,
    name: el.name || el.type,
    x: Math.round(el.x),
    y: Math.round(el.y),
    w: Math.max(12, Math.round(el.width)),
    h: Math.max(12, Math.round(el.height)),
    rotation: el.rotation || 0,
    opacity: el.opacity ?? 1,
    zIndex: idx + 1,
    locked: el.locked,
    hidden: el.visible === false,
  }

  if (el.type === 'text') {
    return {
      ...base,
      type: 'text',
      content: el.text,
      fontSize: el.fontSize || 32,
      fontFamily: el.fontFamily || 'Inter',
      fontWeight: anyEl.bold || (anyEl.fontStyle || '').includes('bold') ? 700 : 400,
      fontStyle: anyEl.italic ? 'italic' : anyEl.fontStyle || 'normal',
      color: el.fill || '#111111',
      textAlign: (el.align as 'left' | 'center' | 'right') || 'left',
      lineHeight: el.lineHeight || 1.2,
      letterSpacing: el.letterSpacing || 0,
    }
  }
  if (el.type === 'rect' || el.type === 'ellipse' || el.type === 'triangle' || el.type === 'polygon' || el.type === 'star') {
    return {
      ...base,
      type: 'shape',
      shape: el.type === 'ellipse' ? 'circle' : 'rect',
      fill: anyEl.fill || '#cbd5e1',
      stroke: anyEl.stroke,
      strokeWidth: anyEl.strokeWidth,
      cornerRadius: anyEl.cornerRadius || 0,
    }
  }
  if (el.type === 'image') {
    const isUnsafeBundled = typeof el.src === 'string' && el.src.startsWith('/photos/')
    return {
      ...base,
      type: 'photo',
      imageSrc: isUnsafeBundled ? undefined : el.src,
      fill: '#e2e8f0',
      cornerRadius: anyEl.cornerRadius || 0,
    }
  }
  if (el.type === 'path') {
    return {
      ...base,
      type: 'icon',
      svgPath: anyEl.d || anyEl.data || '',
      fill: anyEl.fill || '#111111',
    }
  }
  return null
}

export const SAKHA_TEMPLATES: StudioTemplate[] = [
  {
    id: 'sakha_unsung_heroes',
    name: 'Sakha — Unsung Heroes',
    category: 'Sakha',
    tags: ['sakha', 'editorial', 'warm', 'story'],
    width: 1080,
    height: 1350,
    backgroundColor: '#f6efe4',
    palette: ['#2c221e', '#b45309', '#d97706', '#f6efe4', '#5c4d42'],
    source: 'sakha',
    layers: [
      {
        id: 'sk_card_1',
        type: 'shape',
        name: 'Warm Header Pill',
        x: 90,
        y: 90,
        w: 280,
        h: 48,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        fill: '#b45309',
        cornerRadius: 24,
      },
      {
        id: 'sk_badge_txt',
        type: 'text',
        name: 'Tag',
        content: 'SAKHA FELLOWSHIP',
        x: 90,
        y: 98,
        w: 280,
        h: 36,
        rotation: 0,
        opacity: 1,
        zIndex: 2,
        fontSize: 18,
        fontFamily: 'Inter',
        fontWeight: 700,
        color: '#ffffff',
        textAlign: 'center',
      },
      {
        id: 'sk_title',
        type: 'text',
        name: 'Title',
        content: 'Unsung Heroes',
        x: 90,
        y: 175,
        w: 900,
        h: 110,
        rotation: 0,
        opacity: 1,
        zIndex: 3,
        fontSize: 78,
        fontFamily: 'Playfair Display',
        fontWeight: 700,
        color: '#2c221e',
        textAlign: 'left',
      },
      {
        id: 'sk_photo',
        type: 'photo',
        name: 'Hero Photo Frame',
        x: 90,
        y: 310,
        w: 900,
        h: 620,
        rotation: 0,
        opacity: 1,
        zIndex: 4,
        hasBorder: true,
        borderColor: '#ffffff',
        cornerRadius: 16,
      },
      {
        id: 'sk_body',
        type: 'text',
        name: 'Story Copy',
        content:
          'The tale of ones that were never told once... a try towards listening to them... the exceptionals are unexceptionally around us only, getting through life each single day.',
        x: 90,
        y: 970,
        w: 900,
        h: 260,
        rotation: 0,
        opacity: 0.92,
        zIndex: 5,
        fontSize: 32,
        fontFamily: 'Lora',
        fontWeight: 400,
        color: '#5c4d42',
        textAlign: 'left',
        lineHeight: 1.45,
      },
    ],
  },
  {
    id: 'sakha_village_intervention',
    name: 'Sakha — Village Intervention',
    category: 'Sakha',
    tags: ['sakha', 'community', 'collage'],
    width: 1080,
    height: 1350,
    backgroundColor: '#1b2620',
    palette: ['#f4efe6', '#e07a5f', '#81b29a', '#1b2620', '#f2cc8f'],
    source: 'sakha',
    layers: [
      {
        id: 'sv_title',
        type: 'text',
        name: 'Headline',
        content: 'Village Intervention',
        x: 80,
        y: 90,
        w: 920,
        h: 100,
        rotation: 0,
        opacity: 1,
        zIndex: 2,
        fontSize: 72,
        fontFamily: 'Playfair Display',
        fontWeight: 700,
        color: '#f2cc8f',
        textAlign: 'left',
      },
      {
        id: 'sv_p1',
        type: 'photo',
        name: 'Photo Frame 1',
        x: 80,
        y: 230,
        w: 445,
        h: 520,
        rotation: -2,
        opacity: 1,
        zIndex: 3,
        hasBorder: true,
        borderColor: '#f4efe6',
        cornerRadius: 12,
      },
      {
        id: 'sv_p2',
        type: 'photo',
        name: 'Photo Frame 2',
        x: 555,
        y: 270,
        w: 445,
        h: 520,
        rotation: 2,
        opacity: 1,
        zIndex: 4,
        hasBorder: true,
        borderColor: '#f4efe6',
        cornerRadius: 12,
      },
      {
        id: 'sv_copy',
        type: 'text',
        name: 'Body Copy',
        content:
          'Teaching for them, learning for us!\nWhen the world seems a little lighter and joyful when we decide to make it one.',
        x: 80,
        y: 860,
        w: 920,
        h: 320,
        rotation: 0,
        opacity: 1,
        zIndex: 5,
        fontSize: 34,
        fontFamily: 'Inter',
        fontWeight: 500,
        color: '#f4efe6',
        textAlign: 'left',
        lineHeight: 1.45,
      },
    ],
  },
]

let cachedCanvix: StudioTemplate[] | null = null

export function getCanvixTemplates(): StudioTemplate[] {
  if (cachedCanvix) return cachedCanvix
  cachedCanvix = TEMPLATES.map((t) => {
    const page = t.pages[0]
    const bgColor = page?.background?.type === 'solid' ? page.background.color : '#ffffff'
    const layers = (page?.elements || [])
      .map((el, i) => mapCanvixElement(el, i))
      .filter((x): x is StudioLayer => x !== null)
    return {
      id: `canvix_${t.slug}`,
      name: t.name,
      category: t.category,
      width: t.width,
      height: t.height,
      backgroundColor: bgColor,
      palette: [t.accent, bgColor, '#111827', '#ffffff', '#64748b'],
      layers,
      source: 'canvix' as const,
    }
  })
  return cachedCanvix
}
