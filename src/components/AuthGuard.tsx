import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import BrandMark from '@/components/BrandMark'
import { useAuth } from '@/lib/auth'

/**
 * /app 的入口守卫：没登录就送去 /unlock。
 *
 * 真正的防线仍然是数据库上的 RLS —— 这里只是让界面别在未登录时
 * 先渲染一遍再报错。刷新页面时会先显示加载态（读缓存会话很快），
 * 避免未登录 → /unlock → 已登录 → 回来 的闪跳。
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth()
  const location = useLocation()

  if (!ready) {
    return (
      <div className="flex min-h-svh items-center justify-center gap-3">
        <BrandMark size={28} />
        <span className="text-sm text-mist-600">正在进入…</span>
      </div>
    )
  }

  if (!session) {
    // 带着来路跳过去：登录成功后可以回到原本要去的页面
    return <Navigate to="/unlock" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}

/** 已登录还访问 /unlock 时直接送进空间（比如书签了 /unlock）。 */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth()
  if (ready && session) return <Navigate to="/app" replace />
  return <>{children}</>
}
