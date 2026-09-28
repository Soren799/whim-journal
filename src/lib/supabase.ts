/**
 * Supabase 客户端。
 *
 * 关于那两个环境变量：
 *   - `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` 都是 **公开** 的 ——
 *     Vite 会把 `VITE_` 开头的变量直接打进产物，任何人都能在浏览器里看到。
 *     这不是疏漏，Supabase 的设计本来就假定 anon key 公开。
 *     所以真正的防线是数据库上的 RLS 策略（见 supabase/migrations/0001_init.sql），
 *     **不是** 把 key 藏起来。
 *   - `service_role` key 是万能钥匙（绕过所有 RLS），**绝对不能**出现在这个文件
 *     或任何 `VITE_` 变量里 —— 它只存在于 Edge Function 的服务端环境里。
 *
 * 没配变量时**不**在模块顶层抛错：`lib/supabase.ts` 现在会被首页间接依赖
 * （App → 路由守卫 → lib/auth），顶层抛错会让整个站点白屏。
 * 改成导出一个 supabaseConfigError，由真正要用它的地方（登录、读写数据）
 * 给出明确的中文提示。
 */
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

/** 配置缺失时的说明；配置正常时为 null */
export const supabaseConfigError: string | null =
  url && anonKey
    ? null
    : '缺少 Supabase 环境变量。把 .env.example 复制成 .env.local，再把 Dashboard → Settings → API 里的 URL 和 anon public key 填进去；线上则在 EdgeOne 的项目设置里配同名变量后重新部署。'

if (supabaseConfigError) {
  console.warn(`[whim-journal] ${supabaseConfigError}`)
}

export const supabase = createClient(
  // 占位地址只会在配置缺失时用到 —— 那时都会先抛 supabaseConfigError，
  // 不会真的往这里发请求。createClient 本身不接受空串。
  url || 'http://127.0.0.1:54321',
  anonKey || 'public-anon-key-placeholder',
  {
    auth: {
      // 登录态存 localStorage，刷新页面不用重新登录
      persistSession: true,
      autoRefreshToken: true,
    },
  },
)

/**
 * 合成邮箱的域名。
 *
 * Supabase Auth 只有「邮箱」和「手机号」两种身份，没有用户名字段。
 * 为了做出「账号 + 密码、不涉及邮箱」的登录，系统把账号名拼成一个假邮箱：
 *
 *     moon  →  moon@whim-journal.local
 *
 * 用户永远看不到它。这个常量必须和 Edge Function 里的 EMAIL_DOMAIN 保持一致。
 */
export const EMAIL_DOMAIN = 'whim-journal.local'

/** 账号名 → 合成邮箱（登录时用） */
export function toAuthEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`
}
