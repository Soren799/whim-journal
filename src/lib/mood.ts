import type { Mood } from '@/types'

/** 五档心情，按"从好到差"排列。emoji 在前、文字在后，两者都可读。 */
export const MOODS: { id: Mood; emoji: string; label: string }[] = [
  { id: 'great', emoji: '😄', label: '很好' },
  { id: 'good', emoji: '🙂', label: '还行' },
  { id: 'ok', emoji: '😐', label: '一般' },
  { id: 'low', emoji: '😔', label: '有点低' },
  { id: 'bad', emoji: '😣', label: '不好' },
]

export function moodOf(id?: Mood) {
  return MOODS.find(item => item.id === id)
}
