import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

/* 手机上字号保持 16px：iOS 对字号小于 16px 的输入框聚焦时会强制放大整个页面 */
const FIELD_BASE =
  'w-full rounded-xl border border-line bg-white/[0.02] px-4 py-2.5 text-base text-mist-100 outline-none transition placeholder:text-mist-600 focus:border-brand-500/45 focus:bg-white/[0.03] focus:ring-2 focus:ring-brand-500/12 sm:text-sm'

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD_BASE, className)} {...rest} />
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD_BASE, 'resize-none leading-relaxed', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(FIELD_BASE, 'cursor-pointer appearance-none pr-9', className)} {...rest}>
      {children}
    </select>
  )
}

/** label + 说明 + 控件 的统一包装。 */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block space-y-2', className)}>
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-mist-200">{label}</span>
        {hint && <span className="text-xs text-mist-600">{hint}</span>}
      </span>
      {children}
    </label>
  )
}
