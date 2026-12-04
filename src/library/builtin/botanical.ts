/* Flowers and plants: layered translucent washes finished with a loose hand-drawn line. */
import { circle, curve, ellipse, leaf, path } from '../../calendar/artwork/shapes.ts'
import { collection, petals, wash } from './helpers.ts'

const pen = { stroke: 'ink', width: 0.9, opacity: 0.75 } as const

export const BOTANICAL = collection(
  'botanical',
  { primary: '#d98c98', secondary: '#a8586c', accent: '#8ba580', soft: '#f2c9cc', ink: '#6a554f' },
  ['date-mark', 'layout'],
  [
    {
      slug: 'rose',
      name: '水彩玫瑰',
      shapes: [
        curve([50, 62], [45, 78], [51, 94], pen),
        leaf([48, 80], [18, 70], 12, { fill: 'accent', opacity: 0.7 }),
        leaf([51, 85], [81, 73], 11, { fill: 'accent', opacity: 0.55 }),
        curve([48, 80], [32, 77], [20, 71], pen),
        curve([51, 85], [66, 81], [79, 74], pen),
        wash(50, 39, 29, 27, 0.4, { fill: 'soft', opacity: 0.85 }),
        wash(46, 42, 21, 19, 2.1, { fill: 'primary', opacity: 0.55 }),
        wash(55, 36, 18, 17, 4.3, { fill: 'primary', opacity: 0.5 }),
        wash(50, 37, 10, 9, 1.2, { fill: 'secondary', opacity: 0.55 }),
        curve([44, 38], [49, 25], [58, 36], pen),
        curve([46, 41], [54, 49], [61, 38], pen),
        curve([34, 36], [37, 58], [60, 55], pen),
        curve([33, 30], [52, 8], [70, 31], pen),
      ],
    },
    {
      slug: 'daisy',
      name: '手繪雛菊',
      palette: { primary: '#e9b85a', soft: '#f6ead9' },
      shapes: [
        curve([50, 48], [56, 72], [46, 94], pen),
        leaf([51, 74], [76, 62], 9, { fill: 'accent', opacity: 0.7 }),
        ...petals(50, 40, 11, 33, 8, { fill: 'soft' }),
        ...petals(50, 40, 11, 33, 8, { stroke: 'ink', width: 0.8, opacity: 0.6 }),
        wash(50, 40, 11, 11, 0.9, { fill: 'primary', opacity: 0.9 }),
        circle(50, 40, 10, pen),
        circle(46, 37, 1.3, { fill: 'ink', opacity: 0.6 }),
        circle(53, 38, 1.3, { fill: 'ink', opacity: 0.6 }),
        circle(49, 44, 1.3, { fill: 'ink', opacity: 0.6 }),
      ],
    },
    {
      slug: 'eucalyptus',
      name: '尤加利枝',
      palette: { accent: '#87a396', soft: '#bcd0c6' },
      shapes: [
        curve([22, 94], [38, 50], [76, 10], pen),
        ...[
          [27, 82, 13],
          [31, 70, 12],
          [39, 57, 12],
          [47, 45, 11],
          [56, 33, 10],
          [66, 22, 9],
        ].flatMap(([x, y, r], i) => [
          wash(x - r, y - r * 0.2, r * 0.85, r * 0.7, i * 1.3, { fill: i % 2 ? 'accent' : 'soft', opacity: 0.75 }),
          wash(x + r * 0.9, y + r * 0.35, r * 0.8, r * 0.65, i * 2.1 + 1, { fill: i % 2 ? 'soft' : 'accent', opacity: 0.75 }),
          curve([x, y], [x - r * 0.5, y - r * 0.3], [x - r * 1.4, y - r * 0.2], pen),
          curve([x, y], [x + r * 0.5, y], [x + r * 1.3, y + r * 0.4], pen),
        ]),
        wash(78, 12, 8, 7, 3.3, { fill: 'accent', opacity: 0.7 }),
      ],
    },
    {
      slug: 'lavender',
      name: '薰衣草',
      palette: { primary: '#a392c4', secondary: '#7d6aa6', soft: '#cfc3e3' },
      shapes: [
        ...[
          [50, 14, 50],
          [28, 24, 45],
          [72, 22, 55],
        ].flatMap(([x, top, base], s) => [
          curve([base, 94], [base, 70], [x, top + 4], pen),
          ...Array.from({ length: 6 }, (_, i) => {
            const y = top + i * 6.5
            const lean = x + ((base - x) * i) / 14
            return [
              ellipse(lean - 3.6, y + 3, 3, 5, { fill: i % 2 ? 'primary' : 'soft', opacity: 0.85 }, -32),
              ellipse(lean + 3.6, y + 4.5, 3, 5, { fill: i % 2 ? 'secondary' : 'primary', opacity: 0.7 }, 32),
            ]
          }).flat(),
          ellipse(x, top, 3, 5, { fill: s ? 'primary' : 'secondary', opacity: 0.85 }),
        ]),
        leaf([48, 90], [24, 66], 4, { fill: 'accent', opacity: 0.8 }),
        leaf([52, 90], [76, 68], 4, { fill: 'accent', opacity: 0.8 }),
        curve([40, 82], [50, 88], [62, 80], { stroke: 'secondary', width: 2.2 }),
      ],
    },
    {
      slug: 'tulip',
      name: '鬱金香',
      palette: { primary: '#e58f7b', secondary: '#bf6154', soft: '#f6c3ae' },
      shapes: [
        curve([50, 58], [47, 76], [50, 95], { stroke: 'accent', width: 3 }),
        leaf([50, 94], [22, 46], 11, { fill: 'accent', opacity: 0.7 }),
        leaf([50, 94], [78, 56], 10, { fill: 'accent', opacity: 0.55 }),
        path('M28 24C24 48 34 62 50 62C66 62 76 48 72 24C66 28 60 33 58 36C56 24 53 17 50 12C47 17 44 24 42 36C40 33 34 28 28 24Z', { fill: 'soft', opacity: 0.95 }),
        wash(41, 45, 10, 14, 0.7, { fill: 'primary', opacity: 0.6 }),
        wash(59, 45, 10, 14, 2.9, { fill: 'secondary', opacity: 0.45 }),
        path('M29 26C26 48 36 61 50 61C64 61 74 48 71 26', pen),
        path('M42 36C43 25 46 18 50 13C54 18 57 25 58 36C60 44 56 54 50 60', pen),
      ],
    },
    {
      slug: 'monstera',
      name: '龜背葉',
      palette: { accent: '#6f9673', soft: '#a9c5a2', secondary: '#4f7358' },
      shapes: [
        curve([50, 66], [47, 82], [40, 96], { stroke: 'secondary', width: 2.4 }),
        // Deep splits towards the midrib are what make the leaf recognisable.
        path('M50 70C40 75 26 74 18 66L40 57L10 55Q8 48 9 41L38 41L13 28Q18 19 27 14L44 28L39 9Q45 7 52 8Q62 8 70 12L58 28L81 19Q89 27 91 37L62 41L91 49Q89 57 84 63L60 56L76 71Q64 76 50 70Z', {
          fill: 'accent',
          stroke: 'secondary',
          width: 1,
          opacity: 0.9,
        }),
        wash(50, 35, 8, 13, 1.7, { fill: 'soft', opacity: 0.6 }),
        wash(54, 56, 8, 8, 3.6, { fill: 'secondary', opacity: 0.3 }),
        curve([50, 70], [50, 40], [52, 12], pen),
        ...[
          [50, 63, 25, 66],
          [50, 50, 16, 48],
          [50, 36, 24, 21],
          [50, 63, 72, 68],
          [50, 49, 84, 47],
          [51, 34, 78, 26],
        ].map(([x, y, x2, y2]) => curve([x, y], [(x + x2) / 2, y2], [x2, y2], pen)),
        ellipse(31, 49, 5, 2.2, { fill: 'soft' }, 5),
        ellipse(70, 34, 5, 2.2, { fill: 'soft' }, -20),
      ],
    },
  ],
)
