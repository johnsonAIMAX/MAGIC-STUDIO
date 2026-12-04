import type { ReactNode } from 'react'

/* Line icons on a 24px grid, 1.5px stroke, drawn in currentColor. Always decorative. */
function Icon({ size = 24, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

type IconProps = { size?: number }

export const MenuIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </Icon>
)

export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
)

export const ArrowRightIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
)

export const ArrowLeftIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Icon>
)

export const HomeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 11.5 12 5l8 6.5" />
    <path d="M6.5 10v9.5h11V10" />
  </Icon>
)

export const CameraIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" />
    <circle cx="12" cy="12.5" r="3.5" />
  </Icon>
)

export const CalendarIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M8 14.5h.01M12 14.5h.01M16 14.5h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2" />
  </Icon>
)

export const LibraryIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="7" y="3.5" width="13.5" height="13.5" rx="2.5" />
    <path d="M3.5 7.5v10a3 3 0 0 0 3 3h10" />
    <circle cx="11.5" cy="8.5" r="1.5" />
    <path d="m7.5 15 3.5-3 2.5 2 2.5-2 4 3.5" />
  </Icon>
)

export const CloudIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7.5 18.5h9.25a4.25 4.25 0 0 0 .6-8.46A5.5 5.5 0 0 0 6.7 11.1a3.75 3.75 0 0 0 .8 7.4z" />
  </Icon>
)

export const ZoomInIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4M11 8.5v5M8.5 11h5" />
  </Icon>
)

export const ZoomOutIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4M8.5 11h5" />
  </Icon>
)

export const FitIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
  </Icon>
)

export const CenterIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="1.5" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
  </Icon>
)

export const ImagePlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M20 12.5V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h5.5" />
    <circle cx="9" cy="9.5" r="1.5" />
    <path d="m4.5 17.5 4.5-4 3 2.5 3-2.5 4.5 3.5M18 3v6M15 6h6" />
  </Icon>
)

export const AlertIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v5.5M12 16.5h.01" />
  </Icon>
)

export const CropIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 2.5v13a2 2 0 0 0 2 2h13" />
    <path d="M2.5 6.5h13a2 2 0 0 1 2 2v13" />
  </Icon>
)

export const GridIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
    <path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" />
  </Icon>
)

export const LockIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </Icon>
)

export const UnlockIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2" />
  </Icon>
)

export const RestoreIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
    <path d="M4 4v4h4" />
  </Icon>
)

export const CheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
)

export const FillIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="M8 9h8v6H8z" fill="currentColor" stroke="none" opacity="0.35" />
    <path d="M3.5 9.5 8 9M20.5 9.5 16 9M3.5 14.5 8 15M20.5 14.5 16 15" />
  </Icon>
)

/* Alignment icons: a line for the edge or centre, bars for the content aligned to it. */
export const AlignLeftIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 3.5v17" />
    <rect x="7.5" y="6.5" width="11" height="4" rx="1" />
    <rect x="7.5" y="13.5" width="7" height="4" rx="1" />
  </Icon>
)

export const AlignCenterHIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5v17" strokeDasharray="2 2" />
    <rect x="6" y="6.5" width="12" height="4" rx="1" />
    <rect x="8" y="13.5" width="8" height="4" rx="1" />
  </Icon>
)

export const AlignRightIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M19.5 3.5v17" />
    <rect x="5.5" y="6.5" width="11" height="4" rx="1" />
    <rect x="9.5" y="13.5" width="7" height="4" rx="1" />
  </Icon>
)

export const AlignTopIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 4.5h17" />
    <rect x="6.5" y="7.5" width="4" height="11" rx="1" />
    <rect x="13.5" y="7.5" width="4" height="7" rx="1" />
  </Icon>
)

export const AlignCenterVIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 12h17" strokeDasharray="2 2" />
    <rect x="6.5" y="6" width="4" height="12" rx="1" />
    <rect x="13.5" y="8" width="4" height="8" rx="1" />
  </Icon>
)

export const AlignBottomIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 19.5h17" />
    <rect x="6.5" y="5.5" width="4" height="11" rx="1" />
    <rect x="13.5" y="9.5" width="4" height="7" rx="1" />
  </Icon>
)

export const UndoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 7.5 4.5 12 9 16.5" />
    <path d="M4.5 12h10a5 5 0 0 1 0 10h-2" />
  </Icon>
)

export const RedoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m15 7.5 4.5 4.5-4.5 4.5" />
    <path d="M19.5 12h-10a5 5 0 0 0 0 10h2" />
  </Icon>
)

export const SparklesIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 3.5c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6Z" />
    <path d="M18 14c.3 1.7 1.1 2.5 2.8 2.8-1.7.3-2.5 1.1-2.8 2.8-.3-1.7-1.1-2.5-2.8-2.8 1.7-.3 2.5-1.1 2.8-2.8Z" />
  </Icon>
)

export const BrushIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14.5 4.5 19.5 9.5 11 18H6v-5z" />
    <path d="M6 18c0 1.5-1 2.5-3 2.5 0-1 .5-1.500 1-2.5" />
  </Icon>
)

export const EraserIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m13.5 4.5 6 6-8 8h-4l-4-4z" />
    <path d="m8.500 9.5 6 6M11 20h9.500" />
  </Icon>
)

export const HandIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 12V6a1.500 1.500 0 0 1 3 0v5m0-1V4.500a1.500 1.500 0 0 1 3 0V10m0-3.500a1.500 1.500 0 0 1 3 0V12m0-2a1.500 1.500 0 0 1 3 0v4c0 4-2.500 6.500-6 6.500-3 0-4.500-1.500-6.500-4.500L4 13.500a1.500 1.500 0 0 1 2.500-1.500L8 14" />
  </Icon>
)

export const SearchIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4" />
  </Icon>
)

export const HeartIcon = ({ filled = false, ...p }: IconProps & { filled?: boolean }) => (
  <Icon {...p}>
    <path d="M12 19.5C6 15.8 3.5 12.8 3.5 9.4 3.5 7 5.3 5.2 7.6 5.2c1.8 0 3.3 1 4.4 2.7 1.1-1.7 2.6-2.7 4.4-2.7 2.3 0 4.1 1.8 4.1 4.2 0 3.4-2.5 6.4-8.5 10.1z" fill={filled ? 'currentColor' : 'none'} />
  </Icon>
)

export const UploadIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" />
    <path d="M4.5 15v2.5a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5V15" />
  </Icon>
)

