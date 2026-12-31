export type LayerType = 'text' | 'photo' | 'shape' | 'button' | 'logo' | 'icon'

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light'

export interface StudioLayer {
  id: string
  type: LayerType
  name: string
  x: number
  y: number
  w: number
  h: number
  rotation: number
  opacity: number
  zIndex: number
  locked?: boolean
  hidden?: boolean
  confidence?: number
  // Effects & Blending
  blendMode?: BlendMode
  shadowEnabled?: boolean
  shadowColor?: string
  shadowBlur?: number
  shadowOffsetX?: number
  shadowOffsetY?: number
  shadowOpacity?: number
  // Text properties
  content?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: number | string
  fontStyle?: string
  color?: string
  textAlign?: 'left' | 'center' | 'right'
  lineHeight?: number
  letterSpacing?: number
  // Shape / Button / Frame properties
  shape?: 'rect' | 'circle' | 'rounded-rect' | 'triangle'
  fill?: string
  stroke?: string
  strokeWidth?: number
  cornerRadius?: number
  hasBorder?: boolean
  borderColor?: string
  // Image / Photo / Logo properties
  imageSrc?: string
  cropBase64?: string
  imageOffsetX?: number
  imageOffsetY?: number
  imageScale?: number
  imageRotation?: number
  imageLinked?: boolean
  // Icon path (SVG path data in 100x100 box)
  svgPath?: string
}

export interface StudioPage {
  id: string
  name: string
  backgroundColor: string
  cleanBgBase64: string | null
  layers: StudioLayer[]
}

export interface StudioTemplate {
  id: string
  name: string
  category: string
  tags?: string[]
  width: number
  height: number
  backgroundColor: string
  cleanBgBase64?: string | null
  palette: string[]
  layers: StudioLayer[]
  pages?: StudioPage[]
  thumbnail?: string | null
  source?: 'canvix' | 'sakha' | 'team'
}

export const SIZE_PRESETS = [
  { label: 'Instagram Post (1:1)', width: 1080, height: 1080 },
  { label: 'Instagram Portrait (4:5)', width: 1080, height: 1350 },
  { label: 'Story / Reel (9:16)', width: 1080, height: 1920 },
  { label: 'LinkedIn / OG (16:9)', width: 1200, height: 675 },
] as const
