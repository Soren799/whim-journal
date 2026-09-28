import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** 只有两档：中性灰 与 点缀色。 */
type Tone = 'neutral' | 'brand'

const TONE: Record<Tone, string> = {
  neutral: 'border-line text-mist-500',
  brand: 'border-brand-500/30 bg-brand-500/10 text-brand-300',
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: Tone
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** 状态小圆点，默认使用点缀色。 */
export function Dot({ tone = 'brand', className }: { tone?: Tone; className?: string }) {
  return (
    <span className={cn('size-1.5 rounded-full', tone === 'brand' ? 'bg-brand-500' : 'bg-mist-600', className)} />
  )
}
