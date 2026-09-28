import BrandMark from '@/components/BrandMark'

/** 统一的加载占位（与路由级 fallback 同一样式）。 */
export function Loading({ label = '正在加载…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3">
      <BrandMark size={24} />
      <span className="text-sm text-mist-600">{label}</span>
    </div>
  )
}

/**
 * 统一的错误提示：一行说明 + 重试按钮。
 * 数据读不到时**不要**退回假数据 —— 宁可明确报错，也别让人以为写进去了。
 */
export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-red-400/20 bg-red-500/[0.06] px-6 py-12 text-center">
      <p className="text-sm text-red-300">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-mist-300 transition-colors hover:border-brand-500/40 hover:text-mist-100"
        >
          重试
        </button>
      )}
    </div>
  )
}
