import { firstName } from './profile'

type Line = (name: string) => string

/**
 * Greetings by time of day. Each period has a couple of variations; which one shows
 * changes from day to day but stays the same within a day, so it feels alive without flickering.
 */
const PERIODS: { from: number; to: number; named: Line[]; plain: string[] }[] = [
  {
    from: 5,
    to: 12,
    named: [(n) => `Good morning, ${n}.`, (n) => `Morning, ${n}.`],
    plain: ['Good morning.'],
  },
  {
    from: 12,
    to: 17,
    named: [(n) => `Good afternoon, ${n}.`, (n) => `Hey, ${n}.`],
    plain: ['Good afternoon.'],
  },
  {
    from: 17,
    to: 22,
    named: [(n) => `Good evening, ${n}.`, (n) => `Evening, ${n}.`],
    plain: ['Good evening.'],
  },
  {
    from: 22,
    to: 29, // 10pm until 5am
    named: [() => 'Hey, night owl.', (n) => `Up late, ${n}?`],
    plain: ['Hey, night owl.'],
  },
]

export function greeting(name: string, now = new Date()): string {
  const hour = now.getHours()
  const h = hour < 5 ? hour + 24 : hour
  const period = PERIODS.find((p) => h >= p.from && h < p.to) ?? PERIODS[0]
  const first = firstName(name)
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000)
  if (!first) return period.plain[dayOfYear % period.plain.length]
  return period.named[dayOfYear % period.named.length](first)
}
