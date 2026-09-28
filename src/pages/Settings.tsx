import { useState } from 'react'
import {
  Check,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  PlugZap,
  Save,
  ShieldCheck,
  Thermometer,
  Trash2,
  Upload,
} from 'lucide-react'
import type { Settings as SettingsModel } from '@/types'
import { LoadError, Loading } from '@/components/AsyncStates'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { Panel, Section } from '@/components/ui/Panel'
import { cn } from '@/lib/cn'
import { defaultSettings, providerPresets } from '@/mocks/workspace'
import { fetchSettings, saveSettings } from '@/lib/store'
import { testModelConnection } from '@/lib/ai'
import { useAsync } from '@/lib/useAsync'

/**
 * 设置页。
 *
 * 落点是 user_settings 表（一人一行，RLS 只允许本人访问）。
 * 第一次进来时表里还没有这一行 —— 这不是错误：界面用默认值，
 * 点一次「保存设置」就把这行建起来。
 *
 * 表单值同样是 `改动 ?? 数据库里的 ?? 默认值` 三层派生，
 * 不额外存一份完整 state（见 NoteEditor 里对同一写法的说明）。
 *
 * ⚠️ api_key 目前是**明文**存在数据库里的（见 0001_init.sql 的注释）。
 * 现在它只是界面占位、从不发任何请求，所以没有实际泄露面；
 * 真要启用 AI 之前，必须先改成只存服务端的方案。
 */
export default function Settings() {
  const { data, error, loading, reload } = useAsync(() => fetchSettings(), [])

  /** 只存用户改过的字段；null / 缺字段都回落到数据库值或默认值 */
  const [draft, setDraft] = useState<Partial<SettingsModel> | null>(null)
  const settings: SettingsModel = { ...(data ?? defaultSettings), ...(draft ?? {}) }

  const patch = (values: Partial<SettingsModel>) =>
    setDraft(prev => ({ ...prev, ...values }))

  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const preset = providerPresets.find(p => p.id === settings.providerId) ?? providerPresets[0]

  const applyProvider = (id: string) => {
    const next = providerPresets.find(p => p.id === id)
    if (!next) return
    patch({ providerId: id, baseUrl: next.baseUrl, model: next.models[0] })
    setNotice(null)
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    setSaveError(null)
    try {
      await saveSettings(settings)
      setDraft(null)
      reload()
      setSavedAt(new Date().toISOString())
      window.setTimeout(() => setSavedAt(null), 2400)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : '保存失败，请稍后再试')
    } finally {
      setSaving(false)
    }
  }

  /**
   * 测试连接：真的去调一次模型。
   *
   * 会先把你现在的改动**存下来**再测 —— 因为真正发请求的是 Supabase 的
   * Edge Function，它从数据库读你的配置，不保存的话测的是上一次的值。
   */
  const testConnection = async () => {
    if (testing) return
    setTesting(true)
    setNotice(null)
    try {
      await saveSettings(settings)
      setDraft(null)
      const reply = await testModelConnection()
      setNotice(`连接成功，模型回了一句：${reply || '（空）'}`)
    } catch (err) {
      setNotice(`连接失败：${err instanceof Error ? err.message : '请稍后再试'}`)
    } finally {
      setTesting(false)
    }
  }

  const fakeAction = (label: string) => setNotice(`${label}：还没有实现。`)

  if (loading) return <Loading label="正在读取设置…" />
  if (error) return <LoadError message={error} onRetry={reload} />

  return (
    <div className="space-y-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-[-0.02em] text-mist-100 sm:text-3xl">设置</h1>

        <div className="flex items-center gap-2">
          {savedAt && (
            <span className="inline-flex items-center gap-1.5 text-xs text-brand-400">
              <Check className="size-3.5" strokeWidth={1.5} />
              已保存
            </span>
          )}
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="size-4" strokeWidth={1.5} />
            )}
            保存设置
          </Button>
        </div>
      </div>

      {saveError && (
        <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          {saveError}
        </p>
      )}

      {!data && (
        <p className="rounded-xl border border-line bg-white/[0.03] px-3.5 py-2.5 text-xs text-mist-400">
          还没有保存过设置，下面是默认值。改完点右上角「保存设置」即可。
        </p>
      )}

      <Section title="模型服务">
        <Panel className="space-y-6 p-5 sm:p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Provider" hint={preset.note}>
              <Select
                value={settings.providerId}
                onChange={event => applyProvider(event.target.value)}
              >
                {providerPresets.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="模型">
              <Select
                value={settings.model}
                onChange={event => patch({ model: event.target.value })}
              >
                {preset.models.map(model => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Base URL" hint="请求将直接从你的浏览器发出">
            <div className="relative">
              <Globe
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mist-600"
                strokeWidth={1.5}
              />
              <Input
                value={settings.baseUrl}
                onChange={event => patch({ baseUrl: event.target.value })}
                spellCheck={false}
                className="pl-11 font-mono text-[13px]"
              />
            </div>
          </Field>

          <Field label="API Key" hint="只存在你的账号下，AI 解读会用它去调模型">
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mist-600"
                strokeWidth={1.5}
              />
              <Input
                type={showKey ? 'text' : 'password'}
                value={settings.apiKey}
                onChange={event => patch({ apiKey: event.target.value })}
                placeholder="sk-…"
                spellCheck={false}
                autoComplete="off"
                className="pr-12 pl-11 font-mono text-[13px]"
              />
              <button
                type="button"
                onClick={() => setShowKey(v => !v)}
                aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-mist-600 transition-colors hover:text-mist-200"
              >
                {showKey ? (
                  <EyeOff className="size-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="size-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </Field>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-mist-200">
                <Thermometer className="size-4 text-brand-400" strokeWidth={1.5} />
                温度
              </span>
              <span className="font-mono text-xs text-mist-500">
                {settings.temperature.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={settings.temperature}
              onChange={event => patch({ temperature: Number(event.target.value) })}
              aria-label="温度"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-hull-lift outline-none"
            />
            <p className="text-xs text-mist-600">越低越稳定，越高越有发散性。默认 0.4。</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <Button size="sm" onClick={testConnection} disabled={testing}>
              <PlugZap className="size-4" strokeWidth={1.5} />
              {testing ? '测试中…' : '测试连接'}
            </Button>
            <span className="flex items-center gap-1.5 text-xs text-mist-600">
              <Cpu className="size-3.5" strokeWidth={1.5} />
              当前：{preset.label} · {settings.model}
            </span>
          </div>

          {notice && (
            <p
              className={cn(
                'rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed',
                notice.startsWith('连接成功')
                  ? 'border-brand-500/25 bg-brand-500/[0.07] text-brand-300'
                  : notice.startsWith('连接失败')
                    ? 'border-red-400/25 bg-red-500/10 text-red-300'
                    : 'border-line bg-white/[0.03] text-mist-400',
              )}
            >
              {notice}
            </p>
          )}
        </Panel>
      </Section>

      <Section title="数据">
        <Panel className="space-y-4 p-5 sm:p-7">
          <div className="flex flex-wrap gap-3">
            <Button variant="ghost" size="sm" onClick={() => fakeAction('导出')}>
              <Download className="size-4" strokeWidth={1.5} />
              导出全部笔记
            </Button>
            <Button variant="ghost" size="sm" onClick={() => fakeAction('导入')}>
              <Upload className="size-4" strokeWidth={1.5} />
              从 Markdown 导入
            </Button>
            <Button variant="ghost" size="sm" onClick={() => fakeAction('清除本地数据')}>
              <Trash2 className="size-4" strokeWidth={1.5} />
              清除本地数据
            </Button>
          </div>

          <div className="flex gap-3 rounded-2xl border border-line bg-white/[0.02] p-4">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-400" strokeWidth={1.5} />
            <p className="text-xs leading-relaxed text-mist-500">
              笔记、日记与这份设置都存在 Supabase 的 Postgres 里，靠数据库上的 RLS
              保证只有你自己读得到（浏览器里那个 anon key 是公开的，它不是权限）。
              本机只留登录态。上面三个按钮还没实现。
            </p>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-line px-4 py-3.5">
            <span className="text-sm text-mist-300">请求直接发往服务商</span>
            <button
              type="button"
              onClick={() => patch({ directRequest: !settings.directRequest })}
              aria-pressed={settings.directRequest}
              className={cn(
                'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
                settings.directRequest
                  ? 'border-brand-500/40 bg-brand-500/35'
                  : 'border-line bg-hull-lift',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 size-4.5 rounded-full bg-white transition-all',
                  settings.directRequest ? 'left-5.5' : 'left-0.5',
                )}
              />
            </button>
          </div>

          <Button
            variant="text"
            size="sm"
            onClick={() => {
              setDraft(defaultSettings)
              setNotice(null)
            }}
          >
            <Check className="size-3.5" strokeWidth={1.5} />
            恢复默认配置
          </Button>
        </Panel>
      </Section>
    </div>
  )
}
