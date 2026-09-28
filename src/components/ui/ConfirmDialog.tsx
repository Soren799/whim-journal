import { useEffect } from 'react'

/** 危险操作的二次确认。删除确认按钮用红色，和站点唯一的那抹暗紫区分开。 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '删除',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  /** 删除请求进行中：确认按钮禁用，避免重复提交 */
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="取消"
        onClick={onCancel}
        className="absolute inset-0 cursor-default bg-void/75 backdrop-blur-sm"
      />

      <div className="card relative w-full max-w-sm rounded-3xl p-6">
        <h2 className="text-base font-medium text-mist-100">{title}</h2>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-mist-500">{description}</p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-line px-4 py-2 text-sm text-mist-300 transition-colors hover:border-line-strong hover:text-mist-100"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            autoFocus
            disabled={busy}
            className="rounded-full bg-red-500/90 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? '删除中…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
