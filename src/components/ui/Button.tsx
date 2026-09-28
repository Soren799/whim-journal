import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'halo' | 'ghost' | 'text'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  /** 主行动：浅色实心，hover 轻微提亮（见 index.css .btn-primary） */
  primary: 'btn-primary',
  /** 门面按钮：一圈光绕着边缘转（见 index.css .btn-halo） */
  halo: 'btn-halo',
  /** 次行动：细边框 ghost，hover 一道极淡的斜向光泽（见 index.css .btn-ghost） */
  ghost: 'btn-ghost',
  /** 纯文字按钮 */
  text: 'rounded-full text-mist-500 transition-colors hover:text-mist-100',
}

const SIZE: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3.5 text-base',
}

function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
) {
  return cn(VARIANT[variant], SIZE[size], 'select-none', className)
}

/**
 * halo 变体要靠两层伪元素分别做"光"和"遮罩"，内容必须压在它们之上，
 * 所以统一包一层带 z-index 的 span —— 顺带把图标与文字的间距也放到这一层。
 */
function Content({ children }: { children: ReactNode }) {
  return (
    <span className="relative z-[2] inline-flex items-center gap-2 whitespace-nowrap">
      {children}
    </span>
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button type="button" className={buttonClasses(variant, size, className)} {...rest}>
      <Content>{children}</Content>
    </button>
  )
}

interface LinkButtonProps {
  to: string
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  children: ReactNode
  'aria-label'?: string
}

/** 与 Button 共享同一套样式，但渲染成路由跳转。 */
export function LinkButton({
  to,
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link to={to} className={buttonClasses(variant, size, className)} {...rest}>
      <Content>{children}</Content>
    </Link>
  )
}
