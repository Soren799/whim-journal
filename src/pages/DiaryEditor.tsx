import { useEffect, useState } from 'react'
import { Check, Clock, FileText, Loader2, Pencil, Plus, Send, Sparkles, Trash2 } from 'lucide-react'
import { useParams } from 'react-router-dom'
import type { DiaryEntry, Mood } from '@/types'
import { LoadError, Loading } from '@/components/AsyncStates'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, TextArea } from '@/components/ui/Input'
import { MoodPicker, MoodTag } from '@/components/ui/MoodPicker'
import { askAboutDay, reviewDiaryDay } from '@/lib/ai'
import { formatClock, formatDiaryDate, todayKey } from '@/lib/format'
import { fetchDiary, saveDiary, ConflictError } from '@/lib/store'
import { useAsync } from '@/lib/useAsync'

/**
 * 日记详情 —— 一天一篇，正文由多条「带时刻 + 心情」的记录组成。
 * 进页面就带好当前时刻；已经记下的每一条都能改（文字和心情都能改），也能单独删。
 *
 * 数据落在 supabase 的 notes 表（kind='diary'，一天一行，由唯一索引保证）。
 * 每次增删改都把整份 entries 写回去 —— 一天的记录量很小，
 * 整写比逐条对账简单、也不会出现「改了一半」的中间态。
 *
 * 记录列表同样用「draft ?? 查回来的值」派生：没动过就是数据库里的，
 * 动过一次之后以本地这份为准，写成功才更新它。
 */
export default function DiaryEditor() {
  const { date } = useParams()
  const day = !date || date === 'today' ? todayKey() : date

  const { data, error, loading, reload } = useAsync(() => fetchDiary(day), [day])

  /** 用户改动后的整份记录；null = 还没动过 */
  const [draft, setDraft] = useState<DiaryEntry[] | null>(null)
  const entries = draft ?? data?.entries ?? []

  const [text, setText] = useState('')
  const [mood, setMood] = useState<Mood | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  /** true = 撞上了别的设备的更新（这种错误不能重试，提示去刷新） */
  const [saveConflict, setSaveConflict] = useState(false)

  /** 正在行内编辑的那一条 —— 文字与心情都能改 */
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingText, setEditingText] = useState('')
  const [editingMood, setEditingMood] = useState<Mood | undefined>(undefined)

  /** 等待二次确认删除的那一条 */
  const [pendingDelete, setPendingDelete] = useState<DiaryEntry | null>(null)

  /**
   * AI 解读。刻意**不缓存** —— 每点一次都重新生成，
   * 这样改完记录再解读拿到的是最新的一天。调用量很低，没必要为它加一张表。
   *
   * 结果里带着 `day`：在 `/app/diary/2026-09-28` 和 `/app/diary/2026-09-27`
   * 之间切换时组件不会重新挂载，靠这个字段把上一天的结果过滤掉。
   */
  const [review, setReview] = useState<{ day: string; text: string } | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)

  /** 围绕这一天继续提问 */
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState<string | null>(null)
  const [qaList, setQaList] = useState<
    { id: string; day: string; question: string; answer: string }[]
  >([])

  /** 只展示属于「当前这一天」的解读和问答 */
  const currentReview = review && review.day === day ? review.text : null
  const currentQa = qaList.filter(item => item.day === day)

  /** 只用来让「现在 HH:mm」跟着走，不触发任何刷新。 */
  const [now, setNow] = useState(() => new Date().toISOString())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date().toISOString()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  /** 把整份 entries 写回数据库；成功后闪一下「已保存」，失败保留原文并报错。 */
  const persist = async (next: DiaryEntry[]): Promise<boolean> => {
    setSaving(true)
    setSaveError(null)
    setSaveConflict(false)
    try {
      await saveDiary(day, next)
      setDraft(next)
      setSavedAt(new Date().toISOString())
      window.setTimeout(() => setSavedAt(null), 2400)
      return true
    } catch (err) {
      if (err instanceof ConflictError) {
        // 别的设备抢先写过：这一版**不能**重试 —— 重试会拿本地旧数组覆盖别人的记录
        setSaveConflict(true)
        setSaveError(err.message)
      } else {
        setSaveError(err instanceof Error ? err.message : '保存失败，请稍后再试')
      }
      return false
    } finally {
      setSaving(false)
    }
  }

  const addEntry = async () => {
    const value = text.trim()
    if (!value || saving) return

    const entryMood = mood
    const next: DiaryEntry[] = [
      ...entries,
      { id: `e-${Date.now()}`, time: new Date().toISOString(), text: value, mood: entryMood },
    ]

    setText('')
    setMood(undefined)
    const ok = await persist(next)
    if (!ok) {
      // 写失败就把刚输入的放回去，别让人重打一遍
      setText(value)
      setMood(entryMood)
    }
  }

  const startEdit = (entry: DiaryEntry) => {
    setEditingId(entry.id)
    setEditingText(entry.text)
    setEditingMood(entry.mood)
  }

  const commitEdit = async () => {
    if (!editingId) return
    const value = editingText.trim()
    if (!value) return

    const next = entries.map(item =>
      item.id === editingId ? { ...item, text: value, mood: editingMood } : item,
    )
    if (await persist(next)) setEditingId(null)
  }

  const removeEntry = async (entryId: string) => {
    const next = entries.filter(item => item.id !== entryId)
    await persist(next)
    setPendingDelete(null)
  }

  /** 让 Edge Function 去调模型，把这一天读一遍 */
  const runReview = async () => {
    if (reviewing) return
    if (entries.length === 0) {
      setReviewError('这一天还没有记录，先写一条再来')
      return
    }

    setReviewing(true)
    setReviewError(null)
    try {
      const result = await reviewDiaryDay(day, entries)
      setReview({ day, text: result.text })
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : '解读失败，请稍后再试')
    } finally {
      setReviewing(false)
    }
  }

  /** 围绕这一天的记录问一个问题 */
  const askQuestion = async () => {
    const value = question.trim()
    if (!value || asking) return
    if (entries.length === 0) {
      setAskError('这一天还没有记录，先写一条再来')
      return
    }

    setAsking(true)
    setAskError(null)
    setQuestion('')
    try {
      const answer = await askAboutDay(day, entries, value)
      setQaList(prev => [...prev, { id: `q-${Date.now()}`, day, question: value, answer }])
    } catch (err) {
      setAskError(err instanceof Error ? err.message : '提问失败，请稍后再试')
      // 失败就把问题放回输入框，别让人重打一遍
      setQuestion(value)
    } finally {
      setAsking(false)
    }
  }

  if (loading) return <Loading label="正在打开这一天…" />
  if (error) return <LoadError message={error} onRetry={reload} />

  // entries 是 jsonb，正常流程写不出脏数据，但直接调 API 可能写进去 —— 兜底转字符串
  const deletingText = String(pendingDelete?.text ?? '')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {saving ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-mist-500">
            <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
            保存中…
          </span>
        ) : (
          savedAt && (
            <span className="inline-flex items-center gap-1.5 text-xs text-brand-400">
              <Check className="size-3.5" strokeWidth={1.5} />
              已保存
            </span>
          )
        )}
      </div>

      <h1 className="text-2xl font-medium tracking-[-0.02em] text-mist-100 sm:text-3xl">
        {formatDiaryDate(day)}
      </h1>

      {saveError && (
        <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          {saveError}
          {!saveConflict && '（内容还留在页面上，可以再点一次）'}
        </p>
      )}

      {/* 写入区 */}
      <section className="card space-y-4 rounded-3xl p-5 sm:p-6">
        <span className="flex items-center gap-2 text-sm font-medium text-mist-200">
          <Clock className="size-4 text-brand-400" strokeWidth={1.5} />
          现在 {formatClock(now)}
        </span>

        <TextArea
          value={text}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              void addEntry()
            }
          }}
          placeholder="想到什么写什么…"
          aria-label="日记内容"
          className="min-h-[130px]"
        />

        <MoodPicker value={mood} onChange={setMood} />

        <div className="flex justify-end">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            onClick={addEntry}
            disabled={!text.trim() || saving}
          >
            <Plus className="size-4.5" strokeWidth={2} />
            记下这一笔
          </Button>
        </div>
      </section>

      {/* 时间线：从早到晚。手机上时间一行置顶、正文通栏；sm 起回到左时间列 */}
      {entries.length === 0 ? (
        <EmptyState icon={FileText} title="这一天还没有记录" />
      ) : (
        <div className="card rounded-3xl p-5 sm:p-6">
          <ol className="space-y-6">
            {entries.map(item => (
              <li key={item.id} className="flex flex-col gap-2 sm:flex-row sm:gap-4">
                <span className="shrink-0 font-mono text-xs text-mist-600 tabular-nums sm:w-11 sm:pt-0.5">
                  {formatClock(item.time)}
                </span>

                <div className="min-w-0 flex-1">
                  {editingId === item.id ? (
                    /* 编辑态：文字与心情都能改 */
                    <div className="space-y-3 border-l border-line pl-4">
                      <TextArea
                        autoFocus
                        value={editingText}
                        onChange={event => setEditingText(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                            event.preventDefault()
                            void commitEdit()
                          }
                          if (event.key === 'Escape') {
                            event.preventDefault()
                            setEditingId(null)
                          }
                        }}
                        aria-label="编辑这条记录"
                        className="min-h-[92px] text-sm leading-[1.8]"
                      />

                      <MoodPicker value={editingMood} onChange={setEditingMood} />

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={commitEdit}
                          disabled={!editingText.trim() || saving}
                        >
                          保存
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                          取消
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* 只读态：竖线只跟着正文，操作行靠间距分开，避免两条线看混 */
                    <div className="flex flex-col gap-3">
                      <p className="text-sm leading-[1.8] text-mist-200 whitespace-pre-wrap border-l border-line pl-4">
                        {item.text}
                      </p>

                      <div className="flex items-center gap-3 pl-4">
                        <MoodTag mood={item.mood} />

                        <div className="ml-auto flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            aria-label="编辑这条记录"
                            title="编辑"
                            className="relative rounded-lg p-2 text-mist-700 transition-colors after:absolute after:-inset-2 after:content-[''] hover:bg-white/[0.03] hover:text-mist-300"
                          >
                            <Pencil className="size-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label="删除这条记录"
                            title="删除"
                            className="relative rounded-lg p-2 text-mist-700 transition-colors after:absolute after:-inset-2 after:content-[''] hover:bg-white/[0.03] hover:text-mist-300"
                          >
                            <Trash2 className="size-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* AI 解读：把一整天的记录交给模型，给一段回顾 */}
      {entries.length > 0 && (
        <section className="card space-y-4 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-medium text-mist-200">
              <Sparkles className="size-4 text-brand-400" strokeWidth={1.5} />
              AI 解读
            </span>
            <Button size="sm" variant="ghost" onClick={runReview} disabled={reviewing}>
              {reviewing ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <Sparkles className="size-4" strokeWidth={1.5} />
              )}
              {reviewing ? '解读中…' : review ? '重新解读' : '解读这一天'}
            </Button>
          </div>

          {reviewError && (
            <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-red-300">
              {reviewError}
            </p>
          )}

          {currentReview ? (
            <p className="border-l border-brand-500/30 pl-4 text-sm leading-[1.9] whitespace-pre-wrap text-mist-200">
              {currentReview}
            </p>
          ) : (
            !reviewError && (
              <p className="text-xs leading-relaxed text-mist-600">
                让模型把这一天的记录读一遍，给一段回顾。
                用的是「设置」页里你自己填的那个模型 —— 没配过的话先去配一下。
              </p>
            )
          )}

          {/* 提问：围绕这一天接着问 */}
          <div className="space-y-3 border-t border-line pt-4">
            <form
              className="flex items-center gap-2"
              onSubmit={event => {
                event.preventDefault()
                void askQuestion()
              }}
            >
              <Input
                value={question}
                onChange={event => {
                  setQuestion(event.target.value)
                  if (askError) setAskError(null)
                }}
                placeholder="围绕这一天问点什么…"
                aria-label="向 AI 提问"
                className="h-11 flex-1"
              />
              <Button
                type="submit"
                size="sm"
                className="h-11 shrink-0"
                disabled={!question.trim() || asking}
              >
                {asking ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Send className="size-4" strokeWidth={1.5} />
                )}
                问
              </Button>
            </form>

            {askError && (
              <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-red-300">
                {askError}
              </p>
            )}

            {currentQa.map(item => (
              <div key={item.id} className="space-y-2">
                <p className="text-xs text-mist-500">{item.question}</p>
                <p className="border-l border-brand-500/30 pl-4 text-sm leading-[1.9] whitespace-pre-wrap text-mist-200">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="删除这条记录？"
        description={
          pendingDelete
            ? `「${deletingText.slice(0, 24)}${deletingText.length > 24 ? '…' : ''}」会被移除。`
            : undefined
        }
        busy={saving}
        onConfirm={() => {
          if (pendingDelete) void removeEntry(pendingDelete.id)
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
