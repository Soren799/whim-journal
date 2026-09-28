/// <reference types="vite/client" />

/** 只有 VITE_ 开头的变量才会被 Vite 注入到客户端 —— 这也意味着它们都是公开的。 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
