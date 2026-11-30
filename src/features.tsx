import type { ReactNode } from 'react'
import { CalendarIcon, CameraIcon, LibraryIcon } from './components/icons'
import type { RoutePath } from './router'

export type Feature = {
  path: Extract<RoutePath, '/studio' | '/calendar' | '/library'>
  title: string
  description: string
  icon: (size: number) => ReactNode
}

/* The three app features. Shared by the homepage cards, the menu and the placeholder pages. */
export const FEATURES: Record<'studio' | 'calendar' | 'library', Feature> = {
  studio: {
    path: '/studio',
    title: '商品攝影工作室',
    description: '打造專屬於品牌的商品視覺',
    icon: (size) => <CameraIcon size={size} />,
  },
  calendar: {
    path: '/calendar',
    title: '商家月曆',
    description: '規劃上新與活動檔期',
    icon: (size) => <CalendarIcon size={size} />,
  },
  library: {
    path: '/library',
    title: '素材庫',
    description: '集中管理品牌圖片與素材',
    icon: (size) => <LibraryIcon size={size} />,
  },
}
