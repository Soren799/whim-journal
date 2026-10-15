import type { Mood } from '@/types'
import { MOODS, moodOf } from '@/lib/mood'
import { cn } from '@/lib/cn'

/** 五档心情选择。再点一次已选中的项即可取消（心情不是必填）。 */
export function MoodPicker({
  value,
  onChange,
  className,
}: {
  value?: Mood
  onChange: (mood: Mood | undefined) => void
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)} role="group" aria-label="心情">
      {MOODS.map(item => {
        const active = value === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(active ? undefined : item.id)}
            aria-pressed={active}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors',
              active
                ? 'border-brand-500/40 bg-brand-500/[0.12] text-mist-100'
                : 'border-line text-mist-600 hover:border-line-strong hover:text-mist-300',
            )}
          >
            <span aria-hidden>{item.emoji}</span>
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

/** 只读展示：一条记录旁边的心情。 */
export function MoodTag({ mood, className }: { mood?: Mood; className?: string }) {
  const item = moodOf(mood)
  if (!item) return null

  return (
    <span
      className={cn('inline-flex items-center gap-1 text-xs text-mist-600', className)}
      title={item.label}
    >
      <span aria-hidden>{item.emoji}</span>
      {item.label}
    </span>
  )
}
