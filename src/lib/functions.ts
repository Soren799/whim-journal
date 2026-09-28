/**
 * supabase-js 会把 Edge Function 的非 2xx 响应包成 FunctionsHttpError，
 * 真正的错误正文要自己读出来。本项目的函数统一返回 `{ error: '中文提示' }`。
 */
export async function extractFunctionError(error: unknown): Promise<string | null> {
  if (error && typeof error === 'object' && 'context' in error) {
    try {
      const ctx = (error as { context: Response }).context
      const body = (await ctx.json()) as { error?: string }
      return typeof body.error === 'string' ? body.error : null
    } catch {
      return null
    }
  }
  return null
}
