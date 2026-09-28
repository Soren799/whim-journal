export type Mood = 'great' | 'good' | 'ok' | 'low' | 'bad'

/** 日记里的一条记录 —— 一天可以有很多条，每条自带时刻。 */
export interface DiaryEntry {
  id: string
  /** ISO 时间戳，记录生成的那一刻 */
  time: string
  text: string
  mood?: Mood
}

interface NoteBase {
  id: string
  title: string
  tags: string[]
  createdAt: string
  updatedAt: string
  /** 本地是否已同步（假状态，仅用于界面展示） */
  synced: boolean
}

/** 普通笔记：一段纯文本，没有任何格式标记。 */
export interface TextNote extends NoteBase {
  kind: 'note'
  content: string
}

/** 日记：一天一篇，正文由多条带时间戳的记录组成。 */
export interface DiaryNote extends NoteBase {
  kind: 'diary'
  /** 'YYYY-MM-DD' */
  date: string
  entries: DiaryEntry[]
}

export type Note = TextNote | DiaryNote

/** 兼容 OpenAI 协议的服务商预设 */
export interface ProviderPreset {
  id: string
  label: string
  baseUrl: string
  models: string[]
  note: string
}

export interface Settings {
  providerId: string
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  /** 是否把请求直接发往服务商（假开关，第一阶段不发任何请求） */
  directRequest: boolean
}
