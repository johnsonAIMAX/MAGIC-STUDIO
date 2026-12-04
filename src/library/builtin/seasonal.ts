/* The seasons and the shop year's festivals, in warm festive colours. */
import { circle, curve, ellipse, line, path, polygon, type Shape } from '../../calendar/artwork/shapes.ts'
import { box, collection, petals, polar, star } from './helpers.ts'

/** A blossom of five notched petals. */
const blossom = (cx: number, cy: number, r: number): Shape[] => [
  ...[0, 1, 2, 3, 4].map((i) => {
    const a = -90 + i * 72
    const p = (radius: number, turn: number) => polar(cx, cy, radius, a + turn).map((v) => Math.round(v * 100) / 100).join(' ')
    return path(`M${cx} ${cy}C${p(r * 0.65, -48)} ${p(r * 1.1, -30)} ${p(r, -12)}L${p(r * 0.82, 0)}L${p(r, 12)}C${p(r * 1.1, 30)} ${p(r * 0.65, 48)} ${cx} ${cy}Z`, {
      fill: 'soft',
      stroke: 'primary',
      width: 1,
    })
  }),
  ...petals(cx, cy, 5, r * 0.45, 1.2, { fill: 'primary' }, -54),
  circle(cx, cy, r * 0.12, { fill: 'accent' }),
]

export const SEASONAL = collection(
  'seasonal',
  { primary: '#c8545c', secondary: '#5d8a6b', accent: '#e5ad4d', soft: '#fbdfe0', ink: '#5b4545' },
  ['date-mark', 'layout'],
  [
    {
      slug: 'sakura',
      name: '春日櫻花',
      also: ['botanical'],
      palette: { primary: '#e08a9e' },
      shapes: [...blossom(42, 47, 34), ...blossom(76, 74, 18), ellipse(79, 22, 5, 8, { fill: 'soft', stroke: 'primary', width: 1 }, 35), ellipse(18, 83, 4, 7, { fill: 'soft', stroke: 'primary', width: 1 }, -50)],
    },
    {
      slug: 'summer-sun',
      name: '夏日豔陽',
      shapes: [
        ...Array.from({ length: 12 }, (_, i) => line([polar(50, 50, 31, i * 30), polar(50, 50, i % 2 ? 39 : 45, i * 30)], { stroke: 'accent', width: 5 })),
        circle(50, 50, 24, { fill: 'accent' }),
        circle(50, 50, 17, { stroke: 'soft', width: 2.5 }),
      ],
    },
    {
      slug: 'maple',
      name: '秋日楓葉',
      also: ['botanical'],
      palette: { primary: '#d2703f' },
      shapes: [
        polygon([[50, 6], [60, 26], [70, 21], [66, 44], [81, 31], [83, 41], [95, 39], [86, 56], [92, 61], [68, 74], [71, 82], [53, 78], [47, 78], [29, 82], [32, 74], [8, 61], [14, 56], [5, 39], [17, 41], [19, 31], [34, 44], [30, 21], [40, 26]], { fill: 'primary' }),
        curve([50, 78], [50, 88], [44, 95], { stroke: 'ink', width: 2.5 }),
        line([[50, 78], [50, 28]], { stroke: 'accent', width: 1.8 }),
        line([[50, 70], [74, 49]], { stroke: 'accent', width: 1.8 }),
        line([[50, 70], [26, 49]], { stroke: 'accent', width: 1.8 }),
      ],
    },
    {
      slug: 'snowflake',
      name: '冬日雪花',
      palette: { primary: '#6f9cc0', soft: '#cfe2ee' },
      shapes: [
        circle(50, 50, 40, { fill: 'soft', opacity: 0.45 }),
        ...[0, 60, 120, 180, 240, 300].flatMap((a) => [
          line([[50, 50], polar(50, 50, 40, a)], { stroke: 'primary', width: 4 }),
          line([polar(...polar(50, 50, 24, a), 13, a - 48), polar(50, 50, 24, a), polar(...polar(50, 50, 24, a), 13, a + 48)], { stroke: 'primary', width: 3 }),
        ]),
        circle(50, 50, 7, { fill: 'soft', stroke: 'primary', width: 3 }),
      ],
    },
    {
      slug: 'lantern',
      name: '喜慶燈籠',
      shapes: [
        line([[50, 4], [50, 18]], { stroke: 'ink', width: 2 }),
        box(35, 17, 30, 9, 3, { fill: 'accent' }),
        ellipse(50, 48, 35, 25, { fill: 'primary' }),
        ellipse(50, 48, 22, 25, { stroke: 'accent', width: 1.8 }),
        ellipse(50, 48, 9, 25, { stroke: 'accent', width: 1.8 }),
        box(35, 70, 30, 9, 3, { fill: 'accent' }),
        line([[50, 79], [50, 85]], { stroke: 'accent', width: 2.5 }),
        ...[-8, -4, 0, 4, 8].map((x) => line([[50, 84], [50 + x, 96]], { stroke: 'primary', width: 1.8 })),
      ],
    },
    {
      slug: 'pine',
      name: '聖誕樹',
      shapes: [
        box(43, 76, 14, 17, 2, { fill: 'ink' }),
        polygon([[50, 40], [86, 80], [14, 80]], { fill: 'secondary' }),
        polygon([[50, 26], [78, 60], [22, 60]], { fill: 'secondary' }),
        polygon([[50, 14], [70, 40], [30, 40]], { fill: 'secondary' }),
        star(50, 14, 10, 4.4, 5, { fill: 'accent' }),
        curve([31, 56], [50, 66], [68, 52], { stroke: 'accent', width: 2 }),
        circle(42, 36, 3.5, { fill: 'primary' }),
        circle(60, 48, 3.5, { fill: 'soft' }),
        circle(36, 70, 3.5, { fill: 'soft' }),
        circle(54, 72, 3.5, { fill: 'primary' }),
        circle(69, 72, 3.5, { fill: 'accent' }),
      ],
    },
    {
      slug: 'gift',
      name: '節慶禮盒',
      also: ['ornament'],
      shapes: [
        box(17, 44, 66, 48, 5, { fill: 'primary' }),
        box(11, 31, 78, 18, 4, { fill: 'primary' }),
        line([[17, 50], [83, 50]], { stroke: 'ink', width: 1.5, opacity: 0.35 }),
        box(43, 31, 14, 61, 1, { fill: 'accent' }),
        path('M50 31C30 31 21 20 29 13C37 6 47 17 50 31Z', { fill: 'accent' }),
        path('M50 31C70 31 79 20 71 13C63 6 53 17 50 31Z', { fill: 'accent' }),
        circle(50, 30, 6, { fill: 'accent', stroke: 'soft', width: 1.5 }),
      ],
    },
  ],
)
