import { Link } from 'react-router-dom'
import Background from '@/components/Background'
import BrandMark from '@/components/BrandMark'
import BlurText from '@/components/reactbits/BlurText'
import GradualBlur from '@/components/reactbits/GradualBlur'
import MicroSlats from '@/components/reactbits/MicroSlats'
import ScrollExpand from '@/components/reactbits/ScrollExpand'
import ScrollVelocity from '@/components/reactbits/ScrollVelocity'
import { LinkButton } from '@/components/ui/Button'

/**
 * 首页 —— 两屏。
 *   导航栏：是第一屏的一部分，随页面一起滚走（不吸顶、不收缩）
 *   第一屏：WebGL 海面铺满整屏（MicroSlats）+ 品牌名逐字浮现（BlurText）+ 光环按钮 + 贴底的滚动带
 *   第二屏：风景图随滚动从中间展开到满屏（ScrollExpand）
 */
export default function Landing() {
  return (
    <div className="relative flex min-h-svh flex-col">
      <Background />

      {/*
        第一屏的背景：Micro Slats —— 一片在透视里滚动的微竖条海面。
        刻意放在 main 外面、从视口顶部算起铺满一屏；挂在 main 里会被导航栏和页脚留白
        各切掉一条，看起来就不像「首屏背景」而像一块贴图。
      */}
      <div className="absolute inset-x-0 top-0 h-svh" aria-hidden="true">
        <MicroSlats
          color="#9b8fbf"
          glintColor="#e2ddef"
          backgroundColor="#09090b"
          intro
          introDuration={1.6}
        />

        {/* 海面底部渐隐：和第二屏之间不要留一条硬边 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-void" />
      </div>

      {/* 导航：属于第一屏，跟着一起滚走 */}
      <header className="relative z-30 px-4 pt-[calc(1.5rem+var(--safe-top))] sm:px-6 sm:pt-[calc(1.75rem+var(--safe-top))]">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-4">
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-mist-100"
          >
            <BrandMark size={22} />
            <span className="text-sm font-medium tracking-tight">Whim Journal</span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              to="/unlock"
              className="hidden text-sm text-mist-500 transition-colors hover:text-mist-100 sm:block"
            >
              输入邀请码
            </Link>
            <LinkButton to="/app" variant="halo" size="sm">
              进入空间
            </LinkButton>
          </div>
        </div>
      </header>

      {/* ------------------------------ 第一屏 ------------------------------ */}
      <main className="relative z-10 flex min-h-[calc(100svh-4.25rem)] flex-col items-center justify-center px-6 pb-52">
        <div role="heading" aria-level={1} className="text-center">
          <BlurText
            text="Whim Journal"
            animateBy="letters"
            delay={55}
            stepDuration={0.45}
            className="justify-center font-serif text-[clamp(3.25rem,12vw,10rem)] leading-[1] font-medium tracking-[-0.05em] text-mist-100"
          />

          {/*
            大字距的副标题：补一个同宽的左内边距，
            否则每个字后面那点字距会把整行视觉中心推偏。
          */}
          <BlurText
            text="奇想日记"
            animateBy="letters"
            delay={110}
            stepDuration={0.5}
            animationFrom={{ filter: 'blur(8px)', opacity: 0, y: -10 }}
            animationTo={[
              { filter: 'blur(4px)', opacity: 0.5, y: 2 },
              { filter: 'blur(0px)', opacity: 1, y: 0 },
            ]}
            className="mt-7 justify-center pl-[0.5em] text-sm tracking-[0.5em] text-mist-600 sm:text-base"
          />
        </div>

        <div className="mt-16">
          <LinkButton to="/app" variant="halo" size="lg">
            进入空间
          </LinkButton>
        </div>

        {/*
          滚动带钉在第一屏底部，但要抬到视口底部那道渐进模糊（10rem ≈ 160px）之上，
          否则会被模糊吃掉。两行的间距全部来自行高，默认值（text-lg / text-2xl 自带
          1.75rem / 2rem）对这两个字号来说留白太松，所以用 text-lg/5 这种写法把行高钉死。
        */}
        <div className="absolute inset-x-0 bottom-[calc(10rem+var(--safe-bottom))]">
          <ScrollVelocity
            texts={['Thoughts as they come', '思绪随来随去']}
            velocity={30}
            className="relative px-4 text-lg/5 text-mist-600 sm:text-2xl/7"
          />
        </div>
      </main>

      {/* ------------------------------ 第二屏 ------------------------------ */}
      <ScrollExpand
        src="/scenery.jpg"
        alt="夜色里的灯塔"
        useWindowScroll
        startWidth={45}
        startHeight={60}
        startRadius={28}
        endRadius={0}
        mediaZoom={1.2}
        mediaBlur={9}
        scrollDistance={1.2}
        holdDistance={0.35}
        overlayScrim={0.35}
        title="把念头留下"
        className="z-10"
      >
        <p className="max-w-[24ch] text-base leading-[1.9] text-white/85 sm:text-lg">
          想法来的时候，先记下来。
          <br />
          剩下的，交给时间。
        </p>
      </ScrollExpand>

      {/* 视口底部的渐进模糊：内容滚到边缘时逐渐虚化 */}
      <GradualBlur
        position="bottom"
        target="page"
        height="10rem"
        strength={2.5}
        divCount={6}
        curve="bezier"
        style={{ zIndex: 20 }}
      />
    </div>
  )
}
