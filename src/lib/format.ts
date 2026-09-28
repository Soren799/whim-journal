const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const

const pad = (n: number) => String(n).padStart(2, '0')

/** 'YYYY-MM-DD' */
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 今天的 'YYYY-MM-DD' */
export function todayKey(): string {
  return dateKey(new Date())
}

/** 把 'YYYY-MM-DD' 解析成本地时间的 Date（避免 new Date('2026-09-27') 被当成 UTC） */
function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

/** '2026-09-27' → '9 月 27 日 周六' */
export function formatDiaryDate(key: string): string {
  const d = parseDateKey(key)
  const today = todayKey()
  const base = `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${WEEKDAYS[d.getDay()]}`
  if (key === today) return `今天 · ${base}`
  const yesterday = dateKey(new Date(Date.now() - 86_400_000))
  if (key === yesterday) return `昨天 · ${base}`
  return `${d.getFullYear()} 年 ${base}`
}

/** 2026-09-27 14:05 */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return `${dateKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** ISO → '14:32' */
export function formatClock(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 刚刚 / 12 分钟前 / 3 小时前 / 5 天前 / 具体日期 */
export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour

  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`
  return formatDateTime(iso).slice(0, 10)
}

/** 中文书写习惯的字数：CJK 按字算，英文按词算 */
export function countWords(text: string): number {
  const cjk = text.match(/[\u4e00-\u9fa5\u3040-\u30ff]/g)?.length ?? 0
  const latin = text.match(/[A-Za-z0-9]+/g)?.length ?? 0
  return cjk + latin
}

/** 粗略阅读时长（分钟），按 350 字/分钟 */
export function readingMinutes(text: string): number {
  return Math.max(1, Math.round(countWords(text) / 350))
}
