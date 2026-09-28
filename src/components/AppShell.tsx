import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Background from '@/components/Background'
import PageTransition from '@/components/PageTransition'
import GradualBlur from '@/components/reactbits/GradualBlur'
import StaggeredMenu from '@/components/reactbits/StaggeredMenu'
import type { StaggeredMenuItem } from '@/components/reactbits/StaggeredMenu'
import { signOut, useAuth } from '@/lib/auth'

/** 收在右上角、点开才出现的菜单项 */
const MENU_ITEMS: StaggeredMenuItem[] = [
  { label: '日记', ariaLabel: '打开日记与笔记列表', link: '/app/notes' },
  { label: '设置', ariaLabel: '打开设置', link: '/app/settings' },
  { label: '退出', ariaLabel: '退出登录', link: '/app/logout' },
]

/**
 * 二级页面的公共外壳：内容居中铺满，导航收在右上角的覆盖式菜单里。
 * 菜单来自 React Bits 的 StaggeredMenu —— 几层色块错开滑入、面板跟上、菜单项逐条浮起。
 */
export default function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const { username } = useAuth()

  const handleSelect = async (item: StaggeredMenuItem) => {
    if (item.link === '/app/logout') {
      await signOut()
      navigate('/', { replace: true })
      return
    }
    navigate(item.link)
  }

  return (
    <div className="relative min-h-svh">
      <Background />

      {/* 顶部留出菜单按钮的高度；底部留足余量，让最后一条能完全滑出底部的模糊带 */}
      <main className="mx-auto w-full max-w-5xl px-5 pt-28 pb-56 sm:px-8 lg:pt-32 lg:pb-56">
        {/* 账号名：登录态的唯一可见提示（没有别的地方能看出来是谁） */}
        {username && (
          <p className="mb-6 text-right font-mono text-xs text-mist-700">@{username}</p>
        )}

        {/* key 跟着路径走：路由一变就重新挂载过渡层，入场动画才会重播 */}
        <PageTransition key={location.pathname}>
          <Outlet />
        </PageTransition>
      </main>

      {/* 视口底部的渐进模糊：列表滚到边缘时逐渐虚化 */}
      <GradualBlur
        position="bottom"
        target="page"
        height="10rem"
        strength={2.5}
        divCount={6}
        curve="bezier"
        style={{ zIndex: 20 }}
      />

      {/*
        整层 pointer-events-none，只有 logo、Menu 按钮和展开后的面板可点，
        所以它虽然固定在视口上层，也不会挡住页面内容的交互。
      */}
      <div className="pointer-events-none fixed inset-0 z-40">
        <StaggeredMenu
          position="right"
          isFixed={false}
          logoUrl="/brand.svg"
          colors={['#101012', '#1c1c1f', '#9b8fbf']}
          items={MENU_ITEMS}
          displaySocials={false}
          displayItemNumbering
          accentColor="#9b8fbf"
          menuButtonColor="#f4f4f5"
          openMenuButtonColor="#f4f4f5"
          onItemSelect={handleSelect}
          onLogoSelect={() => navigate('/')}
        />
      </div>
    </div>
  )
}
