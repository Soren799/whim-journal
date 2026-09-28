/**
 * AI 解读。
 *
 * 真正的调用发生在 Supabase 的 Edge Function `ai-review` 里，这里只负责：
 *   · 把「哪一天 + 当天的记录」发过去
 *   · 把返回的那段文字取出来
 *
 * 为什么不在浏览器里直接调模型 API：
 *   1. 跨域 —— 多数模型服务不返回 CORS 头，浏览器会直接拒绝这次请求；
 *   2. Key 安全 —— 走服务端，你自己的 API Key 不会出现在浏览器里。
 * 用的是**你自己**在设置页填的那个 Key（函数会用你的登录身份去读）。
 */
import { supabase } from '@/lib/supabase'
import { extractFunctionError } from '@/lib/functions'
import type { DiaryEntry } from '@/types'

export interface DiaryReview {
  text: string
  model: string
  date: string
}

/** 让模型回顾某一天的记录。失败时抛出的 Error.message 是给人看的中文。 */
export async function reviewDiaryDay(date: string, entries: DiaryEntry[]): Promise<DiaryReview> {
  const { data, error } = await supabase.functions.invoke('ai-review', {
    body: { date, entries },
  })

  if (error) {
    const detail = await extractFunctionError(error)
    throw new Error(detail ?? '解读失败，请稍后再试')
  }

  const result = data as Partial<DiaryReview> | null
  if (!result?.text) throw new Error('模型返回了空内容，换一个模型或稍后再试')

  return result as DiaryReview
}

/**
 * 让模型回一句最短的话，用来验证「Base URL / API Key / 模型名」这套配置能不能用。
 * 设置页的「测试连接」按钮走的就是这个。
 */
export async function testModelConnection(): Promise<string> {
  const { data, error } = await supabase.functions.invoke('ai-review', {
    body: { test: true },
  })

  if (error) {
    const detail = await extractFunctionError(error)
    throw new Error(detail ?? '连接失败，请稍后再试')
  }

  const result = data as { text?: string } | null
  return (result?.text ?? '').trim()
}

/**
 * 围绕某一天的记录提一个问题。
 *
 * 和 `reviewDiaryDay` 调的是同一个 Edge Function，只是多带一个 `question` ——
 * 函数那边会换成「回答问题」用的提示词，并把问题插进上下文里。
 */
export async function askAboutDay(
  date: string,
  entries: DiaryEntry[],
  question: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('ai-review', {
    body: { date, entries, question },
  })

  if (error) {
    const detail = await extractFunctionError(error)
    throw new Error(detail ?? '提问失败，请稍后再试')
  }

  const result = data as { text?: string } | null
  const text = (result?.text ?? '').trim()
  if (!text) throw new Error('模型返回了空内容，换个模型或稍后再试')
  return text
}
