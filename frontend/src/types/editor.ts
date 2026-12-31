export type LayerType = 'text' | 'photo' | 'shape' | 'button' | 'logo' | 'icon'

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
  shape?: 'rect' | 'circle' | 'rounded-rect'
  fill?: string
  stroke?: string
  strokeWidth?: number
  cornerRadius?: number
  hasBorder?: boolean
  borderColor?: string
  // Image / Photo / Logo properties
  imageSrc?: string
  cropBase64?: string
  // Icon path (SVG path data in 100x100 or 24x24 box)
  svgPath?: string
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
  thumbnail?: string | null
  source?: 'canvix' | 'sakha' | 'team'
}

export const SIZE_PRESETS = [
  { label: 'Instagram Post (1:1)', width: 1080, height: 1080 },
  { label: 'Instagram Portrait (4:5)', width: 1080, height: 1350 },
  { label: 'Story / Reel (9:16)', width: 1080, height: 1920 },
  { label: 'LinkedIn / OG (16:9)', width: 1200, height: 675 },
] as const
