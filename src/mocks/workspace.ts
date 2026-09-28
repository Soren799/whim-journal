import type { ProviderPreset, Settings } from '@/types'

export const providerPresets: ProviderPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    note: '兼容 OpenAI 协议，最通用的选择。',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    note: '中文表现好，价格便宜。',
  },
  {
    id: 'moonshot',
    label: 'Moonshot',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k'],
    note: '长上下文友好，适合喂整本笔记。',
  },
  {
    id: 'custom',
    label: '自定义（兼容 OpenAI）',
    baseUrl: 'https://your-endpoint.example/v1',
    models: ['your-model-name'],
    note: '任何兼容 OpenAI /chat/completions 的服务。',
  },
]

export const defaultSettings: Settings = {
  providerId: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  temperature: 0.4,
  directRequest: true,
}
