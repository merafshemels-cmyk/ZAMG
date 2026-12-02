import { ClipboardList, Droplets, HeartPulse, Skull } from 'lucide-react'

export type SectionKey = 'chicken' | 'feed' | 'health' | 'mortality' | 'growth'
type Shade = 'one' | 'two'

type SectionMeta = {
  title: string
  description: string
  icon: typeof ClipboardList
  shade: Shade
  iconClass: string
  plusClass: string
}

// Two alternating border tints, with one clearly coloured icon per card header.
// Background gradient now comes from the shared Card component.
export const shadeClasses: Record<Shade, string> = {
  one: 'border-emerald-200',
  two: 'border-sky-200',
}

export const sectionMeta: Record<SectionKey, SectionMeta> = {
  chicken: {
    title: 'Chicken records',
    description: 'Opening, received, sold or transferred, and closing population.',
    icon: ClipboardList,
    shade: 'one',
    iconClass: 'bg-emerald-100 text-emerald-700',
    plusClass: 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700',
  },
  feed: {
    title: 'Daily consumption',
    description: 'Choose the feed type and how many kilograms were used today.',
    icon: Droplets,
    shade: 'two',
    iconClass: 'bg-amber-100 text-amber-700',
    plusClass: 'border-amber-500 bg-amber-500 text-white hover:bg-amber-600',
  },
  health: {
    title: 'Vitamin and medicine',
    description: 'Type, measurement and quantity given to the chickens.',
    icon: HeartPulse,
    shade: 'one',
    iconClass: 'bg-blue-100 text-blue-700',
    plusClass: 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700',
  },
  mortality: {
    title: 'Mortality records',
    description: 'Age, number of chickens that died, and the recorded cause.',
    icon: Skull,
    shade: 'two',
    iconClass: 'bg-red-100 text-red-700',
    plusClass: 'border-red-600 bg-red-600 text-white hover:bg-red-700',
  },
  growth: {
    title: 'Weekly growth check',
    description: 'Weekly weight check and photo record for the batch.',
    icon: ClipboardList,
    shade: 'one',
    iconClass: 'bg-teal-100 text-teal-700',
    plusClass: 'border-teal-600 bg-teal-600 text-white hover:bg-teal-700',
  },
}
