// ============================================================================
// Whim Journal —— 日记的 AI 解读
//
// 部署：Supabase Dashboard → Edge Functions → 新建函数，名字必须是 ai-review，
//       把本文件整段贴进去。**Verify JWT 保持开启**（和 redeem-invite 相反 ——
//       这个函数需要知道「你是谁」，未登录的人不该能用）。
//
// 做的的事：
//   ① 用调用者自己的身份读 user_settings（RLS 生效，只能读到自己的那一行）
//   ② 拿里面的 Base URL / API Key / 模型名，去调大模型（OpenAI 兼容格式）
//   ③ 把返回的一段解读文本交给前端
//
// 为什么不让浏览器直接调大模型：
//   · 浏览器跨域（CORS）—— 多数模型服务不返回 CORS 头，前端 fetch 直接被拒
//   · Key 安全 —— 走服务端，Key 不会出现在浏览器里
//
// 这里**不**出现任何全局密钥：用的是每个用户自己在设置页填的那个。
// ============================================================================

import { createClient } from 'jsr:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')

/** 心情档位 → 中文（和前端 lib/mood.ts 保持一致） */
const MOOD_LABEL: Record<string, string> = {
  great: '很好',
  good: '还行',
  ok: '一般',
  low: '有点低',
  bad: '不好',
}

const SYSTEM_PROMPT = `你是一个安静、克制的朋友，帮人回顾刚过去的一天。

要求：
- 用第二人称「你」。
- 只做回顾和观察，不做评判，不说教，不给建议清单。
- 注意到这一天里的情绪起伏时，可以轻轻点出来，但不要下诊断式的结论。
- 如果这一天记得很少，就写得短一些，不要硬凑。
- 200 字以内，1～2 段，不要用 markdown 标题或列表。`

const ANSWER_PROMPT = `你是一个安静、克制的朋友，正在和人一起看他某一天的日记。

要求：
- 用第二人称「你」，就直接回答他问的问题。
- 回答要**扣着他这一天的记录**，可以引用其中的细节。
- 不做评判，不说教，不擅自延伸成人生建议。
- 记录里没有的东西不要编。
- 150 字以内，不要用 markdown 标题或列表。`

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

/** ISO 时间戳 → 北京时间 HH:mm */
function clock(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

interface Entry {
  time?: string
  text?: string
  mood?: string
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: '只支持 POST' }, 405)

  if (!SUPABASE_URL || !ANON_KEY) {
    return json({ error: '服务端环境变量缺失' }, 500)
  }

  const authHeader = req.headers.get('Authorization') ?? ''
  if (!authHeader) return json({ error: '请先登录' }, 401)

  // 用调用者自己的身份建客户端：这样 RLS 会生效，只能读到他自己那行设置
  const supabase = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) return json({ error: '登录状态已失效，请重新登录' }, 401)

  // ------------------------------------------------------------------ 读设置
  const { data: settings, error: settingsError } = await supabase
    .from('user_settings')
    .select('base_url, api_key, model, temperature')
    .maybeSingle()

  if (settingsError) {
    console.error('读取设置失败', settingsError)
    return json({ error: '读取你的设置失败，请稍后重试' }, 500)
  }

  const baseUrl = (settings?.base_url ?? '').trim()
  const apiKey = (settings?.api_key ?? '').trim()
  const model = (settings?.model ?? '').trim()

  if (!baseUrl || !apiKey || !model) {
    return json(
      {
        error:
          '还没有配置模型。去「设置」页填好 Provider / Base URL / API Key / 模型，点保存，再回来试。',
      },
      400,
    )
  }

  // ------------------------------------------------------------------ 读入参
  let payload: { date?: unknown; entries?: unknown; test?: unknown; question?: unknown }
  try {
    payload = await req.json()
  } catch {
    return json({ error: '请求格式不对' }, 400)
  }

  const date = typeof payload.date === 'string' ? payload.date : ''
  const entries: Entry[] = Array.isArray(payload.entries) ? (payload.entries as Entry[]) : []
  /** 测试模式：设置页那个「测试连接」按钮用的，只发一句最短的话验通不通 */
  const isTest = payload.test === true
  /** 提问：围绕这一天的记录问一个问题（留空就是「给一段回顾」） */
  const question =
    typeof payload.question === 'string' ? payload.question.trim().slice(0, 500) : ''
  const isAsk = question.length > 0

  if (!isTest && entries.length === 0) {
    return json({ error: '这一天还没有记录，没什么可回顾的' }, 400)
  }

  // ------------------------------------------------------------------ 拼 prompt
  const lines = entries
    .map(entry => {
      const text = String(entry.text ?? '').trim()
      if (!text) return null
      const when = entry.time ? clock(entry.time) : ''
      const mood = entry.mood ? MOOD_LABEL[entry.mood] : ''
      const head = [when, mood ? `心情：${mood}` : ''].filter(Boolean).join(' · ')
      return head ? `- ${head}\n  ${text}` : `- ${text}`
    })
    .filter(Boolean)
    .join('\n')

  const userPrompt = [
    date ? `日期：${date}` : '',
    `这一天的记录（共 ${entries.length} 条，按时序）：`,
    lines,
    '',
    isAsk ? `我的问题：${question}` : '请给出一段回顾。',
  ]
    .filter(line => line !== '')
    .join('\n')

  const messages = isTest
    ? [{ role: 'user', content: '这是一次连通性测试。请只回复两个字：可用' }]
    : [
        { role: 'system', content: isAsk ? ANSWER_PROMPT : SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ]

  // ------------------------------------------------------------------ 调模型
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`
  const temperature = typeof settings?.temperature === 'number' ? settings.temperature : 0.7

  let upstream: Response
  try {
    upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        stream: false,
      }),
      // 45 秒还没回就主动掐断：上游挂住时别一直占着函数实例
      signal: AbortSignal.timeout(45_000),
    })
  } catch (err) {
    console.error('请求模型服务失败', err)
    return json(
      { error: `连不上你配置的模型服务（${endpoint}），或它长时间没有响应。检查一下 Base URL 是否写对。` },
      502,
    )
  }

  if (!upstream.ok) {
    // 把上游的错误摘一段出来，方便用户自己判断（比如 401 = key 不对）
    const detail = (await upstream.text()).slice(0, 300)
    console.error('模型服务返回错误', upstream.status, detail)
    const hint =
      upstream.status === 401
        ? 'API Key 可能不对（智谱的 key 形如 xxxx.yyyy，中间那个点别丢）'
        : upstream.status === 429
          ? '触发了免费额度限速，过一会儿再试'
          : upstream.status === 404
            ? 'Base URL 或模型名可能不对'
            : '模型服务返回了错误'
    return json({ error: `${hint}。原始信息（${upstream.status}）：${detail}` }, 502)
  }

  let data: { choices?: { message?: { content?: string } }[] }
  try {
    data = await upstream.json()
  } catch {
    return json(
      { error: '模型服务返回的不是 JSON，检查一下 Base URL 是否指向了正确的接口' },
      502,
    )
  }
  const text = (data?.choices?.[0]?.message?.content ?? '').trim()

  if (!text) {
    console.error('模型返回空内容', JSON.stringify(data).slice(0, 300))
    return json({ error: '模型返回了空内容，换个模型或稍后再试' }, 502)
  }

  return json({ text, model, date, test: isTest })
})
