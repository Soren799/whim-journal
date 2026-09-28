import type { ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { cn } from '@/lib/cn'

type Props = {
  children: ReactNode
  className?: string
}

/**
 * 二级页面的入场过渡。
 *
 * `useNavigationType()` 说明这次导航是怎么发生的：
 *   PUSH / REPLACE —— 往下一层走（列表 → 详情），内容自下浮起；
 *   POP            —— 返回上一层（详情 → 列表），内容自上方落下。
 * 两个方向给相反的位移，让「进去」和「退回」在体感上分得开。
 *
 * 动画只在挂载时播一次，所以调用方要用 key={location.pathname} 让我跟着
 * 路由重新挂载 —— 否则 <Outlet /> 换了内容、我却没换，动画不会重播。
 *
 * 只有一层 div 做淡入位移，导航栏与菜单留在外面不动，这样过渡的只有内容区。
 */
export default function PageTransition({ children, className }: Props) {
  const location = useLocation()
  const navigationType = useNavigationType()

  // 直接打开（或刷新）某个二级页面时 navigationType 也是 POP，
  // 但那属于「进入」而不是「返回」—— 初始 location 的 key 固定是 default，
  // 用它把这两种 POP 区分开。
  const isBack = navigationType === 'POP' && location.key !== 'default'

  return (
    <div
      className={cn(
        isBack
          ? 'animate-[page-in-back_280ms_cubic-bezier(.22,1,.36,1)_both]'
          : 'animate-[page-in-forward_320ms_cubic-bezier(.22,1,.36,1)_both]',
        className,
      )}
    >
      {children}
    </div>
  )
}