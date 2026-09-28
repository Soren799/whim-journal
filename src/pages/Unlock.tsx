import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, KeyRound, Loader2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Background from '@/components/Background'
import BrandMark from '@/components/BrandMark'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { signIn } from '@/lib/auth'
import { supabase, supabaseConfigError } from '@/lib/supabase'

const MIN_PASSWORD = 8

type Mode = 'login' | 'redeem'

/**
 * 邀请码页 —— 一个入口，两种用法：
 *   · 登录（默认）：账号名 + 密码，直接进空间
 *   · 兑换邀请码：邀请码 + 密码 + 昵称 → 调 Edge Function 建号 → 自动登录
 *
 * 兑换走的是 supabase/functions/redeem-invite（service_role 在服务端建号，
 * 客户端永远拿不到它）；登录走 signInWithPassword，邮箱是合成的，用户看不到。
 */
export default function Unlock() {
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return

    if (mode === 'login') {
      const name = username.trim()
      if (!name) {
        setError('请填写账号名')
        return
      }
      if (!password) {
        setError('请填写密码')
        return
      }

      setBusy(true)
      setError(null)
      try {
        await signIn(name, password)
        navigate('/app')
      } catch (err) {
        setError(err instanceof Error ? err.message : '登录失败，请稍后再试')
      } finally {
        setBusy(false)
      }
      return
    }

    // ---- 兑换邀请码 ----
    if (supabaseConfigError) {
      setError(supabaseConfigError)
      return
    }

    const rawCode = code.trim()
    if (!rawCode) {
      setError('请先填写邀请码')
      return
    }
    if (password.length < MIN_PASSWORD) {
      setError(`密码至少 ${MIN_PASSWORD} 位`)
      return
    }
    if (nickname.trim().length > 24) {
      setError('昵称最多 24 个字')
      return
    }

    setBusy(true)
    setError(null)
    try {
      // ① 兑换：Edge Function 用 service_role 原子占用邀请码 + 建号
      const { data, error: fnError } = await supabase.functions.invoke('redeem-invite', {
        body: { code: rawCode, password, nickname: nickname.trim() },
      })
      if (fnError) {
        // FunctionsHttpError 里带着函数返回的 JSON（{ error: '邀请码无效或已被使用' }）
        const detail = await extractFunctionError(fnError)
        setError(detail ?? '服务暂时不可用，请稍后再试')
        return
      }
      const created = data as { username?: string } | null
      if (!created?.username) {
        setError('注册返回格式异常，请稍后再试')
        return
      }

      // ② 拿分配到的账号名登录（合成邮箱 + 刚才设的密码）
      await signIn(created.username, password)
      navigate('/app')
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败，请稍后再试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-svh flex-col">
      <Background />

      <header className="relative mx-auto w-full max-w-[1120px] px-6 py-5 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-2.5 text-mist-100">
          <BrandMark size={26} />
          <span className="text-sm font-medium tracking-tight">Whim Journal</span>
        </Link>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-6 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="card rounded-3xl p-7 sm:p-8">
            <span className="flex size-11 items-center justify-center rounded-2xl border border-line bg-white/[0.03] text-brand-400">
              <KeyRound className="size-5" strokeWidth={1.5} />
            </span>

            <h1 className="mt-6 text-xl font-medium text-mist-100">
              {mode === 'login' ? '进入空间' : '兑换邀请码'}
            </h1>

            {/* 没配 Supabase 时先说清楚，别让人对着一堆报错猜 */}
            {supabaseConfigError && (
              <p className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
                {supabaseConfigError}
              </p>
            )}

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              {mode === 'login' ? (
                <>
                  <Input
                    value={username}
                    onChange={event => {
                      setUsername(event.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="账号名"
                    aria-label="账号名"
                    autoComplete="username"
                    spellCheck={false}
                    className="h-12 text-center font-mono text-base tracking-[0.15em] lowercase"
                  />
                  <Input
                    type="password"
                    value={password}
                    onChange={event => {
                      setPassword(event.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="密码"
                    aria-label="密码"
                    autoComplete="current-password"
                    className="h-12 text-center text-base"
                  />
                </>
              ) : (
                <>
                  <Input
                    value={code}
                    onChange={event => {
                      setCode(event.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="WHIM-XXXX-XXXX"
                    aria-label="邀请码"
                    autoComplete="off"
                    spellCheck={false}
                    className="h-12 text-center font-mono text-base tracking-[0.3em] uppercase"
                  />
                  <Input
                    type="password"
                    value={password}
                    onChange={event => {
                      setPassword(event.target.value)
                      if (error) setError(null)
                    }}
                    placeholder={`设置密码（至少 ${MIN_PASSWORD} 位）`}
                    aria-label="密码"
                    autoComplete="new-password"
                    className="h-12 text-center text-base"
                  />
                  <Input
                    value={nickname}
                    onChange={event => {
                      setNickname(event.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="昵称（可留空）"
                    aria-label="昵称"
                    autoComplete="off"
                    maxLength={24}
                    className="h-12 text-center text-base"
                  />
                </>
              )}

              {error && (
                <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                    {mode === 'login' ? '登录中…' : '兑换中…'}
                  </>
                ) : (
                  <>
                    {mode === 'login' ? '进入空间' : '兑换并进入'}
                    <ArrowRight className="size-4" strokeWidth={1.5} />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-xs text-mist-600">
                {mode === 'login' ? '第一次来？' : '已经有账号了？'}
              </span>
              <button
                type="button"
                onClick={() => switchMode(mode === 'login' ? 'redeem' : 'login')}
                className="rounded-lg border border-line px-2.5 py-1 text-xs text-brand-300 transition-colors hover:border-brand-500/40 hover:text-brand-200"
              >
                {mode === 'login' ? '用邀请码注册' : '直接登录'}
              </button>
            </div>
          </div>

          <div className="mt-6 text-center">
            <Link
              to="/"
              className="text-xs text-mist-600 transition-colors hover:text-mist-300"
            >
              返回首页
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

/**
 * supabase-js 把 Edge Function 的非 2xx 响应包成 FunctionsHttpError，
 * 正文要自己读出来。函数返回的是 `{ error: '中文提示' }`。
 */
async function extractFunctionError(error: unknown): Promise<string | null> {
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
