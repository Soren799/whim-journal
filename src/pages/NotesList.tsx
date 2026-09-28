import { useMemo, useState } from 'react'
import { FileText, NotebookPen, Plus, Search, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import GlassSurface from '@/components/reactbits/GlassSurface'
import { LoadError, Loading } from '@/components/AsyncStates'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { MoodTag } from '@/components/ui/MoodPicker'
import { Panel } from '@/components/ui/Panel'
import { cn } from '@/lib/cn'
import { countWords, formatClock, formatDiaryDate, relativeTime } from '@/lib/format'
import { noteExcerpt } from '@/lib/note'
import { deleteNote, fetchNotes } from '@/lib/store'
import { useAsync } from '@/lib/useAsync'
import type { DiaryNote, TextNote } from '@/types'

type Tab = 'note' | 'diary'

/** 等待二次确认的删除目标 */
type PendingDelete = { kind: Tab; id: string; label: string }

export default function NotesList() {
  const [tab, setTab] = useState<Tab>('diary')
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')

  /**
   * 数据来自 supabase（RLS 保证只看得到自己的）。
   * `reload` 在删除成功后调用，重新拉一次列表。
   */
  const { data, error, loading, reload } = useAsync(() => fetchNotes(), [])

  const allNotes = useMemo(
    () => (data ?? []).filter((item): item is TextNote => item.kind === 'note'),
    [data],
  )
  const allDiaries = useMemo(
    () => (data ?? []).filter((item): item is DiaryNote => item.kind === 'diary'),
    [data],
  )

  const [pending, setPending] = useState<PendingDelete | null>(null)
  const [deleting, setDeleting] = useState(false)

  const notes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allNotes
      .filter(item =>
        q === ''
          ? true
          : item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [allNotes, query])

  const diaries = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allDiaries
      .filter(item => (q === '' ? true : item.entries.some(e => e.text.toLowerCase().includes(q))))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [allDiaries, query])

  const tabs = [
    { id: 'diary' as const, label: '日记', icon: NotebookPen, count: allDiaries.length },
    { id: 'note' as const, label: '笔记', icon: FileText, count: allNotes.length },
  ]

  const confirmDelete = async () => {
    if (!pending) return
    setDeleting(true)
    try {
      await deleteNote(pending.id)
      setPending(null)
      reload()
    } catch {
      // 删除失败就留在确认框里，用户可以再试或取消
      setDeleting(false)
    }
  }

  if (loading) return <Loading label="正在同步…" />
  if (error) return <LoadError message={error} onRetry={reload} />

  return (
    <div className="space-y-5">
      {/* 顶部：左边两个模式按钮（玻璃表面 + 滑动指示器），右边搜索与新建 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-[52px] w-full sm:w-[272px]">
          <GlassSurface
            width="100%"
            height="100%"
            borderRadius={16}
            backgroundOpacity={0.03}
            distortionScale={-100}
            greenOffset={4}
            blueOffset={8}
          >
            <div className="relative flex h-full w-full">
              {/* 选中态：在两格之间平滑滑动 */}
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 w-1/2 rounded-xl bg-mist-100 shadow-[0_8px_24px_-14px_rgba(255,255,255,0.6)] transition-transform duration-[480ms] ease-[cubic-bezier(.34,1.28,.64,1)]"
                style={{ transform: `translateX(${tab === tabs[0].id ? 0 : 100}%)` }}
              />

              {tabs.map(item => {
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-pressed={active}
                    className={cn(
                      'relative z-10 inline-flex flex-1 items-center justify-center gap-2 rounded-xl text-sm transition-colors duration-300',
                      active ? 'font-medium text-void' : 'text-mist-400 hover:text-mist-100',
                    )}
                  >
                    <item.icon className="size-4" strokeWidth={active ? 2 : 1.5} />
                    {item.label}
                    <span
                      className={cn(
                        'text-xs tabular-nums',
                        active ? 'text-void/55' : 'text-mist-600',
                      )}
                    >
                      {item.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </GlassSurface>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(open => !open)}
            aria-label="搜索"
            aria-expanded={searchOpen}
            className={cn(
              'flex size-13 items-center justify-center rounded-2xl border transition-colors',
              searchOpen
                ? 'border-brand-500/35 bg-brand-500/[0.1] text-brand-300'
                : 'border-line text-mist-500 hover:border-line-strong hover:text-mist-100',
            )}
          >
            <Search className="size-4" strokeWidth={1.5} />
          </button>

          <Link to={tab === 'note' ? '/app/notes/new' : '/app/diary'}>
            <Button size="lg">
              <Plus className="size-4.5" strokeWidth={2} />
              {tab === 'note' ? '新建笔记' : '记今天的'}
            </Button>
          </Link>
        </div>
      </div>

      {/* 搜索框：点右上角的图标才展开 */}
      {searchOpen && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mist-600"
            strokeWidth={1.5}
          />
          <Input
            autoFocus
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={tab === 'note' ? '搜索标题或正文…' : '搜索日记内容…'}
            aria-label="搜索"
            className="pr-11 pl-11"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="清空搜索"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-mist-600 transition-colors hover:text-mist-200"
            >
              <X className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      )}

      {/* ------------------------------- 笔记 ------------------------------- */}
      {tab === 'note' &&
        (notes.length === 0 ? (
          <EmptyState
            icon={Search}
            title={query ? '没有匹配的笔记' : '还没有笔记'}
            description={query ? undefined : '点右上角「新建笔记」写下第一篇。'}
            action={
              query ? (
                <Button variant="ghost" size="sm" onClick={() => setQuery('')}>
                  清空搜索
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="animate-[list-in_500ms_cubic-bezier(.22,1,.36,1)] space-y-3">
            {notes.map(note => (
              <Panel key={note.id} className="overflow-hidden">
                <div className="flex items-stretch">
                  <Link to={`/app/notes/${note.id}`} className="block min-w-0 flex-1 px-6 py-5">
                    <div className="space-y-2.5">
                      <h3 className="text-base leading-snug font-medium text-mist-100">
                        {note.title || '无标题'}
                      </h3>
                      <p className="line-clamp-2 text-sm leading-relaxed text-mist-500">
                        {noteExcerpt(note)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist-600">
                        <span>{relativeTime(note.updatedAt)}</span>
                        <span>{countWords(note.content)} 字</span>
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setPending({ kind: 'note', id: note.id, label: note.title })}
                    aria-label="删除这条笔记"
                    title="删除这条笔记"
                    className="flex shrink-0 items-center border-l border-line px-5 text-mist-700 transition-colors hover:bg-white/[0.03] hover:text-mist-300"
                  >
                    <Trash2 className="size-4" strokeWidth={1.5} />
                  </button>
                </div>
              </Panel>
            ))}
          </div>
        ))}

      {/* ------------------------------- 日记 ------------------------------- */}
      {tab === 'diary' &&
        (diaries.length === 0 ? (
          <EmptyState
            icon={Search}
            title={query ? '没有匹配的记录' : '还没有日记'}
            description={query ? undefined : '一天一篇，从今天开始记。'}
            action={
              <Link to="/app/diary">
                <Button variant="ghost" size="sm">
                  记今天的
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="animate-[list-in_500ms_cubic-bezier(.22,1,.36,1)] space-y-3">
            {diaries.map(item => {
              const latest = item.entries[item.entries.length - 1]
              return (
                <Panel key={item.id} className="overflow-hidden">
                  <div className="flex items-stretch">
                    <Link to={`/app/diary/${item.date}`} className="block min-w-0 flex-1 px-6 py-5">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="text-base leading-snug font-medium text-mist-100">
                            {formatDiaryDate(item.date)}
                          </h3>
                          {latest && (
                            <div className="flex shrink-0 items-center gap-2.5 text-xs text-mist-600">
                              <span className="font-mono tabular-nums">
                                {formatClock(latest.time)}
                              </span>
                              <MoodTag mood={latest.mood} />
                            </div>
                          )}
                        </div>

                        {latest && (
                          <p className="line-clamp-2 text-sm leading-relaxed text-mist-500">
                            {latest.text}
                          </p>
                        )}

                        <p className="text-xs text-mist-600">
                          {item.entries.length} 笔记录 · 更新于 {relativeTime(item.updatedAt)}
                        </p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() =>
                        setPending({ kind: 'diary', id: item.id, label: formatDiaryDate(item.date) })
                      }
                      aria-label="删除这一天的日记"
                      title="删除这一天的日记"
                      className="flex shrink-0 items-center border-l border-line px-5 text-mist-700 transition-colors hover:bg-white/[0.03] hover:text-mist-300"
                    >
                      <Trash2 className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </Panel>
              )
            })}
          </div>
        ))}

      <ConfirmDialog
        open={pending !== null}
        title="删除这一条？"
        description={pending ? `「${pending.label}」会被移除，无法撤销。` : undefined}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
        busy={deleting}
      />
    </div>
  )
}
