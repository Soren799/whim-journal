import { useState } from 'react'
import { ArrowLeft, Check, Loader2, Save, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import GlassSurface from '@/components/reactbits/GlassSurface'
import { LoadError, Loading } from '@/components/AsyncStates'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TextArea } from '@/components/ui/Input'
import { countWords } from '@/lib/format'
import { createNote, deleteNote, fetchNote, updateNote } from '@/lib/store'
import { useAsync } from '@/lib/useAsync'
import type { TextNote } from '@/types'

/**
 * 笔记详情 —— 纯文本，没有 Markdown、没有预览。
 *
 * 两种入口：
 *   /app/notes/new   新建：进来就是空的，第一次「保存」时插入一行，
 *                    拿到 id 后把地址换成详情页（刷新或再保存都走「更新」）
 *   /app/notes/:id   已有：进来先查这一行，之后「保存」更新它
 *
 * 表单值不另存一份 state —— `draft ?? 查回来的值` 就够了：
 * 用户没动过就显示数据库里的内容，动过一次之后以用户输入为准。
 * 保存成功后 reload() 会把这行重新查回来，两边重新对齐。
 * 断网时保存会失败并保留原文，不会假装成功。
 */
export default function NoteEditor() {
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()

  const { data, error, loading, reload } = useAsync(
    () => (isNew ? Promise.resolve(null) : fetchNote(id!)),
    [id, isNew],
  )

  const note = data && data.kind === 'note' ? (data as TextNote) : null

  /** 用户改过的值；null = 还没动过，跟着数据库走 */
  const [draftTitle, setDraftTitle] = useState<string | null>(null)
  const [draftContent, setDraftContent] = useState<string | null>(null)

  const title = draftTitle ?? note?.title ?? ''
  const content = draftContent ?? note?.content ?? ''

  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState(false)

  const dirty = note
    ? title !== note.title || content !== note.content
    : title !== '' || content !== ''

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    setSaveError(null)
    try {
      if (isNew) {
        const created = await createNote({ title, content })
        // replace：新建页不会留在历史里，返回键直接回列表
        navigate(`/app/notes/${created.id}`, { replace: true })
      } else {
        await updateNote(id!, { title, content })
        reload()
      }
      setSavedAt(new Date().toISOString())
      window.setTimeout(() => setSavedAt(null), 2400)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : '保存失败，请稍后再试')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id || isNew) return
    try {
      await deleteNote(id)
      navigate('/app/notes', { replace: true })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : '删除失败，请稍后再试')
      setPendingDelete(false)
    }
  }

  if (!isNew) {
    if (loading) return <Loading />
    if (error) return <LoadError message={error} onRetry={reload} />
    if (!note) {
      return <LoadError message="这篇笔记不存在，或者已经被删除了。" />
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-[38px]">
          <GlassSurface
            width="auto"
            height="100%"
            borderRadius={999}
            backgroundOpacity={0.04}
            distortionScale={-100}
            greenOffset={4}
            blueOffset={8}
          >
            <Link
              to="/app/notes"
              className="inline-flex items-center gap-1.5 px-3 text-sm text-mist-300 transition-colors hover:text-mist-100"
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.5} />
              返回
            </Link>
          </GlassSurface>
        </div>

        <div className="flex items-center gap-2">
          {savedAt && (
            <span className="inline-flex items-center gap-1.5 text-xs text-brand-400">
              <Check className="size-3.5" strokeWidth={1.5} />
              已保存
            </span>
          )}
          {!isNew && (
            <Button
              variant="text"
              size="sm"
              onClick={() => setPendingDelete(true)}
              title="删除这篇笔记"
            >
              <Trash2 className="size-3.5" strokeWidth={1.5} />
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={saving || !dirty}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="size-4" strokeWidth={1.5} />
            )}
            保存
          </Button>
        </div>
      </div>

      <input
        value={title}
        onChange={event => {
          setDraftTitle(event.target.value)
          if (saveError) setSaveError(null)
        }}
        placeholder="标题"
        aria-label="笔记标题"
        className="w-full bg-transparent text-2xl font-medium tracking-[-0.02em] text-mist-100 outline-none placeholder:text-mist-700 sm:text-3xl"
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-mist-600">
        {note && <Badge tone="brand">已同步</Badge>}
        {isNew && <Badge tone="neutral">新笔记</Badge>}
        <span>{countWords(content)} 字</span>
        {saveError && <span className="text-red-300">{saveError}</span>}
      </div>

      <div className="card rounded-3xl p-2">
        <TextArea
          value={content}
          onChange={event => {
            setDraftContent(event.target.value)
            if (saveError) setSaveError(null)
          }}
          spellCheck={false}
          aria-label="笔记正文"
          placeholder="想到什么写什么…"
          className="min-h-[54vh] rounded-2xl border-transparent bg-transparent px-4 py-4 text-[15px] leading-[1.85] focus:bg-transparent lg:min-h-[62vh]"
        />
      </div>

      <ConfirmDialog
        open={pendingDelete}
        title="删除这篇笔记？"
        description={`「${title || '无标题'}」会被移除，无法撤销。`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(false)}
      />
    </div>
  )
}
