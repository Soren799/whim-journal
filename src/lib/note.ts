import type { Note } from '@/types'

/** 一篇笔记的全部可读文本：笔记取正文，日记把所有记录拼起来。 */
export function noteText(note: Note): string {
  return note.kind === 'diary' ? note.entries.map(entry => entry.text).join('\n') : note.content
}

/** 列表里的一句话摘要 */
export function noteExcerpt(note: Note, limit = 88): string {
  const flat = noteText(note).replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
}
