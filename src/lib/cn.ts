/**
 * 极简 className 合并工具。
 * 只做 truthy 过滤 + 空格拼接，避免为了一个函数引入 clsx/tailwind-merge。
 */
export type ClassValue = string | false | null | undefined

export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(' ')
}
