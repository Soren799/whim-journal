/**
 * 能直接展示给用户的错误。
 *
 * 在这之前，所有失败都被压成一句字符串，于是「网络没通」和「邀请码已被使用」
 * 在界面上长得一模一样 —— 用户没法判断该重试，还是该换个邀请码。
 * 这个类型多带两个信息：
 *   · retryable —— 重试有没有意义（界面据此决定要不要给「重试」按钮）
 *   · hint      —— 给用户的下一步引导（可选，界面会另起一行显示）
 */
export class UserFacingError extends Error {
  /** true = 重试可能有用（网络没通 / 服务端 5xx） */
  readonly retryable: boolean
  /** 可选的下一步引导 */
  readonly hint: string | null

  constructor(message: string, options: { retryable?: boolean; hint?: string } = {}) {
    super(message)
    this.name = 'UserFacingError'
    this.retryable = options.retryable ?? false
    this.hint = options.hint ?? null
  }
}

/**
 * 「连不上服务器」的统一定义。
 *
 * 这句话是这次改动的重点：以前这种情况一律显示「服务暂时不可用」，
 * 让人以为是 Supabase 挂了、只能干等；实际上绝大多数时候是本地网络
 * 到境外域名的请求根本没发出去 —— 该做的是换个网络重试。
 */
export const OFFLINE_MESSAGE =
  '没能连上服务器，请求没有发出去。请检查网络（换个 WiFi、关掉代理或加速器）后再试一次。'

/** 任意异常 → 给用户看的一句话；认不出来就用 fallback */
export function asUserFacingError(err: unknown, fallback: string): UserFacingError {
  if (err instanceof UserFacingError) return err
  if (err instanceof Error && err.message) return new UserFacingError(err.message)
  return new UserFacingError(fallback)
}
