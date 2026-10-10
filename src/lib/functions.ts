/**
 * supabase-js 会把 Edge Function 的失败包成几种不同的错误对象，
 * 这里把它们统一翻译成「用户能看懂、并且知道下一步该干什么」的错误。
 */
import { OFFLINE_MESSAGE, UserFacingError } from '@/lib/errors'

/**
 * 把函数返回的 `{ error: '中文提示' }` 读出来。
 * 本项目的 Edge Function 统一用这个形状返回业务错误。
 */
export async function extractFunctionError(error: unknown): Promise<string | null> {
  const response = asHttpResponse(error)
  if (!response) return null
  try {
    const body = (await response.json()) as { error?: string }
    return typeof body.error === 'string' ? body.error : null
  } catch {
    return null
  }
}

/**
 * 取 functions-js 塞在 `context` 上的那个 HTTP 响应。
 *
 * 注意它只在**真的收到响应**时存在：网络层失败（FunctionsFetchError）
 * 的 context 是一个 Error，不是 Response —— 这个区别正是下面判断的依据。
 */
function asHttpResponse(error: unknown): Response | null {
  if (!error || typeof error !== 'object' || !('context' in error)) return null
  const ctx = (error as { context?: unknown }).context
  if (!ctx || typeof ctx !== 'object') return null
  const candidate = ctx as Response
  return typeof candidate.status === 'number' && typeof candidate.json === 'function'
    ? candidate
    : null
}

/**
 * 把一次 Edge Function 调用的失败翻译成给用户看的错误。
 *
 * 只分一种关键情况：**有没有拿到 HTTP 响应**。
 *   · 拿到了 → 服务是通的，只是业务上被拒（邀请码无效、密码太短…）→ 重试没用
 *   · 没拿到 → 请求压根没到服务器（网络断了、域名连不上、被代理拦下）
 *              → 这正是以前被笼统写成「服务暂时不可用」的那一类，
 *                必须让用户知道「该查网络」，而不是以为服务挂了只能干等
 */
export async function describeFunctionFailure(error: unknown): Promise<UserFacingError> {
  const response = asHttpResponse(error)

  if (!response) {
    return new UserFacingError(OFFLINE_MESSAGE, { retryable: true })
  }

  const detail = await extractFunctionError(error)

  if (response.status >= 500) {
    return new UserFacingError(
      detail ?? `服务器出错了（HTTP ${response.status}），请稍后再试。`,
      { retryable: true },
    )
  }

  // 4xx：函数明确拒绝了这次请求，且通常会带一句中文说明
  return new UserFacingError(detail ?? `服务端拒绝了这次请求（HTTP ${response.status}）。`)
}
