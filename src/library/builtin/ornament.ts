/* Frames, ribbons, borders, corners and geometric ornaments for dressing a layout. */
import { circle, curve, line, path, polygon } from '../../calendar/artwork/shapes.ts'
import { box, collection, heart, polar, star } from './helpers.ts'

export const ORNAMENT = collection(
  'ornament',
  { primary: '#c58f98', secondary: '#80616f', accent: '#c9a161', soft: '#ead7d8', ink: '#55434d' },
  ['layout'],
  [
    {
      slug: 'double-frame',
      name: '雙線方框',
      shapes: [
        box(4, 4, 92, 92, 8, { stroke: 'secondary', width: 2.6 }),
        box(11, 11, 78, 78, 5, { stroke: 'primary', width: 1.2 }),
        ...[[11, 11], [89, 11], [11, 89], [89, 89]].map(([x, y]) => circle(x, y, 3.4, { fill: 'accent' })),
      ],
    },
    {
      slug: 'scallop-ring',
      name: '花邊圓框',
      usage: ['date-mark', 'layout'],
      shapes: [
        ...Array.from({ length: 20 }, (_, i) => circle(...polar(50, 50, 39, i * 18), 6.5, { fill: 'soft' })),
        circle(50, 50, 38, { stroke: 'primary', width: 1.6 }),
        circle(50, 50, 33, { stroke: 'secondary', width: 0.9 }),
      ],
    },
    {
      slug: 'ribbon',
      name: '緞帶橫幅',
      size: [160, 60],
      also: ['seasonal'],
      shapes: [
        polygon([[4, 20], [34, 20], [34, 52], [4, 52], [15, 36]], { fill: 'secondary' }),
        polygon([[156, 20], [126, 20], [126, 52], [156, 52], [145, 36]], { fill: 'secondary' }),
        polygon([[24, 44], [34, 44], [34, 52]], { fill: 'ink' }),
        polygon([[136, 44], [126, 44], [126, 52]], { fill: 'ink' }),
        box(24, 8, 112, 36, 3, { fill: 'primary' }),
        line([[30, 13], [130, 13]], { stroke: 'soft', width: 1.2 }),
        line([[30, 39], [130, 39]], { stroke: 'soft', width: 1.2 }),
      ],
    },
    {
      slug: 'divider',
      name: '愛心分隔線',
      size: [160, 30],
      shapes: [
        curve([6, 15], [36, 3], [66, 15], { stroke: 'secondary', width: 1.8 }),
        curve([154, 15], [124, 3], [94, 15], { stroke: 'secondary', width: 1.8 }),
        heart(80, 15, 8, { fill: 'primary' }),
        circle(68, 15, 2.4, { fill: 'accent' }),
        circle(92, 15, 2.4, { fill: 'accent' }),
        circle(6, 15, 2, { fill: 'secondary' }),
        circle(154, 15, 2, { fill: 'secondary' }),
      ],
    },
    {
      slug: 'corner-scroll',
      name: '捲葉轉角',
      shapes: [
        path('M6 94L6 22Q6 6 22 6L94 6', { stroke: 'secondary', width: 2.6 }),
        path('M15 70L15 27Q15 15 27 15L70 15', { stroke: 'primary', width: 1.3 }),
        path('M24 40C24 24 46 22 46 34C46 44 32 44 33 36', { stroke: 'accent', width: 2 }),
        path('M40 24C24 24 22 46 34 46C44 46 44 32 36 33', { stroke: 'accent', width: 2 }),
        circle(79, 15, 2.8, { fill: 'primary' }),
        circle(15, 79, 2.8, { fill: 'primary' }),
      ],
    },
    {
      slug: 'geometric',
      name: '幾何菱形',
      usage: ['date-mark', 'layout'],
      shapes: [
        polygon([[50, 5], [95, 50], [50, 95], [5, 50]], { stroke: 'secondary', width: 2 }),
        polygon([[50, 17], [83, 50], [50, 83], [17, 50]], { fill: 'soft' }),
        polygon([[50, 31], [69, 50], [50, 69], [31, 50]], { stroke: 'accent', width: 2 }),
        circle(50, 50, 6, { fill: 'primary' }),
      ],
    },
    {
      slug: 'burst',
      name: '放射光芒',
      usage: ['date-mark', 'layout'],
      shapes: [star(50, 50, 46, 35, 16, { fill: 'accent' }), circle(50, 50, 31, { fill: 'soft' }), circle(50, 50, 26, { stroke: 'secondary', width: 1.2 })],
    },
  ],
)
