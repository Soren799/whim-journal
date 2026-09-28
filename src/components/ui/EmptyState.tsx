import type { ComponentType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** 空状态 / 提示占位。第一阶段大量使用，避免空白页面。 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string }>
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line px-6 py-14 text-center',
        className,
      )}
    >
      {Icon && (
        <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-hull-lift/60 text-brand-300">
          <Icon className="size-5" />
        </span>
      )}
      <p className="text-base font-medium text-mist-100">{title}</p>
      {description && <p className="max-w-md text-sm text-mist-500">{description}</p>}
      {action}
    </div>
  )
}
