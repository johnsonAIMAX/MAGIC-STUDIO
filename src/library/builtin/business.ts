/* Functional icons for bookings and shop business: even bold strokes, two quiet colours. */
import { circle, curve, line, path, polygon } from '../../calendar/artwork/shapes.ts'
import { box, collection } from './helpers.ts'

const stroke = { stroke: 'ink', width: 5.5 } as const

export const BUSINESS = collection(
  'business',
  { primary: '#80616f', secondary: '#a97883', accent: '#c58f98', soft: '#eddcde', ink: '#55434d' },
  ['date-mark'],
  [
    {
      slug: 'booked',
      name: '預約確認',
      shapes: [
        box(13, 19, 74, 68, 11, { fill: 'soft' }),
        box(13, 19, 74, 68, 11, stroke),
        line([[13, 40], [87, 40]], stroke),
        line([[32, 10], [32, 27]], stroke),
        line([[68, 10], [68, 27]], stroke),
        line([[34, 62], [46, 74], [68, 52]], { stroke: 'primary', width: 7 }),
      ],
    },
    {
      slug: 'hours',
      name: '營業時間',
      shapes: [circle(50, 50, 39, { fill: 'soft' }), circle(50, 50, 39, stroke), line([[50, 26], [50, 51], [68, 61]], { stroke: 'primary', width: 7 })],
    },
    {
      slug: 'phone',
      name: '電話預約',
      shapes: [
        path('M30 12Q20 14 15 23Q10 34 27 58Q46 82 68 88Q79 90 87 80Q91 74 85 69L70 59Q65 57 61 61L56 67Q43 60 33 44L39 38Q43 34 41 29L36 15Q34 11 30 12Z', { fill: 'soft' }),
        path('M30 12Q20 14 15 23Q10 34 27 58Q46 82 68 88Q79 90 87 80Q91 74 85 69L70 59Q65 57 61 61L56 67Q43 60 33 44L39 38Q43 34 41 29L36 15Q34 11 30 12Z', stroke),
        curve([57, 14], [84, 17], [86, 44], { stroke: 'accent', width: 5.5 }),
        curve([57, 28], [71, 30], [72, 44], { stroke: 'accent', width: 5.5 }),
      ],
    },
    {
      slug: 'message',
      name: '訊息諮詢',
      shapes: [
        path('M22 17L78 17Q90 17 90 29L90 60Q90 72 78 72L45 72L25 87L27 72L22 72Q10 72 10 60L10 29Q10 17 22 17Z', { fill: 'soft' }),
        path('M22 17L78 17Q90 17 90 29L90 60Q90 72 78 72L45 72L25 87L27 72L22 72Q10 72 10 60L10 29Q10 17 22 17Z', stroke),
        circle(32, 45, 5, { fill: 'primary' }),
        circle(50, 45, 5, { fill: 'primary' }),
        circle(68, 45, 5, { fill: 'primary' }),
      ],
    },
    {
      slug: 'reminder',
      name: '提醒通知',
      shapes: [
        path('M24 68Q29 62 29 47Q30 23 50 23Q70 23 71 47Q71 62 76 68Q79 73 73 73L27 73Q21 73 24 68Z', { fill: 'soft' }),
        path('M24 68Q29 62 29 47Q30 23 50 23Q70 23 71 47Q71 62 76 68Q79 73 73 73L27 73Q21 73 24 68Z', stroke),
        line([[50, 12], [50, 22]], stroke),
        curve([41, 83], [50, 93], [59, 83], stroke),
        circle(74, 27, 10, { fill: 'accent' }),
      ],
    },
    {
      slug: 'price',
      name: '價格標籤',
      shapes: [
        polygon([[13, 13], [49, 13], [88, 52], [52, 88], [13, 49]], { fill: 'soft' }),
        polygon([[13, 13], [49, 13], [88, 52], [52, 88], [13, 49]], stroke),
        circle(30, 30, 6, { stroke: 'primary', width: 4.5 }),
        line([[45, 59], [59, 45]], { stroke: 'accent', width: 5.5 }),
        line([[55, 68], [68, 55]], { stroke: 'accent', width: 5.5 }),
      ],
    },
  ],
)
