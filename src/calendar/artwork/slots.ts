/*
 * Illustrations for the decoration slots, drawn on a 100 × 100 square. All are original, made for
 * MAGIC STUDIO.
 */
import { circle, curve, ellipse, leaf, line, path, polygon, type Point, type Shape } from './shapes.ts'

const rose: Shape[] = [
  curve([50, 62], [46, 80], [52, 96], { stroke: 'ink', width: 2 }),
  leaf([49, 80], [18, 68], 13, { fill: 'accent' }),
  leaf([50, 86], [82, 72], 13, { fill: 'accent' }),
  circle(50, 38, 31, { fill: 'soft' }),
  ellipse(40, 42, 17, 22, { fill: 'primary', opacity: 0.75 }, -28),
  ellipse(60, 42, 17, 22, { fill: 'primary', opacity: 0.75 }, 28),
  circle(50, 35, 17, { fill: 'primary' }),
  curve([40, 34], [50, 16], [62, 32], { stroke: 'secondary', width: 2.4 }),
  curve([43, 39], [52, 52], [60, 38], { stroke: 'secondary', width: 2.4 }),
  curve([46, 33], [52, 25], [55, 35], { stroke: 'secondary', width: 2.4 }),
]

const sprig: Shape[] = [
  curve([18, 94], [40, 56], [74, 12], { stroke: 'ink', width: 2 }),
  leaf([26, 80], [4, 64], 11, { fill: 'accent' }),
  leaf([30, 74], [58, 82], 11, { fill: 'accent', opacity: 0.8 }),
  leaf([40, 57], [16, 38], 11, { fill: 'accent', opacity: 0.8 }),
  leaf([45, 50], [76, 54], 11, { fill: 'accent' }),
  leaf([58, 32], [40, 10], 10, { fill: 'accent' }),
  leaf([74, 12], [95, 5], 7, { fill: 'accent', opacity: 0.8 }),
  circle(79, 32, 6, { fill: 'primary' }),
  circle(88, 23, 4.5, { fill: 'secondary' }),
  circle(90, 39, 4, { fill: 'primary' }),
  curve([66, 22], [72, 30], [79, 32], { stroke: 'ink', width: 1.2 }),
]

const face = (x: number, y: number): Shape[] => [
  circle(x - 9, y, 2.6, { fill: 'ink' }),
  circle(x + 9, y, 2.6, { fill: 'ink' }),
  curve([x - 4.5, y + 4], [x, y + 9.5], [x + 4.5, y + 4], { stroke: 'ink', width: 2 }),
  ellipse(x - 16, y + 6, 4.5, 2.6, { fill: 'primary', opacity: 0.65 }),
  ellipse(x + 16, y + 6, 4.5, 2.6, { fill: 'primary', opacity: 0.65 }),
]

const cupcake: Shape[] = [
  polygon([[22, 56], [78, 56], [69, 95], [31, 95]], { fill: 'secondary' }),
  line([[36, 60], [40, 92]], { stroke: 'soft', width: 2.5 }),
  line([[50, 60], [50, 92]], { stroke: 'soft', width: 2.5 }),
  line([[64, 60], [60, 92]], { stroke: 'soft', width: 2.5 }),
  circle(31, 52, 15, { fill: 'soft' }),
  circle(69, 52, 15, { fill: 'soft' }),
  circle(50, 42, 22, { fill: 'soft' }),
  ellipse(50, 56, 30, 11, { fill: 'soft' }),
  circle(50, 17, 8, { fill: 'primary' }),
  curve([51, 10], [55, 3], [63, 4], { stroke: 'ink', width: 1.8 }),
  ...face(50, 45),
  circle(32, 34, 2.2, { fill: 'accent' }),
  circle(68, 36, 2.2, { fill: 'accent' }),
  circle(58, 27, 2.2, { fill: 'accent' }),
]

const teacup: Shape[] = [
  curve([38, 28], [28, 18], [40, 6], { stroke: 'accent', width: 3 }),
  curve([56, 30], [68, 20], [56, 8], { stroke: 'accent', width: 3 }),
  path('M72 50Q94 50 90 64Q86 76 68 74', { stroke: 'secondary', width: 6 }),
  path('M18 38L78 38C78 74 66 86 48 86C30 86 18 74 18 38Z', { fill: 'soft', stroke: 'secondary', width: 2.5 }),
  ellipse(48, 91, 38, 6, { fill: 'secondary' }),
  ...face(48, 55),
]

const sun: Shape[] = [
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    const p = (r: number): Point => [42 + Math.cos(a) * r, 40 + Math.sin(a) * r]
    return line([p(27), p(36)], { stroke: 'accent', width: 3.5 })
  }),
  circle(42, 40, 21, { fill: 'accent' }),
  circle(46, 72, 13, { fill: 'soft' }),
  circle(64, 63, 18, { fill: 'soft' }),
  circle(80, 74, 12, { fill: 'soft' }),
  ellipse(63, 77, 31, 10, { fill: 'soft' }),
  curve([14, 92], [30, 86], [46, 92], { stroke: 'secondary', width: 2 }),
]

const tree = (x: number, y: number, s: number): Shape[] => [
  polygon([[x, y - s], [x + s * 0.45, y], [x - s * 0.45, y]], { fill: 'ink' }),
  line([[x, y], [x, y + s * 0.18]], { stroke: 'ink', width: 1.8 }),
]

const mountains: Shape[] = [
  circle(76, 24, 11, { fill: 'accent' }),
  polygon([[2, 84], [36, 26], [70, 84]], { fill: 'secondary' }),
  polygon([[36, 26], [46, 43], [40, 40], [35, 46], [28, 40]], { fill: 'soft' }),
  polygon([[34, 84], [66, 40], [98, 84]], { fill: 'primary' }),
  polygon([[66, 40], [74, 51], [68, 49], [63, 53], [59, 50]], { fill: 'soft' }),
  ...tree(18, 86, 18),
  ...tree(30, 88, 13),
  ...tree(84, 87, 15),
]

const arches: Shape[] = [
  path('M20 90L20 46C20 29 33 16 50 16C67 16 80 29 80 46L80 90', { stroke: 'primary', width: 1.6 }),
  path('M31 90L31 48C31 37 39 28 50 28C61 28 69 37 69 48L69 90', { stroke: 'primary', width: 1.6 }),
  circle(50, 55, 9, { fill: 'soft' }),
  line([[8, 90], [92, 90]], { stroke: 'ink', width: 1.6 }),
  circle(50, 7, 2.4, { fill: 'primary' }),
]

const diamonds: Shape[] = [
  polygon([[50, 18], [74, 50], [50, 82], [26, 50]], { stroke: 'primary', width: 1.6 }),
  polygon([[50, 34], [62, 50], [50, 66], [38, 50]], { fill: 'soft' }),
  line([[6, 50], [20, 50]], { stroke: 'ink', width: 1.6 }),
  line([[80, 50], [94, 50]], { stroke: 'ink', width: 1.6 }),
  circle(50, 8, 2.4, { fill: 'primary' }),
  circle(50, 92, 2.4, { fill: 'primary' }),
]

export const SLOT_ART = {
  'rose-bloom': { name: '乾燥玫瑰', shapes: rose },
  'leaf-sprig': { name: '枝葉與果實', shapes: sprig },
  cupcake: { name: '笑臉杯子蛋糕', shapes: cupcake },
  teacup: { name: '笑臉茶杯', shapes: teacup },
  'sun-cloud': { name: '太陽與雲', shapes: sun },
  mountains: { name: '山景', shapes: mountains },
  arches: { name: '拱形線條', shapes: arches },
  diamonds: { name: '菱形線條', shapes: diamonds },
} satisfies Record<string, { name: string; shapes: Shape[] }>
