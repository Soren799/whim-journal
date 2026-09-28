/**
 * 登录态。
 *
 * Supabase 的会话由 supabase-js 自己写进 localStorage 并自动续期，
 * 这里只做两件事：
 *   1. 把 `onAuthStateChange` 转成 React 能用的订阅（useAuth）
 *   2. 提供「账号名 + 密码」的登录与退出 —— 登录时把账号名拼成合成邮箱
 *      （见 lib/supabase.ts 的 EMAIL_DOMAIN）
 *
 * 没有写全局 store 库：这个应用的共享状态只有登录态一处，
 * 数据本身在各页面用 supabase 直接读写（RLS 保证只能读到自己的）。
 */
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigError, toAuthEmail } from '@/lib/supabase'

export interface AuthState {
  /** null = 还在确认（刷新页面后读缓存会话）；undefined = 未登录 */
  session: Session | null | undefined
  /** 当前登录的账号名（未登录为 null） */
  username: string | null
  ready: boolean
}

/** 从会话里取账号名。Edge Function 注册时写进 user_metadata.username。 */
export function sessionUsername(session: Session | null | undefined): string | null {
  const meta = session?.user.user_metadata
  if (meta && typeof meta.username === 'string' && meta.username) return meta.username
  return null
}

export function useAuth(): AuthState {
  // 没有 Supabase 配置时不去读会话：直接当作未登录，由 /unlock 给出提示
  const [session, setSession] = useState<Session | null | undefined>(supabaseConfigError ? null : undefined)

  useEffect(() => {
    if (supabaseConfigError) return

    // 先同步读一次缓存：避免刷新时闪一下「未登录」再跳回来
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  return {
    session,
    username: sessionUsername(session),
    ready: session !== undefined,
  }
}

/**
 * 账号名 + 密码登录。
 * Supabase Auth 没有「用户名」这种身份，只有邮箱/手机号，
 * 所以这里把账号名拼成合成邮箱再调 signInWithPassword（用户永远看不到那个邮箱）。
 */
export async function signIn(username: string, password: string): Promise<void> {
  if (supabaseConfigError) throw new Error(supabaseConfigError)

  const name = username.trim().toLowerCase()
  if (!name) throw new Error('请填写账号名')
  if (!password) throw new Error('请填写密码')

  const { error } = await supabase.auth.signInWithPassword({
    email: toAuthEmail(name),
    password,
  })
  if (error) {
    // Supabase 的错误信息是英文的，这里给出与界面一致的中文提示
    if (error.message.toLowerCase().includes('invalid login')) {
      throw new Error('账号名或密码不正确')
    }
    throw new Error(error.message)
  }
}

export async function signOut(): Promise<void> {
  if (supabaseConfigError) return
  // scope: 'local' 只清本机会话，不依赖网络
  await supabase.auth.signOut({ scope: 'local' })
}
