/**
 * notes / user_settings 两张表的读写。
 *
 * 全部走 supabase-js + RLS：客户端拿的永远是 anon key，
 * 数据库上 `auth.uid() = user_id` 的策略保证每个人只能碰自己的行
 * （见 supabase/migrations/0001_init.sql）。
 *
 * 这里没有任何本地缓存 —— 每个页面进页面时查一次，改动直接写回。
 * 断网时会看到一行错误提示，而不是假装保存成功。
 */
import { supabase, supabaseConfigError } from '@/lib/supabase'
import { dateKey } from '@/lib/format'
import type { DiaryEntry, Note, Settings, TextNote, DiaryNote } from '@/types'

/** 没有配 Supabase 时不要发请求，直接给出可读的错误 */
function assertConfigured(): void {
  if (supabaseConfigError) throw new Error(supabaseConfigError)
}

/**
 * 写日记时发现别的设备抢先写过同一行。
 * 界面据此提示「刷新后再试」，而不是「再点一次」—— 重试会拿本地的旧数组
 * 把别人的记录覆盖掉。
 */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConflictError'
  }
}

/** notes 表的一行（对应 0001_init.sql 的列） */
interface NoteRow {
  id: string
  user_id: string
  kind: 'note' | 'diary'
  title: string
  tags: string[]
  body: string
  entry_date: string | null
  entries: DiaryEntry[]
  created_at: string
  updated_at: string
}

function rowToNote(row: NoteRow): Note {
  if (row.kind === 'diary') {
    const diary: DiaryNote = {
      id: row.id,
      kind: 'diary',
      title: row.title,
      tags: row.tags,
      // entry_date 是 date 类型，PostgREST 返回 'YYYY-MM-DD'
      date: row.entry_date ?? dateKey(new Date()),
      entries: Array.isArray(row.entries) ? row.entries : [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      synced: true,
    }
    return diary
  }
  const note: TextNote = {
    id: row.id,
    kind: 'note',
    title: row.title,
    tags: row.tags,
    content: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    synced: true,
  }
  return note
}

/** 当前用户的全部笔记与日记（按 updated_at 倒序，与列表页的排序一致） */
export async function fetchNotes(): Promise<Note[]> {
  assertConfigured()
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) throw new Error(error.message)
  return ((data ?? []) as NoteRow[]).map(rowToNote)
}

/** 单篇（笔记详情页用）。找不到返回 null。 */
export async function fetchNote(id: string): Promise<Note | null> {
  assertConfigured()
  const { data, error } = await supabase.from('notes').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? rowToNote(data as NoteRow) : null
}

/** 某一天的日记（没有就返回 null，不创建行） */
export async function fetchDiary(date: string): Promise<DiaryNote | null> {
  assertConfigured()
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .eq('kind', 'diary')
    .eq('entry_date', date)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? (rowToNote(data) as DiaryNote) : null
}

/** 新建一篇笔记 */
export async function createNote(input: { title: string; content: string }): Promise<TextNote> {
  assertConfigured()
  const { data, error } = await supabase
    .from('notes')
    .insert({ kind: 'note', title: input.title, body: input.content })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return rowToNote(data as NoteRow) as TextNote
}

/** 更新笔记的标题 / 正文 */
export async function updateNote(
  id: string,
  patch: { title?: string; content?: string },
): Promise<void> {
  assertConfigured()
  const values: Record<string, unknown> = {}
  if (patch.title !== undefined) values.title = patch.title
  if (patch.content !== undefined) values.body = patch.content
  if (Object.keys(values).length === 0) return
  // update 命中 0 行时 PostgREST 不报错 —— 那意味着这一行已经不存在
  // （多半是在别的设备上被删了）。不查行数的话界面会显示「已保存」，
  // 刷新后内容却没了。
  const { data, error } = await supabase
    .from('notes')
    .update(values)
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('这篇笔记已不存在（可能在别的设备上被删除），保存没有生效。')
}

/**
 * 某一天的日记：存在就更新 entries，不存在就建一行（一天一行由唯一索引保证）。
 *
 * 两处并发防护：
 *   · 更新带乐观锁（eq updated_at）—— 另一台设备在这期间写过就命中 0 行，
 *     抛 ConflictError 明确报错，绝不整份覆盖别人的记录；
 *   · 两台设备同时建同一天的日记，只有一个 insert 能成功，另一个撞唯一索引
 *     （23505）后按 id 把两边的记录合并再写。
 */
export async function saveDiary(date: string, entries: DiaryEntry[]): Promise<DiaryNote> {
  assertConfigured()
  const existing = await fetchDiary(date)
  if (existing) return updateDiaryEntries(existing, entries)

  const { data, error } = await supabase
    .from('notes')
    .insert({ kind: 'diary', entry_date: date, entries })
    .select('*')
    .single()
  if (!error) return rowToNote(data as NoteRow) as DiaryNote

  if (error.code === '23505') {
    const winner = await fetchDiary(date)
    if (winner) {
      // 两台设备各写各的：把两边按 id 合并，谁都不丢
      const seen = new Set(winner.entries.map(item => item.id))
      const merged = [...winner.entries, ...entries.filter(item => !seen.has(item.id))]
      return updateDiaryEntries(winner, merged)
    }
  }
  throw new Error(error.message)
}

/** 带乐观锁地写回某一天的 entries；被人抢先写过就抛 ConflictError */
async function updateDiaryEntries(
  existing: DiaryNote,
  entries: DiaryEntry[],
): Promise<DiaryNote> {
  const { data, error } = await supabase
    .from('notes')
    .update({ entries })
    .eq('id', existing.id)
    .eq('updated_at', existing.updatedAt)
    .select('id')
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) {
    throw new ConflictError(
      '这一天的日记刚在别的设备上被改过，为避免覆盖没有保存。刷新页面后再写这一笔。',
    )
  }
  return { ...existing, entries, updatedAt: new Date().toISOString() }
}

/** 删除一条笔记或一天的日记 */
export async function deleteNote(id: string): Promise<void> {
  assertConfigured()
  const { error } = await supabase.from('notes').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/**
 * 清空当前用户的**全部**笔记与日记（笔记和日记都在 notes 表里）。
 * RLS 的 delete 策略保证只能删到自己的行。返回删掉了几条。
 */
export async function clearAllContent(): Promise<number> {
  assertConfigured()
  const { data, error } = await supabase.from('notes').delete().select('id')
  if (error) throw new Error(error.message)
  return (data ?? []).length
}

// ------------------------------------------------------------------ 设置

/** settings 表的一行（对应 0001_init.sql 的列） */
interface SettingsRow {
  user_id: string
  provider_id: string
  base_url: string
  api_key: string
  model: string
  temperature: number
  direct_request: boolean
  updated_at: string
}

function rowToSettings(row: SettingsRow): Settings {
  return {
    providerId: row.provider_id,
    baseUrl: row.base_url,
    apiKey: row.api_key,
    model: row.model,
    temperature: Number(row.temperature),
    directRequest: row.direct_request,
  }
}

/**
 * 读设置。第一次进设置页时表里还没有这一行 ——
 * 这不是错误，返回 null，由页面用默认值并顺手 upsert 一条。
 */
export async function fetchSettings(): Promise<Settings | null> {
  assertConfigured()
  const { data, error } = await supabase.from('user_settings').select('*').maybeSingle()
  if (error) throw new Error(error.message)
  return data ? rowToSettings(data as SettingsRow) : null
}

/** 写设置（没有行就插入，有就更新） */
export async function saveSettings(settings: Settings): Promise<void> {
  assertConfigured()
  const row = {
    provider_id: settings.providerId,
    base_url: settings.baseUrl,
    api_key: settings.apiKey,
    model: settings.model,
    temperature: settings.temperature,
    direct_request: settings.directRequest,
  }
  const { error } = await supabase.from('user_settings').upsert(row)
  if (error) throw new Error(error.message)
}
