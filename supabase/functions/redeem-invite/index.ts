// ============================================================================
// Whim Journal —— 邀请码兑换
//
// 部署：Supabase Dashboard → Edge Functions → 新建函数，名字必须是 redeem-invite，
//       把本文件整段贴进去。**务必关掉 "Verify JWT"** —— 调用它的人还没登录，
//       带着 JWT 校验会导致注册永远失败。
//
// 做的事：
//   ① 原子地占用邀请码（同一个码不可能发出两个账号）
//   ② 用 service_role 建账号（邮箱是合成的，用户看不到）
//   ③ 任一步失败就把邀请码还回去
//   ④ 返回分配到的账号名，前端拿它去 signInWithPassword
//
// service_role 只在这个函数里出现，永远不进前端。
// ============================================================================

import { createClient } from 'jsr:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

/** 合成邮箱的域名。用户永远看不到这串东西，它只是 Supabase Auth 需要的身份标识。 */
const EMAIL_DOMAIN = 'whim-journal.local'

/** 密码最短长度，和前端的提示保持一致 */
const MIN_PASSWORD = 8

/** GoTrue 用 bcrypt 存密码（上限 72 字节），超长密码要等到建号那一步才失败 */
const MAX_PASSWORD_BYTES = 72

/**
 * 同一 IP 的尝试节流（内存滑动窗口，尽力而为）。
 * Edge Function 的 isolate 可能重启或并存多个实例，这份计数不精确，
 * 但足以把「脚本化的连续爆破」拖到不现实 —— 邀请码的熵集中在
 * WHIM-XXXX 尾部 4 位（约 36⁴），没有这层的话可以逐个词表去碰。
 * 真人偶尔输错几次完全不受影响。
 */
const ATTEMPT_WINDOW_MS = 10 * 60_000
const ATTEMPT_LIMIT = 30
const attemptsByIp = new Map<string, number[]>()

function allowAttempt(ip: string): boolean {
  const now = Date.now()
  const recent = (attemptsByIp.get(ip) ?? []).filter(t => now - t < ATTEMPT_WINDOW_MS)
  recent.push(now)
  attemptsByIp.set(ip, recent)
  // 顺手清掉早就过期的 IP，防止 Map 无限增长
  if (attemptsByIp.size > 1000) {
    for (const [key, times] of attemptsByIp) {
      if (times.every(t => now - t >= ATTEMPT_WINDOW_MS)) attemptsByIp.delete(key)
    }
  }
  return recent.length <= ATTEMPT_LIMIT
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return json({ error: '只支持 POST' }, 405)
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!allowAttempt(ip)) {
    return json({ error: '尝试太频繁了，请过 10 分钟再试' }, 429)
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json({ error: '服务端环境变量缺失，检查 Edge Function 的 Secrets' }, 500)
  }

  let payload: Record<string, unknown>
  try {
    payload = await req.json()
  } catch {
    return json({ error: '请求格式不对' }, 400)
  }

  const rawCode = typeof payload.code === 'string' ? payload.code : ''
  const password = typeof payload.password === 'string' ? payload.password : ''
  const nickname = typeof payload.nickname === 'string' ? payload.nickname.trim() : ''

  // 邀请码统一按大写比对，免得用户因为大小写被拒
  const code = rawCode.trim().toUpperCase()

  if (!code) return json({ error: '请先填写邀请码' }, 400)
  if (code.length > 64) return json({ error: '邀请码格式不对' }, 400)
  if (password.length < MIN_PASSWORD) {
    return json({ error: `密码至少 ${MIN_PASSWORD} 位` }, 400)
  }
  // 提前拦下超长密码：GoTrue 那边只会报一个看不懂的错，还会白白走一遍占码/退码
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return json({ error: '密码太长了（最多 72 字节），请换一个短一点的' }, 400)
  }
  if (nickname.length > 24) {
    return json({ error: '昵称最多 24 个字' }, 400)
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // ---------------------------------------------------------------- ① 占码
  // 条件是 used_at is null：两个并发请求只有一个能改到这一行，
  // 另一个会拿到 0 行，于是拿到 claimed === null。这是这个方案唯一的关键点。
  const { data: claimed, error: claimError } = await admin
    .from('invites')
    .update({ used_at: new Date().toISOString() })
    .eq('code', code)
    .is('used_at', null)
    .select('code, username')
    .maybeSingle<{ code: string; username: string }>()

  if (claimError) {
    console.error('占用邀请码失败', claimError)
    return json({ error: '服务暂时不可用，请稍后再试' }, 500)
  }
  if (!claimed) {
    // 刻意不区分「不存在」和「已用过」—— 免得别人拿它来枚举有效邀请码
    return json({ error: '邀请码无效或已被使用' }, 400)
  }

  const { username } = claimed
  const email = `${username}@${EMAIL_DOMAIN}`

  // ---------------------------------------------------------------- ② 建号
  // email_confirm: true —— 合成邮箱收不到信，必须直接标记为已确认，
  // 否则账号会一直卡在「待验证」状态登不进去。
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      username,
      nickname: nickname || username,
    },
  })

  if (createError || !created?.user) {
    // ③ 把码还回去，否则这一个名额就白费了
    await admin.from('invites').update({ used_at: null }).eq('code', code)
    console.error('创建账号失败', createError)
    return json({ error: '创建账号失败，请稍后再试' }, 500)
  }

  // ---------------------------------------------------------------- ④ 记账
  // profiles 那一行由 auth.users 上的触发器自动建好，这里只记是谁用的码。
  await admin.from('invites').update({ used_by: created.user.id }).eq('code', code)

  return json({
    username,
    nickname: nickname || username,
    message: '账号已创建',
  })
})
