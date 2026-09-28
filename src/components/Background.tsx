/**
 * 背景：干净到几乎不存在。
 * 一层纯色 + 顶部一处极淡的径向渐变 + 极淡噪点（opacity 0.022）。
 * 没有网格、没有粒子、没有光晕 —— 参考 Linear / Vercel / Apple 的首屏。
 */
export default function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void">
      <div
        className="absolute inset-x-0 -top-64 h-[52rem]"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 50% 50%, rgba(155,143,191,0.10) 0%, rgba(9,9,11,0) 66%)',
        }}
      />
      <div className="noise absolute inset-0" />
    </div>
  )
}
