import { useState } from 'react'
import { ArrowLeft, FileText, NotebookPen } from 'lucide-react'
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Background from '@/components/Background'
import BrandMark from '@/components/BrandMark'
import PageTransition from '@/components/PageTransition'
import GlassSurface from '@/components/reactbits/GlassSurface'
import GradualBlur from '@/components/reactbits/GradualBlur'
import StaggeredMenu from '@/components/reactbits/StaggeredMenu'
import type { StaggeredMenuItem } from '@/components/reactbits/StaggeredMenu'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { signOut, useAuth } from '@/lib/auth'
import { cn } from '@/lib/cn'

/** 面板里的主菜单项 */
const MENU_ITEMS: StaggeredMenuItem[] = [
  { label: '日记', ariaLabel: '打开日记与笔记列表', link: '/app/notes' },
  { label: '设置', ariaLabel: '打开设置', link: '/app/settings' },
]

/** 贴底那一项（走单独的确认流程，所以 link 是个标记值而不是路由） */
const FOOTER_ITEMS: StaggeredMenuItem[] = [
  { label: '退出', ariaLabel: '退出登录', link: 'logout' },
]

type ListTab = 'diary' | 'note'

/**
 * 二级页面的公共外壳。
 *
 * 手机上顶栏是一排悬浮控件（这次重构的重点）：
 *   · 列表页 `/app/notes` —— [回到首页] [日记 | 笔记] [菜单]
 *   · 其他页（日记/笔记详情、设置）—— 只有左上角一个 [返回]，
 *     不再显示首页和菜单按钮，视线全留给内容
 *
 * 菜单面板收在右上角，点开才出现（React Bits 的 StaggeredMenu）；
 * 「退出」被单独放到面板最底部，并且点了要二次确认。
 */
export default function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { username } = useAuth()
  const [confirmSignOut, setConfirmSignOut] = useState(false)

  /** 只有笔记列表页需要那排「切换 + 首页 + 菜单」 */
  const isListPage = location.pathname === '/app/notes'
  /** 切换状态放在 URL 上，这样顶栏（在 AppShell）和列表页（在 NotesList）能共享 */
  const tab: ListTab = searchParams.get('tab') === 'note' ? 'note' : 'diary'

  const switchTab = (next: ListTab) => {
    // replace：切 tab 不该往历史里堆记录，按返回键应该直接离开列表页
    setSearchParams(next === 'diary' ? {} : { tab: next }, { replace: true })
  }

  const handleSelect = (item: StaggeredMenuItem) => {
    if (item.link === 'logout') {
      setConfirmSignOut(true)
      return
    }
    navigate(item.link)
  }

  const handleSignOut = async () => {
    setConfirmSignOut(false)
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div className="relative min-h-svh">
      <Background />

      {/* 顶部给悬浮顶栏留位（并避开状态栏/刘海）；底部留足余量，让最后一条能滑出模糊带（并避开手势条） */}
      <main className="mx-auto w-full max-w-5xl px-5 pt-[calc(6rem+var(--safe-top))] pb-[calc(14rem+var(--safe-bottom))] sm:px-8 lg:pt-[calc(8rem+var(--safe-top))] lg:pb-[calc(14rem+var(--safe-bottom))]">
        {username && <p className="mb-6 text-right font-mono text-xs text-mist-700">@{username}</p>}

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
        整层 pointer-events-none，只有里面那几个控件可点，
        所以它虽然固定在视口上层，也不会挡住页面内容的交互。
      */}
      <div className="pointer-events-none fixed inset-0 z-40">
        <StaggeredMenu
          position="right"
          isFixed={false}
          logoUrl="/brand.svg"
          colors={['#101012', '#1c1c1f', '#9b8fbf']}
          items={MENU_ITEMS}
          footerItems={FOOTER_ITEMS}
          displaySocials={false}
          displayItemNumbering
          accentColor="#9b8fbf"
          menuButtonColor="#f4f4f5"
          openMenuButtonColor="#f4f4f5"
          showMenuButton={isListPage}
          headerLeft={
            isListPage ? (
              <HomeButton onHome={() => navigate('/')} />
            ) : (
              <BackButton onBack={() => navigate('/app/notes')} />
            )
          }
          headerCenter={isListPage ? <TabSwitch tab={tab} onChange={switchTab} /> : null}
          onItemSelect={handleSelect}
          onFooterItemSelect={handleSelect}
          onLogoSelect={() => navigate('/')}
        />
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        title="退出登录？"
        description="退出后要重新输入账号名和密码才能进来。"
        confirmLabel="退出"
        onConfirm={handleSignOut}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  )
}

/** 左上角：回到首页（只在列表页出现） */
function HomeButton({ onHome }: { onHome: () => void }) {
  return (
    <button
      type="button"
      onClick={onHome}
      aria-label="回到首页"
      title="回到首页"
      className="pointer-events-auto flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-white/[0.04] text-mist-200 backdrop-blur-sm transition-colors hover:border-line-strong hover:text-mist-100"
    >
      <BrandMark size={18} />
    </button>
  )
}

/** 左上角：返回列表（详情页、设置页用，此时不再显示首页和菜单按钮） */
function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      aria-label="返回列表"
      title="返回列表"
      className="pointer-events-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-4 text-sm text-mist-200 backdrop-blur-sm transition-colors hover:border-line-strong hover:text-mist-100"
    >
      <ArrowLeft className="size-3.5" strokeWidth={1.5} />
      返回
    </button>
  )
}

/** 顶栏中间：日记 / 笔记 切换 */
function TabSwitch({ tab, onChange }: { tab: ListTab; onChange: (next: ListTab) => void }) {
  const items = [
    { id: 'diary' as const, label: '日记', icon: NotebookPen },
    { id: 'note' as const, label: '笔记', icon: FileText },
  ]

  return (
    <div className="h-10 shrink-0">
      <GlassSurface
        width="auto"
        height="100%"
        borderRadius={999}
        backgroundOpacity={0.05}
        distortionScale={-100}
        greenOffset={4}
        blueOffset={8}
      >
        <div className="relative grid h-10 grid-cols-2 items-center px-1">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-mist-100 shadow-[0_8px_24px_-14px_rgba(255,255,255,0.6)] transition-transform duration-[420ms] ease-[cubic-bezier(.34,1.28,.64,1)]"
            style={{ transform: `translateX(${tab === 'diary' ? 0 : 100}%)` }}
          />
          {items.map(item => {
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-pressed={active}
                className={cn(
                  'relative z-10 inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-3 text-xs whitespace-nowrap transition-colors duration-300',
                  active ? 'font-medium text-void' : 'text-mist-400 hover:text-mist-100',
                )}
              >
                <item.icon className="size-3.5" strokeWidth={active ? 2 : 1.5} />
                {item.label}
              </button>
            )
          })}
        </div>
      </GlassSurface>
    </div>
  )
}
