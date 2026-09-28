/**
 * 品牌标记：把最初那条「折线」整体上下翻转 —— 原本上扬的走势变成下沉，
 * 填充也从下方翻到了上方。
 * 单色描边（currentColor），没有任何渐变或光晕 —— 颜色交给调用方。
 */
export default function BrandMark({
  className,
  size = 28,
}: {
  className?: string
  size?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      role="img"
      aria-label="Whim Journal"
    >
      <rect
        x="1.1"
        y="1.1"
        width="29.8"
        height="29.8"
        rx="9"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeWidth="1.2"
      />
      <path
        d="M7.5 10.5 12.8 20.6 17 13.9 21.2 19.4 24.8 14.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 10.5 12.8 20.6 17 13.9 21.2 19.4 24.8 14.6V6.5H7.5Z"
        fill="currentColor"
        fillOpacity="0.07"
      />
    </svg>
  )
}
