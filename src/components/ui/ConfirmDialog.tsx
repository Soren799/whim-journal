import { useEffect } from 'react'

/**
 * 危险操作的二次确认。删除确认按钮用红色，和站点唯一的那抹暗紫区分开。
 * 手机上贴底弹出（动作面板，离拇指近），sm 起回到屏幕居中的弹窗。
 */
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
      className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center sm:p-6"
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

      <div className="card relative w-full max-w-sm animate-[sheet-in_320ms_cubic-bezier(.22,1,.36,1)_both] rounded-3xl p-6">
        <h2 className="text-base font-medium text-mist-100">{title}</h2>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-mist-500">{description}</p>
        )}

        {/* 两个等宽按钮：贴底的面板上小按钮不好按，桌面端看起来也更稳 */}
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-line py-2.5 text-sm text-mist-300 transition-colors hover:border-line-strong hover:text-mist-100"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            autoFocus
            disabled={busy}
            className="flex-1 rounded-full bg-red-500/90 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? '删除中…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
