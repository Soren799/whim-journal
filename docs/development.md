# Whim Journal 开发参考

[项目首页](../README.md) · [数据库与登录](../supabase/README.md) · [部署手册](../DEPLOY.md)

## 路由与页面

[路由表](../src/App.tsx)使用 React Router。进入受保护页面前，[AuthGuard](../src/components/AuthGuard.tsx) 检查登录状态。直接打开深层链接时，静态托管需要把路径交还给前端路由，配置见 [edgeone.json](../edgeone.json)。

| 路径 | 用途 |
| --- | --- |
| `/` | 欢迎页。首屏显示动态背景与入口，第二屏随滚动展开灯塔照片 |
| `/unlock` | 用账号名和密码登录，或用邀请码注册。已登录时跳转到个人空间 |
| `/app` | 跳转到 `/app/notes` |
| `/app/notes` | 切换日记和笔记，用 `?tab=` 保留当前列表，在列表内搜索 |
| `/app/notes/:id` | 编辑纯文本笔记 |
| `/app/diary` | 给今天的日记追加一笔 |
| `/app/diary/:date` | 查看或编辑指定日期，例如 `/app/diary/2026-04-18` |
| `/app/settings` | 配置模型、测试连接、管理数据 |

## 数据与登录

- [数据库迁移](../supabase/migrations/0001_init.sql)定义业务表与行级安全策略（RLS）。修改表结构时，同时检查读写策略，分别验证当前用户、其他账号和未登录状态。
- 前端构建会包含 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`。服务端的 `service_role` 只用于受信任的后端环境，不能写进 `VITE_` 变量。
- 按后端指南关闭开放注册。注册由 [redeem-invite](../supabase/functions/redeem-invite/) 处理，登录态由 [auth.ts](../src/lib/auth.ts) 管理。当前使用合成邮箱，没有自助邮件找回密码流程。
- [store.ts](../src/lib/store.ts) 管理笔记、日记与设置。日记按天保存，更新时比对 `updated_at`。如果另一台设备先保存了改动，应用会报告冲突。保留未提交的文字，刷新后再合并修改。
- 其他设备的修改需要刷新才能看到。断网时无法保存，网页端目前没有数据导入或导出功能。设置中的清空操作会同时删除笔记和日记。

## 可选的 AI 解读

日记页可以针对当天记录生成回顾并继续提问。每个账号在设置里填写自己的服务地址、模型和密钥。测试连接会实际请求所选模型。

模型密钥以明文存入 `user_settings.api_key`，访问受数据库策略控制。[ai-review](../supabase/functions/ai-review/index.ts) 读取设置，调用所选模型服务，并使用该密钥进行认证。使用前请确认服务地址可信，并考虑是否愿意将当天的内容交给该服务处理。

## 界面与素材来源

- [React Bits](https://www.reactbits.dev/) 的 TypeScript 与 Tailwind 版本组件位于 [src/components/reactbits](../src/components/reactbits/)。各文件保留来源和修改说明。欢迎页使用 MicroSlats、BlurText、ScrollVelocity 和 ScrollExpand。全屏 WebGL 背景应避免重复挂载，移动端需检查滚动帧率和减弱动效设置。
- [页面样式](../src/index.css)中的按钮改编自 [Uiverse](https://uiverse.io/)。`.btn-halo` 基于 [dexter-st](https://uiverse.io/dexter-st) 的 `cowardly-eel-21`，`.btn-ghost` 基于 [KhaledMatalkah](https://uiverse.io/KhaledMatalkah) 的 `old-emu-32`。
- [灯塔照片](../public/scenery.jpg)来自 Unsplash。[备用图片](../public/media/)中的 `flow-purple.jpg` 由 Pawel Czerwinski 拍摄，另五张来自 React Bits 的 FlexCarousel 示例所列 Unsplash 素材。页面使用本地图片路径。
