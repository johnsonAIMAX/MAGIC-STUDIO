/* Friendly characters of our own: round shapes, soft colours, simple faces. */
import { circle, curve, ellipse, leaf, line, path, polygon, type Shape } from '../../calendar/artwork/shapes.ts'
import { collection, heart, star } from './helpers.ts'

const face = (x: number, y: number, gap = 11): Shape[] => [
  circle(x - gap, y, 3.1, { fill: 'ink' }),
  circle(x + gap, y, 3.1, { fill: 'ink' }),
  circle(x - gap + 1, y - 1, 1, { fill: 'soft' }),
  circle(x + gap + 1, y - 1, 1, { fill: 'soft' }),
  curve([x - 5, y + 5], [x, y + 11], [x + 5, y + 5], { stroke: 'ink', width: 2.2 }),
  ellipse(x - gap - 7, y + 7, 5, 3, { fill: 'primary', opacity: 0.6 }),
  ellipse(x + gap + 7, y + 7, 5, 3, { fill: 'primary', opacity: 0.6 }),
]

export const CUTE = collection(
  'cute',
  { primary: '#f19cac', secondary: '#a5cbe9', accent: '#f7cd73', soft: '#fff3e8', ink: '#65495a' },
  ['date-mark', 'layout'],
  [
    {
      slug: 'cat',
      name: '圓臉貓咪',
      palette: { accent: '#f5c48c' },
      shapes: [
        path('M17 48Q14 10 24 13Q34 17 42 28Z', { fill: 'accent' }),
        path('M83 48Q86 10 76 13Q66 17 58 28Z', { fill: 'accent' }),
        polygon([[22, 22], [21, 36], [33, 28]], { fill: 'primary', opacity: 0.7 }),
        polygon([[78, 22], [79, 36], [67, 28]], { fill: 'primary', opacity: 0.7 }),
        ellipse(50, 57, 37, 32, { fill: 'accent' }),
        ellipse(50, 66, 24, 18, { fill: 'soft' }),
        ...face(50, 55, 14),
        line([[8, 58], [21, 60]], { stroke: 'ink', width: 1.4 }),
        line([[9, 69], [21, 66]], { stroke: 'ink', width: 1.4 }),
        line([[92, 58], [79, 60]], { stroke: 'ink', width: 1.4 }),
        line([[91, 69], [79, 66]], { stroke: 'ink', width: 1.4 }),
      ],
    },
    {
      slug: 'cloud',
      name: '笑臉雲朵',
      shapes: [
        circle(31, 55, 20, { fill: 'secondary' }),
        circle(54, 42, 25, { fill: 'secondary' }),
        circle(73, 57, 18, { fill: 'secondary' }),
        ellipse(51, 63, 40, 15, { fill: 'secondary' }),
        ellipse(46, 29, 9, 5, { fill: 'soft', opacity: 0.7 }, -25),
        ...face(51, 52, 13),
        heart(84, 24, 8, { fill: 'primary' }),
      ],
    },
    {
      slug: 'strawberry',
      name: '開心草莓',
      palette: { primary: '#ee7f8d', accent: '#8dba84' },
      shapes: [
        path('M50 94C28 84 10 62 14 43C18 25 38 23 50 31C62 23 82 25 86 43C90 62 72 84 50 94Z', { fill: 'primary' }),
        ...[[27, 42], [73, 42], [34, 74], [66, 74], [50, 83], [50, 40]].map(([x, y]) => ellipse(x, y, 1.6, 2.6, { fill: 'soft' })),
        leaf([50, 30], [22, 22], 9, { fill: 'accent' }),
        leaf([50, 30], [78, 22], 9, { fill: 'accent' }),
        leaf([50, 31], [50, 8], 8, { fill: 'accent' }),
        circle(32, 61, 5, { fill: 'soft', opacity: 0.45 }),
        circle(68, 61, 5, { fill: 'soft', opacity: 0.45 }),
        circle(40, 55, 3.1, { fill: 'ink' }),
        circle(60, 55, 3.1, { fill: 'ink' }),
        curve([44, 61], [50, 69], [56, 61], { stroke: 'ink', width: 2.2 }),
      ],
    },
    {
      slug: 'bear',
      name: '軟軟熊熊',
      palette: { accent: '#d9ab86' },
      shapes: [
        circle(24, 28, 15, { fill: 'accent' }),
        circle(76, 28, 15, { fill: 'accent' }),
        circle(24, 28, 7, { fill: 'primary', opacity: 0.7 }),
        circle(76, 28, 7, { fill: 'primary', opacity: 0.7 }),
        ellipse(50, 56, 37, 34, { fill: 'accent' }),
        ellipse(50, 68, 18, 14, { fill: 'soft' }),
        circle(36, 51, 3.2, { fill: 'ink' }),
        circle(64, 51, 3.2, { fill: 'ink' }),
        ellipse(50, 62, 5.5, 3.8, { fill: 'ink' }),
        curve([43, 70], [47, 76], [50, 69], { stroke: 'ink', width: 2 }),
        curve([50, 69], [53, 76], [57, 70], { stroke: 'ink', width: 2 }),
        ellipse(25, 64, 6, 3.6, { fill: 'primary', opacity: 0.6 }),
        ellipse(75, 64, 6, 3.6, { fill: 'primary', opacity: 0.6 }),
      ],
    },
    {
      slug: 'star',
      name: '微笑星星',
      also: ['ornament'],
      shapes: [
        star(50, 53, 43, 25, 5, { fill: 'accent' }),
        star(50, 53, 43, 25, 5, { stroke: 'accent', width: 7 }),
        ...face(50, 51, 9),
        star(87, 17, 8, 3.2, 4, { fill: 'primary' }),
        star(13, 21, 6, 2.4, 4, { fill: 'secondary' }),
      ],
    },
    {
      slug: 'pudding',
      name: '微笑布丁',
      palette: { accent: '#f8d98a', secondary: '#b97a52' },
      shapes: [
        ellipse(50, 82, 43, 10, { fill: 'primary', opacity: 0.55 }),
        path('M30 34L70 34Q76 58 81 78Q66 87 50 87Q34 87 19 78Q24 58 30 34Z', { fill: 'accent' }),
        path('M29 36Q30 24 50 24Q70 24 71 36Q73 47 66 46Q61 45 60 41Q55 40 53 47Q48 53 44 45Q42 39 37 42Q35 51 30 47Q27 44 29 36Z', { fill: 'secondary' }),
        circle(50, 18, 7, { fill: 'primary' }),
        curve([52, 12], [56, 5], [64, 6], { stroke: 'ink', width: 1.8 }),
        ...face(50, 62, 11),
      ],
    },
  ],
)
