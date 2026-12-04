/* Delivery and pickup: minimal line drawings, one thin weight, no fills. */
import { circle, curve, line, path, polygon } from '../../calendar/artwork/shapes.ts'
import { box, collection } from './helpers.ts'

const thin = { stroke: 'ink', width: 3.2 } as const

export const DELIVERY = collection(
  'delivery',
  { primary: '#80616f', secondary: '#a97883', accent: '#c58f98', soft: '#eddcde', ink: '#55434d' },
  ['date-mark'],
  [
    {
      slug: 'truck',
      name: '貨車配送',
      shapes: [
        box(8, 28, 49, 40, 4, thin),
        path('M57 40L75 40L91 55L91 68L57 68', thin),
        circle(26, 72, 8, thin),
        circle(74, 72, 8, thin),
        line([[67, 48], [74, 48], [80, 55], [67, 55]], thin),
        line([[5, 40], [20, 40]], thin),
      ],
    },
    {
      slug: 'bag',
      name: '外帶提袋',
      shapes: [polygon([[22, 34], [78, 34], [84, 88], [16, 88]], thin), path('M36 44L36 27Q36 12 50 12Q64 12 64 27L64 44', thin), curve([40, 64], [50, 74], [60, 64], thin)],
    },
    {
      slug: 'parcel',
      name: '包裹寄送',
      shapes: [
        polygon([[50, 10], [88, 29], [88, 71], [50, 90], [12, 71], [12, 29]], thin),
        line([[12, 29], [50, 49], [88, 29]], thin),
        line([[50, 49], [50, 90]], thin),
        line([[31, 19], [69, 39], [69, 54]], thin),
      ],
    },
    {
      slug: 'store',
      name: '到店取貨',
      shapes: [
        path('M18 40L18 88L82 88L82 40', thin),
        path('M10 36L18 13L82 13L90 36Q90 47 80 47Q70 47 70 38Q70 47 60 47Q50 47 50 38Q50 47 40 47Q30 47 30 38Q30 47 20 47Q10 47 10 36Z', thin),
        path('M40 88L40 63Q40 59 44 59L56 59Q60 59 60 63L60 88', thin),
        line([[6, 88], [94, 88]], thin),
      ],
    },
    {
      slug: 'pickup-point',
      name: '取貨地點',
      shapes: [path('M50 82C30 62 22 51 22 38C22 22 34 10 50 10C66 10 78 22 78 38C78 51 70 62 50 82Z', thin), circle(50, 38, 11, thin), curve([26, 87], [50, 96], [74, 87], thin)],
    },
    {
      slug: 'scooter',
      name: '機車外送',
      shapes: [
        circle(22, 74, 11, thin),
        circle(79, 74, 11, thin),
        path('M22 74Q24 54 42 55L48 74L62 74Q66 52 75 46', thin),
        path('M79 74L70 30L60 30', thin),
        box(10, 30, 28, 20, 3, thin),
        line([[10, 56], [42, 55]], thin),
      ],
    },
  ],
  { tintable: true },
)
