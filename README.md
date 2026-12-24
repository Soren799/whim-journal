# Whim Journal · 日记与笔记

一个需要邀请码的私人写作空间。把一天里不同时间的心情写进日记，把随时想翻看的内容放进笔记。

**[搭建自己的空间](supabase/README.md)**　·　[部署网站](DEPLOY.md)　·　[开发参考](docs/development.md)　·　[Android 本地版](https://github.com/Soren799/whim-diary)

![Whim Journal 欢迎页，深紫色动态背景上的品牌标题与进入空间按钮](docs/images/landing.jpg)

## 在这里可以做什么

- **写日记**　每天一篇，按时间追加多条记录，为每一笔标记心情。
- **记笔记**　用纯文本保存想法。在列表里切换日记和笔记，搜索标题或正文。
- **回顾一天**　可选的 AI 解读支持围绕当天记录继续提问。启用前需要配置自己的模型服务和 API 密钥。发起解读时，当天的记录会发送给所选服务。

已有账号可直接登录，新用户需要邀请码。网页版的数据保存在所部署的 Supabase 项目中，与独立的 Android 本地版不自动同步。

## 本地运行

使用 Node.js 22.12 或更新的 22.x 版本，在项目根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开终端给出的地址即可预览欢迎页。要使用登录、日记和笔记功能，还需完成以下设置。

1. 按[后端指南](supabase/README.md)创建 Supabase 项目，初始化数据库、访问策略和邀请码函数。
2. 将 [.env.example](.env.example) 复制为 `.env.local`，填写 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`。请勿将服务端 `service_role` 密钥放进前端配置。
3. 重启开发服务，打开 `/unlock`，使用生成的邀请码注册。

运行 `npm run lint` 检查代码，`npm run build` 检查类型并构建，`npm run preview` 预览产物。当前开发配置关闭了热更新，修改页面后请手动刷新。

## 项目结构

前端使用 React、TypeScript、Vite 和 Tailwind CSS。Supabase 提供登录、数据库与 Edge Functions。

| 位置 | 用途 |
| --- | --- |
| [src/pages](src/pages/) | 欢迎页、登录、列表、编辑器与设置 |
| [src/lib](src/lib/) | 登录状态、数据访问与模型调用 |
| [supabase](supabase/) | 数据库配置、邀请码兑换与日记解读 |
| [开发参考](docs/development.md) | 路由、组件来源、数据读写和权限说明 |

[更新记录](https://github.com/Soren799/whim-journal/commits/main/)　·　[部署记录](https://github.com/Soren799/whim-journal/actions/workflows/deploy-edgeone.yml)

## 参与开发与许可

[开发与发布](CONTRIBUTING.md) · [变更记录](CHANGELOG.md) · [第三方组件与素材](THIRD_PARTY.md)

本项目的原创代码采用 [MIT 许可证](LICENSE)。第三方组件与素材保留各自的许可条款。
