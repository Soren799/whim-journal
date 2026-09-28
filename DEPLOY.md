# 部署：EdgeOne Pages + Supabase

先把结论说清楚：**EdgeOne 这边只做静态托管，不需要跑任何服务端代码。**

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

顺序：**先把 Supabase 建好（[`supabase/README.md`](./supabase/README.md)），再来 EdgeOne。**
反过来的话，线上会是一个打开就报「缺少 Supabase 环境变量」的站点。

---

## 第 0 步：Supabase 建项目（约 10 分钟）

严格按 **[`supabase/README.md`](./supabase/README.md)** 走完 6 步。三个最容易漏、漏了就表现为「注册永远失败」的开关：

| 开关 | 设成 | 在哪 |
| --- | --- | --- |
| `redeem-invite` 的 **Verify JWT** | ❌ 关掉 | Edge Functions → redeem-invite |
| **Confirm email** | ❌ 关掉 | Authentication → Sign In / Providers → Email |
| **Allow new users to sign up** | ❌ 关掉 | 同上 |

在**本地**先跑通一遍「兑换邀请码 → 进 /app → 写一条 → 刷新还在」，再去部署。

---

## 第 1 步：代码进 Git 仓库

EdgeOne 的几种部署方式都从 Git 仓库出发（即使是 CLI 上传，仓库也是代码的源头）。

```powershell
git add .
git commit -m "..."
git remote add origin <你的仓库地址>
git push -u origin main
```

`.env.local` 已在 `.gitignore` 里，不会被推上去 —— 线上用的是构建时注入的值。

---

## 第 2 步：部署到 EdgeOne

### 方式一：GitHub Actions（推荐，仓库里已经配好）

`.github/workflows/deploy-edgeone.yml` 已经写好：push 到 `main` 就自动构建 + 部署。

它需要**一个** Secret：

1. EdgeOne Pages 控制台（**项目列表那一层，不要进项目**）→ **`API Token`** → 创建
   - 有效期建议选 **`1 year`**（自动部署要长期用；放在 GitHub Secret 里是安全的）
2. GitHub 仓库 → `Settings → Secrets and variables → Actions` → `New repository secret`
   - Name：`EDGEONE_API_TOKEN`
   - Secret：粘贴上面那串

> ⚠️ **粘贴时要干净**：从网页复制 token 很容易带上**尾随空格或换行**，
> 或者只复制到一半。这种错误的表现是部署日志里报
> `Invalid EDGEONE_PAGES_API_TOKEN` —— 名字和位置都对，**只是值不对**。
> 稳妥做法：先粘到记事本里看一眼（应该是一整行、首尾无空白），再复制过去。

之后每次 `git push` 就自动部署；也可以在 Actions 页面手动点一次触发。

### 方式二：本机一条命令（应急 / 首次上线）

```powershell
npm.cmd run build
Copy-Item edgeone.json dist\edgeone.json -Force     # ← 别漏，SPA fallback 靠它
npx edgeone@latest makers deploy ./dist -n whim-journal -t <API Token> --json
```

项目不存在会自动创建（**但注意下面的「坑 1」**）。

### 方式三：EdgeOne 控制台接 Git 仓库（备选）

控制台新建项目 → 导入 Git 仓库 → 授权 → 选仓库。**注意坑 2**（Node 版本）。

---

## ⚠️ 三个必须知道的坑（都是实际踩过的）

### 坑 1：项目区域必须是 `overseas`，否则要备案

EdgeOne 的项目有「加速区域」，三个取值：

| 区域值 | 中文名 | 绑自定义域名要备案吗 |
| --- | --- | --- |
| `mainland` | 中国大陆可用区 | **要** |
| `global` | 全球可用区（**含**中国大陆） | **要** |
| **`overseas`** | 全球可用区（**不含**中国大陆） | **不用** ← 我们要的 |

**坑在于：`edgeone makers deploy -n <新项目名>` 自动创建项目时，用的是 `global`。**
带着这个区域，去控制台加自定义域名就会被要求「先完成实名认证 / 域名备案」。

要显式建成 `overseas`，只能用 SDK 先建项目（CLI 没有这个参数）：

```js
import { Makers } from '@edgeone/makers-sdk'
const makers = new Makers({ token: process.argv[2] })
await makers.projects.create({ name: 'whim-journal', area: 'overseas' })
```

建好之后再用 CLI `deploy -n whim-journal`，它会复用这个项目。

> 改区域只能靠新建项目 —— SDK 的 `projects.update` 不接受 `area` 字段。

### 坑 2：上传型项目的 `edgeone.json` 不能写构建相关配置

`edgeone.json` 里如果写了 `buildCommand` / `outputDirectory` / `nodeVersion`，平台会以为这是个**需要构建的源码项目**，于是在你上传的 `dist` 里找 `package.json` 去跑 `npm run build` —— 而那里只有构建产物，于是：

```
npm error enoent Could not read package.json
[builder] "npm run build" failed, exit code 254
```

**上传型项目只留 `rewrites` 就够了：**

```json
{
  "rewrites": [{ "source": "/*", "destination": "/index.html" }]
}
```

（这条 `rewrites` 是 EdgeOne 专门识别的 **SPA fallback**：请求先匹配静态资源和函数，都没命中才返回 `index.html`，前端路由的深链刷新才不会 404。字段名必须是 `source` / `destination`，路径写成 `/*`。）

### 坑 3：预设域名（`*.edgeone.dev`）在大陆访问必然 401

响应头会写 `X-EOP-MSG: eo_time missing`。这是区域策略，不是部署坏了：

- `overseas` 区域：**非中国大陆网络可直接访问，中国大陆网络返回 401**
- 含大陆的区域：只能用系统生成的**预览链接**（3 小时过期）

**所以必须绑自定义域名**，绑完才不会 401。

---

## 第 3 步：绑自定义域名

> ⚠️ **绑域名需要先在控制台完成账号实名认证**。EdgeOne 免费套餐自 2025-06-23 起，
> 无论用不用中国大陆节点，**新增域名都必须实名**（政策收紧前已添加的域名不受影响）。
> 国际站的实名还有一个额外限制：**只接受与「账号注册地」一致的证件**。

步骤：

1. EdgeOne Pages 控制台 → 你的项目 → **「域名管理」** → **「添加自定义域名」**
2. 建议用**子域名**（如 `www.你的域名.com`）—— 根域名冲突风险更高
3. 按提示加 **CNAME 记录**：
   - 记录类型 `CNAME` · 主机记录 `www` · 记录值 `xxxx.你的域名.dns.edgeone.site.` · TTL `600`
   - 域名 DNS 若也托管在 EdgeOne，通常可以一键添加
4. 点「验证」→ 通过后自动签发免费 SSL 证书

**如果报「域名已经在其他腾讯云加速平台存在」**：说明这个域名底下还有旧的 EdgeOne 站点占用，换个更深的子域名（如 `journal.你的域名.com`）通常就能绕过去。

---

## 第 4 步：上线后自测清单

1. **首页**能打开，海面动效正常；
2. 直接访问 `https://你的域名/app/notes` —— 应被送去 `/unlock`（**不是 404**，这条验的是 SPA fallback）；
3. 用邀请码注册 → 自动进 `/app` → 写一条 → 刷新还在；
4. 换个浏览器（未登录）访问 `/app/notes` → 应被拦到 `/unlock`；
5. 回 Supabase 的 SQL Editor 核对：

```sql
select code, username, used_at, used_by from public.invites where used_at is not null;
select * from public.profiles;
select kind, title, entry_date, updated_at from public.notes order by updated_at desc;
```

---

## 常见问题

**线上白屏，控制台报「缺少 Supabase 环境变量」**
→ 环境变量没注入。用 Actions/CLI 方式的话是在**构建时**写进产物的，确认构建时带了 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`。

**构建失败，日志里出现 Node 版本相关报错**
→ 只在「方式三」（EdgeOne 接 Git 仓库）会遇到：Vite 8 要求 Node ≥ 20.19 或 ≥ 22.12，而 EdgeOne 预装的 `20.18.0` / `22.11.0` 都差一点，必须手选 `22.17.1` 或 `24.5.0`。用 Actions/CLI 不涉及。

**部署报 `npm error enoent Could not read package.json`**
→ 见「坑 2」，`edgeone.json` 里删掉构建相关配置。

**预设域名打开 401（`eo_time missing`）**
→ 见「坑 3」，绑自定义域名即可。

**注册时提示「服务暂时不可用」**
→ 九成是 `redeem-invite` 的 `Verify JWT` 没关。

**注册看起来成功，但登录说邮箱未验证**
→ `Confirm email` 没关。关掉之后，把 `Authentication → Users` 里那个用户删掉重建。

**`/app/...` 直接刷新 404**
→ SPA fallback 没生效：确认 `dist/edgeone.json` 存在且内容只有 `rewrites`。实在不行改用 `HashRouter`（只动 `src/main.tsx` 一处）。

**数据什么时候丢**
→ Supabase 免费版**没有自动备份**，且项目 **7 天不活动会被暂停**（去 Dashboard 唤醒即可）。

---

## 免费额度够不够

- **EdgeOne Pages 免费版**：静态站点流量与请求不限量；每月 **500 次构建**、40 个项目。本项目不用 EdgeOne 的函数，日常几乎只消耗流量。
- **Supabase 免费版**：500 MB 数据库 / 5 GB 流量。20 个人写日记用不到零头。

真正要留意的是 **Supabase 的 7 天不活动暂停**和**没有自动备份**。
