import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import BrandMark from '@/components/BrandMark'
import RequireAuth, { RedirectIfAuthed } from '@/components/AuthGuard'

/**
 * 路由级代码分割：GSAP 与首页视觉只服务于 `/`，
 * 按需加载可以让进入 /app 的路径完全不下载这一部分体积。
 */
const Landing = lazy(() => import('@/pages/Landing'))
const Unlock = lazy(() => import('@/pages/Unlock'))
const AppShell = lazy(() => import('@/components/AppShell'))
const NotesList = lazy(() => import('@/pages/NotesList'))
const NoteEditor = lazy(() => import('@/pages/NoteEditor'))
const DiaryEditor = lazy(() => import('@/pages/DiaryEditor'))
const Settings = lazy(() => import('@/pages/Settings'))

function RouteFallback() {
  return (
    <div className="flex min-h-svh items-center justify-center gap-3">
      <BrandMark size={28} />
      <span className="text-sm text-mist-600">正在加载…</span>
    </div>
  )
}

export default function App() {
  /**
   * 二级页面的模块都很小。与其等点进去才下载（中途闪一下「正在加载」），
   * 不如首屏稳定后趁空闲一次预取完 —— 之后进详情、返回都是瞬时的，
   * 入场动画也不会被 Suspense 打断。
   */
  useEffect(() => {
    const preload = () => {
      void import('@/components/AppShell')
      void import('@/pages/NotesList')
      void import('@/pages/NoteEditor')
      void import('@/pages/DiaryEditor')
      void import('@/pages/Settings')
      void import('@/pages/Unlock')
    }

    const timer = window.setTimeout(preload, 400)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Landing />} />

        {/* 未登录才能进 /unlock；已登录访问它会被送进空间 */}
        <Route
          path="/unlock"
          element={
            <RedirectIfAuthed>
              <Unlock />
            </RedirectIfAuthed>
          }
        />

        {/* /app 全部要求登录（RLS 才是真正的防线，这里只是界面守卫） */}
        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          {/* 工作台已移除：进入 /app 直接落在笔记列表 */}
          <Route index element={<Navigate to="/app/notes" replace />} />
          <Route path="notes" element={<NotesList />} />
          <Route path="notes/:id" element={<NoteEditor />} />
          {/* 日记是一天一篇：/app/diary 就是今天，也可以指定日期 */}
          <Route path="diary" element={<DiaryEditor />} />
          <Route path="diary/:date" element={<DiaryEditor />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
