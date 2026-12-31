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
    id: 'sakha_cover_botanical',
    name: 'Sakha — Fellowship Cover (Warm Botanical)',
    category: 'Sakha',
    tags: ['sakha', 'cover', 'botanical', 'crimson'],
    width: 1080,
    height: 1350,
    backgroundColor: '#faf7f2',
    palette: ['#1f1916', '#a61c1c', '#d97706', '#faf7f2', '#5c4d42'],
    source: 'sakha',
    layers: [
      { id: 'sc_badge', type: 'shape', name: 'Sakha Crimson Pill', x: 90, y: 80, w: 310, h: 48, rotation: 0, opacity: 1, zIndex: 1, fill: '#a61c1c', cornerRadius: 24 },
      { id: 'sc_badge_t', type: 'text', name: 'Tag', content: 'SAKHA FELLOWSHIP', x: 90, y: 88, w: 310, h: 36, rotation: 0, opacity: 1, zIndex: 2, fontSize: 18, fontFamily: 'Inter', fontWeight: 700, color: '#ffffff', textAlign: 'center' },
      { id: 'sc_photo', type: 'photo', name: 'Cover Photo Frame', x: 90, y: 160, w: 900, h: 680, rotation: 0, opacity: 1, zIndex: 3, hasBorder: true, borderColor: '#ffffff', cornerRadius: 18 },
      { id: 'sc_title', type: 'text', name: 'Cover Title', content: 'Explore · Learn · Grow', x: 90, y: 880, w: 900, h: 100, rotation: 0, opacity: 1, zIndex: 4, fontSize: 70, fontFamily: 'Playfair Display', fontWeight: 700, color: '#1f1916', textAlign: 'left' },
      { id: 'sc_sub', type: 'text', name: 'Cover Subtitle', content: 'Four heartbeats of Sakha: Sessions, Unsung Heroes, Village Intervention & Casual Meetups.', x: 90, y: 990, w: 900, h: 160, rotation: 0, opacity: 0.9, zIndex: 5, fontSize: 32, fontFamily: 'Lora', fontWeight: 400, color: '#5c4d42', textAlign: 'left', lineHeight: 1.45 },
    ],
  },
  {
    id: 'sakha_empire_session',
    name: 'Sakha — Empire of Self (Session)',
    category: 'Sakha',
    tags: ['sakha', 'session', 'editorial'],
    width: 1080,
    height: 1350,
    backgroundColor: '#141312',
    palette: ['#faf7f2', '#e09f5a', '#a61c1c', '#141312', '#a8a29e'],
    source: 'sakha',
    layers: [
      { id: 'se_tag', type: 'text', name: 'Session Tag', content: '01 · THOUGHTS & CLARITY', x: 90, y: 85, w: 500, h: 40, rotation: 0, opacity: 1, zIndex: 1, fontSize: 20, fontFamily: 'Inter', fontWeight: 700, color: '#e09f5a', textAlign: 'left' },
      { id: 'se_title', type: 'text', name: 'Title', content: 'Empire of Self', x: 90, y: 140, w: 900, h: 100, rotation: 0, opacity: 1, zIndex: 2, fontSize: 76, fontFamily: 'Playfair Display', fontWeight: 700, color: '#faf7f2', textAlign: 'left' },
      { id: 'se_photo', type: 'photo', name: 'Session Photo Frame', x: 90, y: 270, w: 900, h: 610, rotation: 0, opacity: 1, zIndex: 3, hasBorder: true, borderColor: '#e09f5a', cornerRadius: 14 },
      { id: 'se_body', type: 'text', name: 'Session Copy', content: 'The wait to each meeting of warmth, intervention and a lot clearer path... presenting thoughts and building an empire of self.', x: 90, y: 925, w: 900, h: 270, rotation: 0, opacity: 0.92, zIndex: 4, fontSize: 33, fontFamily: 'Lora', fontWeight: 400, color: '#faf7f2', textAlign: 'left', lineHeight: 1.48 },
    ],
  },
  {
    id: 'sakha_unsung_heroes',
    name: 'Sakha — Unsung Heroes',
    category: 'Sakha',
    tags: ['sakha', 'editorial', 'warm', 'story'],
    width: 1080,
    height: 1350,
    backgroundColor: '#f1e8da',
    palette: ['#241d17', '#9e472a', '#d97706', '#f1e8da', '#5c4d42'],
    source: 'sakha',
    layers: [
      { id: 'sk_card_1', type: 'shape', name: 'Warm Header Pill', x: 90, y: 90, w: 280, h: 48, rotation: 0, opacity: 1, zIndex: 1, fill: '#9e472a', cornerRadius: 24 },
      { id: 'sk_badge_txt', type: 'text', name: 'Tag', content: 'SAKHA FELLOWSHIP', x: 90, y: 98, w: 280, h: 36, rotation: 0, opacity: 1, zIndex: 2, fontSize: 18, fontFamily: 'Inter', fontWeight: 700, color: '#ffffff', textAlign: 'center' },
      { id: 'sk_title', type: 'text', name: 'Title', content: 'Unsung Heroes', x: 90, y: 175, w: 900, h: 110, rotation: 0, opacity: 1, zIndex: 3, fontSize: 78, fontFamily: 'Cormorant Garamond', fontWeight: 700, color: '#241d17', textAlign: 'left' },
      { id: 'sk_photo', type: 'photo', name: 'Hero Photo Frame', x: 90, y: 310, w: 900, h: 620, rotation: 0, opacity: 1, zIndex: 4, hasBorder: true, borderColor: '#ffffff', cornerRadius: 16 },
      { id: 'sk_body', type: 'text', name: 'Story Copy', content: 'The tale of ones that were never told once... a try towards listening to them... the exceptionals are unexceptionally around us only, getting through life each single day.', x: 90, y: 970, w: 900, h: 260, rotation: 0, opacity: 0.92, zIndex: 5, fontSize: 32, fontFamily: 'Lora', fontWeight: 400, color: '#5c4d42', textAlign: 'left', lineHeight: 1.45 },
    ],
  },
  {
    id: 'sakha_village_intervention',
    name: 'Sakha — Village Intervention',
    category: 'Sakha',
    tags: ['sakha', 'community', 'collage', 'sage'],
    width: 1080,
    height: 1350,
    backgroundColor: '#eef3ea',
    palette: ['#1b261d', '#2f5d3a', '#81b29a', '#eef3ea', '#3d5a45'],
    source: 'sakha',
    layers: [
      { id: 'sv_title', type: 'text', name: 'Headline', content: 'Village Intervention', x: 80, y: 90, w: 920, h: 100, rotation: 0, opacity: 1, zIndex: 2, fontSize: 72, fontFamily: 'Playfair Display', fontWeight: 700, color: '#1b261d', textAlign: 'left' },
      { id: 'sv_p1', type: 'photo', name: 'Photo Frame 1', x: 80, y: 230, w: 445, h: 520, rotation: -2, opacity: 1, zIndex: 3, hasBorder: true, borderColor: '#ffffff', cornerRadius: 12 },
      { id: 'sv_p2', type: 'photo', name: 'Photo Frame 2', x: 555, y: 270, w: 445, h: 520, rotation: 2, opacity: 1, zIndex: 4, hasBorder: true, borderColor: '#ffffff', cornerRadius: 12 },
      { id: 'sv_copy', type: 'text', name: 'Body Copy', content: 'Teaching for them, learning for us!\nWhen the world seems a little lighter and joyful when we decide to make it one.', x: 80, y: 860, w: 920, h: 320, rotation: 0, opacity: 1, zIndex: 5, fontSize: 34, fontFamily: 'Lora', fontWeight: 400, color: '#2f5d3a', textAlign: 'left', lineHeight: 1.45 },
    ],
  },
  {
    id: 'sakha_casual_meetups',
    name: 'Sakha — Casual Meetups (Homecoming)',
    category: 'Sakha',
    tags: ['sakha', 'meetups', 'homecoming', 'collage'],
    width: 1080,
    height: 1350,
    backgroundColor: '#fafaf8',
    palette: ['#141413', '#a61c1c', '#e07a5f', '#fafaf8', '#57534e'],
    source: 'sakha',
    layers: [
      { id: 'sm_title', type: 'text', name: 'Headline', content: 'Casual Meet Ups', x: 80, y: 85, w: 920, h: 95, rotation: 0, opacity: 1, zIndex: 1, fontSize: 70, fontFamily: 'Playfair Display', fontWeight: 700, color: '#141413', textAlign: 'left' },
      { id: 'sm_p1', type: 'photo', name: 'Photo Frame 1', x: 80, y: 210, w: 445, h: 320, rotation: 0, opacity: 1, zIndex: 2, hasBorder: true, borderColor: '#ffffff', cornerRadius: 12 },
      { id: 'sm_p2', type: 'photo', name: 'Photo Frame 2', x: 555, y: 210, w: 445, h: 320, rotation: 0, opacity: 1, zIndex: 3, hasBorder: true, borderColor: '#ffffff', cornerRadius: 12 },
      { id: 'sm_p3', type: 'photo', name: 'Photo Frame 3', x: 80, y: 555, w: 920, h: 340, rotation: 0, opacity: 1, zIndex: 4, hasBorder: true, borderColor: '#ffffff', cornerRadius: 12 },
      { id: 'sm_copy', type: 'text', name: 'Homecoming Copy', content: 'When meeting each other not only feels like an event but a homecoming, the home that we build, filled with laughter, hugs, love and life.', x: 80, y: 940, w: 920, h: 280, rotation: 0, opacity: 0.92, zIndex: 5, fontSize: 32, fontFamily: 'Lora', fontWeight: 400, color: '#57534e', textAlign: 'left', lineHeight: 1.45 },
    ],
  },
  {
    id: 'sakha_closing_card',
    name: 'Sakha — Minimal Closing Card',
    category: 'Sakha',
    tags: ['sakha', 'closing', 'noir'],
    width: 1080,
    height: 1350,
    backgroundColor: '#171717',
    palette: ['#f5f5f4', '#d4af37', '#a61c1c', '#171717', '#a3a3a3'],
    source: 'sakha',
    layers: [
      { id: 'scl_title', type: 'text', name: 'Closing Title', content: 'Sakha Fellowship', x: 90, y: 470, w: 900, h: 110, rotation: 0, opacity: 1, zIndex: 1, fontSize: 76, fontFamily: 'Cormorant Garamond', fontWeight: 700, color: '#d4af37', textAlign: 'center' },
      { id: 'scl_sub', type: 'text', name: 'CTA', content: "What's your favourite Sakha memory?\nDrop it in the comments below.", x: 120, y: 600, w: 840, h: 140, rotation: 0, opacity: 0.9, zIndex: 2, fontSize: 32, fontFamily: 'Inter', fontWeight: 400, color: '#f5f5f4', textAlign: 'center', lineHeight: 1.5 },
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
