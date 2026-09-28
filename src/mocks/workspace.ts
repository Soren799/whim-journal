import type { ProviderPreset, Settings } from '@/types'

export const providerPresets: ProviderPreset[] = [
  {
    id: 'zhipu',
    label: '智谱 GLM（有永久免费的模型）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-flash', 'glm-4-air', 'glm-4-plus'],
    note: 'glm-4-flash 永久免费、国内直连，最省事的选择。',
  },
  {
    id: 'siliconflow',
    label: '硅基流动（有永久免费的小模型）',
    baseUrl: 'https://api.siliconflow.cn/v1',
    models: ['Qwen/Qwen3-8B', 'Qwen/Qwen2.5-7B-Instruct', 'THUDM/glm-4-9b-chat'],
    note: '9B 以下小模型永久免费；注册另送 2000 万 token。',
  },
  {
    id: 'modelscope',
    label: 'ModelScope 魔搭（每日免费额度）',
    baseUrl: 'https://api-inference.modelscope.cn/v1',
    models: ['Qwen/Qwen2.5-7B-Instruct'],
    note: '每天约 2000 次免费调用，注册无需实名。',
  },
  {
    id: 'dashscope',
    label: '通义千问（阿里云百炼）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-turbo', 'qwen-plus'],
    note: '新用户每个模型约 100 万 token 免费额度（需实名）。',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    note: '兼容 OpenAI 协议，最通用（国内访问需要代理）。',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    note: '中文表现好，价格便宜（不免费，需充值）。',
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
  providerId: 'zhipu',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
  apiKey: '',
  model: 'glm-4-flash',
  temperature: 0.4,
  directRequest: true,
}
