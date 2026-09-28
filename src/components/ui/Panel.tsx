import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** 通用卡片：轻玻璃、细边框、柔和阴影（见 index.css .card）。 */
export function Panel({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('card rounded-3xl', className)} {...rest}>
      {children}
    </div>
  )
}

/** 带标题的区块外壳，统一二级页面里每个区块的间距与语气。 */
export function Section({
  title,
  hint,
  action,
  className,
  bodyClassName,
  children,
}: {
  title: string
  hint?: string
  action?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <section className={cn('space-y-4', className)}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-medium text-mist-100">{title}</h2>
          {hint && <p className="text-sm text-mist-500">{hint}</p>}
        </div>
        {action}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}

/** 页面级标题栏，二级页面统一使用。 */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        {eyebrow && (
          <p className="text-xs font-medium tracking-[0.18em] text-brand-400 uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-medium text-mist-100 sm:text-3xl">{title}</h1>
        {description && <p className="max-w-2xl text-sm text-mist-500">{description}</p>}
      </div>
      {action}
    </header>
  )
}
