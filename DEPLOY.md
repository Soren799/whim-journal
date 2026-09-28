# 部署：EdgeOne Pages + Supabase

先把结论说清楚：**只用 EdgeOne（静态托管）就够，不需要在 EdgeOne 上跑任何服务端代码。**

```
浏览器  ──① 静态文件（HTML/CSS/JS）──▶  EdgeOne Pages（纯静态托管）
        ──② 数据 / 登录 / 注册──────▶  Supabase（Postgres + Auth + Edge Function）
```

后端的活全在 Supabase：

| 需要后端的地方 | 谁来干 |
| --- | --- |
| 存笔记、日记、设置 | Supabase Postgres（客户端直连，靠 RLS 隔离数据） |
| 账号密码登录 | Supabase Auth |
| 邀请码兑换 + 建账号 | Supabase Edge Function `redeem-invite`（`service_role` 只在服务端） |

EdgeOne 这边只负责「把 `dist/` 里的静态文件发出去」+「刷新子路由不要 404」。
**你之前在 EdgeOne 上部署静态网站的那套流程可以直接复用。**

> 所以顺序是：**先把 Supabase 建好（[`supabase/README.md`](./supabase/README.md)），再来 EdgeOne。**
> 反过来的话，线上会是一个打开就报「缺少 Supabase 环境变量」的站点。

---

## 第 0 步：Supabase 建项目（必做，约 10 分钟）

严格按 **[`supabase/README.md`](./supabase/README.md)** 走完 6 步。那里有每一步的截图级描述，
这里只重复三个最容易漏、漏了就会以「注册永远失败」的形式表现出来的开关：

| 开关 | 设成 | 在哪 |
| --- | --- | --- |
| `redeem-invite` 的 **Verify JWT** | ❌ 关掉 | Edge Functions → redeem-invite |
| **Confirm email** | ❌ 关掉 | Authentication → Sign In / Providers → Email |
| **Allow new users to sign up** | ❌ 关掉 | 同上 |

在**本地**先跑通一遍「兑换邀请码 → 自动进 /app → 写一条 → 刷新还在」，再去部署：

```powershell
Copy-Item .env.example .env.local   # 填入 URL 和 anon key
npm.cmd run dev
```

---

## 第 1 步：代码进 Git 仓库

EdgeOne Pages 从 Git 仓库拉代码构建（推送到分支就自动部署）。GitHub / Gitee 都行。

```powershell
git add .
git commit -m "接入 Supabase"
git remote add origin <你的仓库地址>
git push -u origin main
```

`.env.local` 已经在 `.gitignore` 里，不会被推上去 —— **本来也不该推**，
线上用的是 EdgeOne 里配的环境变量。

---

## 第 2 步：EdgeOne Pages 建项目

控制台 → Pages → 新建项目 → 导入 Git 仓库，然后：

| 配置项 | 值 |
| --- | --- |
| 框架预设 | **Vite** |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| Node.js 版本 | **22.17.1**（见下方说明，别用默认） |

根目录的 **[`edgeone.json`](./edgeone.json)** 里写了同一套配置，会覆盖控制台的同名设置项：

```json
{
  "nodeVersion": "22.17.1",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/*", "destination": "/index.html" }]
}
```

### ⚠️ Node 版本必须手选

Vite 8 要求 **Node ≥ 20.19 或 ≥ 22.12**，而 EdgeOne 预装的版本是：

```
14.21.3   16.20.2   18.20.4   20.18.0   22.11.0   22.17.1   24.5.0
                            ↑ 差一点点     ↑ 差一点点     ↑ 可用
```

`20.18.0` 和 `22.11.0` 都**低于** Vite 8 的下限，用它们构建会失败。
能用的只有 **`22.17.1`** 和 **`24.5.0`** —— 本项目用 `22.17.1`（跟本地开发环境最接近）。

`nodeVersion` 必须写全 `major.minor.patch`；平台没有的版本号会直接报
`Failed to switch to Node.js ...`。另外**不要**在仓库里放 `.nvmrc` ——
它会覆盖 `edgeone.json` 里的设置，而且切过去之后拿不到预装的包管理器。

### 关于那条 `rewrites`

`{"source": "/*", "destination": "/index.html"}` 是 EdgeOne 专门识别的一种写法：
它被当作 **SPA fallback** 处理 —— 请求先匹配静态资源和函数，**都没命中才**返回
`/index.html` 交给前端路由。所以：

- `/assets/index-xxxx.js` 这类真实存在的文件正常返回，不会被替换成 HTML；
- `/app/notes`、`/app/diary/2026-01-01` 这种前端路由，直接刷新也能打开。

两个容易写错的地方：

1. 字段名是 **`source` / `destination`**（不是 Vercel 之外的 `src` / `dest`）；
2. SPA fallback 要写成 **`"/*"`**（原文 `/*` 通配），而不是 `"/.*"` 正则。

### 如果深链刷新仍然 404

EdgeOne 关于「rewrites 能不能给 SPA 兜底」的说法在新旧文档里是变过的
（旧文档写「不支持 SPA 前端路由重写」，新文档专门有 SPA fallback 一节）。
如果实测下来这条规则不生效，最稳的退路是**改用哈希路由**，任何静态托管都能跑：

```tsx
// src/main.tsx
import { HashRouter } from 'react-router-dom'
...
<HashRouter>{/* ... */}</HashRouter>
```

代价是地址栏变成 `https://你的域名/#/app/notes`。改完重新部署即可，其余代码不用动。

---

## 第 3 步：配环境变量（不配就是白屏）

项目设置 → **环境变量**，加两条（就是 `.env.local` 里那两条）：

| 变量名 | 值 |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://xxxxxxxxxxxx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | `eyJhbGciOi...`（anon / public 那一根） |

要点：

- **变量名必须带 `VITE_` 前缀**，否则 Vite 不会把它打进前端产物；
- 值会被**构建时静态替换**进 `dist/`，所以改完变量**必须重新部署一次**才生效
  （EdgeOne 的说明是：变量改动只影响之后的部署）；
- 支持直接把整个 `.env` 文件内容粘到变量名输入框，平台会自动解析；
- ⚠️ **绝对不要**把 `service_role` key 配到这里。它绕过所有 RLS，
  配上去等于把整个数据库公开 —— 它只该待在 Supabase 的 Edge Function 环境里。

---

## 第 4 步：上线后自测清单

按顺序点一遍，任何一条不对都对应一个已知原因（见下一节）：

1. **首页**能打开，海面动效正常；
2. 直接访问 `https://你的域名/app/notes` —— 应该被送去 `/unlock`（不是 404）；
3. 在 `/unlock` 用邀请码注册：填 `WHIM-MOON-2F7K` + 至少 8 位密码 → 应该自动进 `/app`；
4. 写一篇笔记 → 刷新页面 → 内容还在；日记同理（「记下这一笔」后刷新）；
5. 在 `/unlock` 用刚分配的账号名 + 密码登录；
6. 换个浏览器（或隐身窗口）访问 `/app/notes` → 应该被拦到 `/unlock`；
7. 回 Supabase 的 SQL Editor 核对：

```sql
select code, username, used_at, used_by from public.invites where used_at is not null;
select * from public.profiles;
select kind, title, entry_date, updated_at from public.notes order by updated_at desc;
```

---

## 常见问题

**线上白屏，控制台报「缺少 Supabase 环境变量」**
→ 环境变量没配，或配完没有重新部署。变量只对**新的部署**生效。

**构建失败，日志里出现 Node 版本相关报错**
→ Node 版本没选到 `22.17.1`（或 `24.5.0`）。见第 2 步。

**注册时提示「服务暂时不可用」**
→ 九成是 `redeem-invite` 的 `Verify JWT` 没关。去 Edge Functions 看一眼。

**注册看起来成功，但登录说邮箱未验证**
→ `Confirm email` 没关。关掉之后，把 `Authentication → Users` 里那个用户删掉重建。

**登录说「账号名或密码不对」，但密码肯定没输错**
→ 检查账号名有没有打错。前端会把账号名拼成 `账号名@whim-journal.local`，
拼错就查不到人。账号名里的 `_` 和 `-` 别打成空格。

**`/app/...` 直接刷新 404**
→ SPA fallback 没生效，见第 2 步的退路方案。

**打开站点报错，Supabase 控制台显示项目已暂停**
→ 免费版项目 7 天不活动会被暂停。去 Dashboard 点一下唤醒，之后正常。
（小圈子偶尔写点东西的用法很容易触发，心里有数就行。）

**数据什么时候丢**
→ 免费版**没有自动备份**。真有要紧内容，定期 `Dashboard → Database → Backups`
或本地 `pg_dump` 拉一份。

---

## 免费额度够不够

- **EdgeOne Pages 免费版**：静态站点的流量与请求不限量，自定义域名 200 个、带免费 SSL、
  每月 500 次构建。本项目**不用** EdgeOne 的 Edge Functions（那条 `rewrites` 是平台内置的
  fallback，不算函数调用），所以日常几乎只消耗流量。
- **Supabase 免费版**：500 MB 数据库 / 5 GB 流量。20 个人写日记，用不到零头。

两边的额度对小圈子来说都远远够用，真正需要留意的是 **Supabase 的 7 天不活动暂停**
和 **没有自动备份**这两件事。
