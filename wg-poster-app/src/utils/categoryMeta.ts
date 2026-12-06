import {
  Bath,
  Home,
  Moon,
  Sofa,
  Trash2,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import type { RuleCategory } from '../types'

export interface CategoryMeta {
  icon: LucideIcon
  chipBg: string
  chipText: string
  chipBorder: string
  accentHex: string
  softHex: string
}

export const CATEGORY_META: Record<RuleCategory, CategoryMeta> = {
  kitchen: {
    icon: UtensilsCrossed,
    chipBg: 'bg-[#EFF6FF]',
    chipText: 'text-[#1D4ED8]',
    chipBorder: 'border-[#BFDBFE]',
    accentHex: '#2563EB',
    softHex: '#EFF6FF',
  },
  bathroom: {
    icon: Bath,
    chipBg: 'bg-[#F0FDFA]',
    chipText: 'text-[#0F766E]',
    chipBorder: 'border-[#99F6E4]',
    accentHex: '#0D9488',
    softHex: '#F0FDFA',
  },
  trash: {
    icon: Trash2,
    chipBg: 'bg-[#F0FDFA]',
    chipText: 'text-[#0F766E]',
    chipBorder: 'border-[#99F6E4]',
    accentHex: '#0F766E',
    softHex: '#F0FDFA',
  },
  living: {
    icon: Sofa,
    chipBg: 'bg-[#FEF3C7]',
    chipText: 'text-[#B45309]',
    chipBorder: 'border-[#FDE68A]',
    accentHex: '#B45309',
    softHex: '#FEF3C7',
  },
  quiet: {
    icon: Moon,
    chipBg: 'bg-[#EFF6FF]',
    chipText: 'text-[#1D4ED8]',
    chipBorder: 'border-[#BFDBFE]',
    accentHex: '#1D4ED8',
    softHex: '#EFF6FF',
  },
  general: {
    icon: Home,
    chipBg: 'bg-[#F4F6F9]',
    chipText: 'text-[#0B1221]',
    chipBorder: 'border-[#E2E8F0]',
    accentHex: '#0B1221',
    softHex: '#F4F6F9',
  },
}
