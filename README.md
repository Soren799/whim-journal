# Whim Journal · 日记 + 笔记

一个只在小圈子里流转的「日记 + 笔记」空间。

> **状态：已接入 Supabase，可以部署。**
>
> 界面（路由、排版、动效）与数据读写都已接完：页面直接读写 Supabase 的 Postgres，
> 未登录访问 `/app/*` 会被送去 `/unlock`，邀请码兑换由 Edge Function 完成。
> 本机只留登录态。
>
> - 建库 / 邀请码 / 注册流程 → **[`supabase/README.md`](./supabase/README.md)**
> - 部署上线 → **[`DEPLOY.md`](./DEPLOY.md)**

## 快速开始

```bash
npm install
cp .env.example .env.local   # 然后填入 Supabase 的 URL 和 anon key
npm run dev
```

打开终端提示的地址（默认 http://127.0.0.1:5173 ）即可。

> 还没配 `.env.local` 时站点仍能打开：首页与静态界面照常，只是在需要动数据的地方
> （`/unlock` 登录注册、`/app/*` 读写）会显示一条明确的中文提示，告诉你缺什么、
> 去哪填。`src/lib/supabase.ts` 因此在模块顶层**不**抛错 —— 它现在会被首页间接依赖。

其它脚本：

```bash
npm run build     # tsc -b && vite build
npm run preview   # 预览构建产物
npm run lint      # oxlint
```

## 技术栈

| 项 | 选择 |
| --- | --- |
| 构建 | Vite 8 |
| 框架 | React 19 + TypeScript |
| 样式 | Tailwind CSS v4（`@tailwindcss/vite`，无配置文件，设计变量写在 `@theme` 里） |
| 路由 | React Router v6（`react-router-dom@6`） |
| 后端 | Supabase（Postgres + Auth + Edge Functions），免费版 |
| 图标 | `lucide-react` |
| 动效 | 纯 CSS 为主 + `motion` + `gsap` + `ogl`（都只被 React Bits 的组件使用） |
| 字体 | 系统字体栈（Inter → 中文系统字体），不加载任何外部字体 |

## 目录结构

```
src/
├─ main.tsx                 入口：BrowserRouter + StrictMode
├─ App.tsx                  路由表
├─ index.css                Tailwind 入口、设计 token、动效与组件类
├─ types/index.ts           Note（TextNote | DiaryNote）/ Mood / DiaryEntry / Settings
├─ lib/
│  ├─ cn.ts                 className 合并
│  ├─ format.ts             日期、时刻、字数等格式化
│  ├─ mood.ts               五档心情常量
│  ├─ note.ts               noteText / noteExcerpt
│  ├─ supabase.ts           客户端 + 合成邮箱；配置缺失时导出 supabaseConfigError
│  ├─ auth.ts               登录态（useAuth）/ signIn / signOut
│  ├─ store.ts              notes、user_settings 两张表的读写
│  ├─ ai.ts                 调 Edge Function 做 AI 解读 / 测试连接
│  ├─ functions.ts          Edge Function 错误正文的读取
│  └─ useAsync.ts           查一次、可重查的小 hook
├─ mocks/
│  └─ workspace.ts          Provider 预设与默认设置（notes.ts 已无人引用）
├─ components/
│  ├─ reactbits/            React Bits 组件（见下方「动效来源」）
│  ├─ ui/                   Button / Panel / Badge / Input / EmptyState / MoodPicker / ConfirmDialog
│  ├─ AppShell.tsx          /app 布局：内容居中 + 右上角的覆盖式导航菜单
│  ├─ AuthGuard.tsx         /app 的登录守卫 + 已登录时不让进 /unlock
│  ├─ AsyncStates.tsx       Loading / LoadError
│  ├─ Background.tsx        纯色 + 一处极淡径向渐变 + 极淡噪点
│  └─ BrandMark.tsx         品牌标记（单色描边）
└─ pages/                   6 个页面，与路由一一对应

public/
├─ scenery.jpg              首页第二屏的夜景灯塔
└─ media/                   备用的六张图（见下方「图片素材」）

supabase/                   后端（见 supabase/README.md 的操作手册）
├─ migrations/0001_init.sql 建表 + RLS + 20 个邀请码
├─ functions/redeem-invite/ 注册用的 Edge Function（兑换邀请码 + 建账号）
└─ functions/ai-review/     日记解读用的 Edge Function（用你自己的 Key 调模型）

edgeone.json                EdgeOne Pages 构建配置 + SPA fallback（见 DEPLOY.md）
DEPLOY.md                   部署上线手册（EdgeOne + Supabase）
```

## 路由

| 路径 | 页面 | 说明 |
| --- | --- | --- |
| `/` | 首页 | **两屏**。<br>① 海面 + 品牌名 + 按钮 + 滚动带（`MicroSlats` 铺满整个视口作背景，导航是不吸顶不收缩的普通横条，随页面一起滚走，点 logo 回到顶部）<br>② 风景图从中间展开到满屏（`ScrollExpand`）<br>曾经在风景图之后还有一屏「藏 → 形 → 留」的感性叙事（`DitherVeil` + `FlexCarousel` + `MaskedHeading`），已按需求整段删掉 |
| `/unlock` | 邀请码 / 登录 | 两种用法：默认是「账号名 + 密码」登录；下面那条能切到「邀请码 + 密码 + 昵称」注册。注册走 Edge Function `redeem-invite`，成功后自动登录；已登录时访问它会被送进 `/app` |
| `/app` | — | 重定向到 `/app/notes`（工作台已移除） |
| `/app/notes` | 列表 | 顶栏中间那个悬浮控件切换「日记 / 笔记」（状态存在 URL 的 `?tab=` 上），支持搜索；每行右侧有一个删除键（点击后二次确认） |
| `/app/notes/:id` | 笔记详情 | 纯文本，没有 Markdown、没有预览 |
| `/app/diary` | 日记 · 今天 | 一天一篇，进页面即带好当前时刻 |
| `/app/diary/:date` | 日记 · 指定日期 | 例如 `/app/diary/2026-09-25` |
| `/app/settings` | 设置 | Provider / Base URL / Key / 模型 / 测试连接（真的调一次模型） |

未匹配的路径会重定向回 `/`。`/app` 下面全部要求登录 —— 没登录会被送到 `/unlock`
（`src/components/AuthGuard.tsx`）。注意这只是界面层的守卫，**真正的防线是数据库上的 RLS**。

**二级页面的顶栏**（`src/components/AppShell.tsx`）按页面分两种形态：

| 页面 | 顶栏 |
| --- | --- |
| `/app/notes`（列表） | 三个悬浮控件并排：`[回到首页]` `[日记 / 笔记]` `[菜单]` |
| 其他（日记、笔记详情、设置） | **只有左上角一个「返回」**，不显示首页和菜单按钮，视线全留给内容 |

菜单面板里的「日记 / 设置」在主区，「**退出**」单独放在面板最底部（点了会二次确认）。

**两种模式**（用列表页顶部的一条玻璃分段控件切换，选中的一侧会平滑滑过去，内容随之淡入）

- **笔记**：一段纯文本，没有格式要求，不打标签也能写。
- **日记**：一天一篇，正文由多条「带时间戳 + 可选心情」的记录组成。点进去就已经带好当前时刻，每按一次「记下这一笔」都会把那一刻的时间写进记录里，不需要手动填时间；一天里可以反复记，每条各自带心情，且**每条都能点开单独改、单独删**。

**关于 AI**：日记页有一个「AI 解读」区块 —— 把这一天的记录交给模型，给一段情绪回顾；下面还有一个输入框，可以**围绕这一天继续提问**。调用走 Supabase 的 Edge Function `ai-review`，用的是**每个用户在设置页自己填的 API Key**（各用各的，不共用一份）。设置页里的「测试连接」也是真的会去调一次模型，配错了当场就能看出来。

## 视觉与动效来源

整体取向是**少即是多**：极简主义、大量留白、克制的色彩，全站只有一个低饱和点缀色（暗紫 `#9B8FBF`），其余是中性冷灰阶。高级感来自排版、留白与细节，而不是动效数量。

动效素材由两个社区库提供，代码已内联进本仓库（两者都是 copy-paste 型组件库，不存在运行时依赖）：

**React Bits** — https://www.reactbits.dev/ （MIT + Commons Clause）

| 组件 | 用在哪 | 依赖 |
| --- | --- | --- |
| `MicroSlats` | 首页第一屏的背景：一片在透视里滚动的微竖条海面，指针划过会搅动流体；带一段从地平线滚入的入场 | `ogl` |
| `BlurText` | 首页大标题「Whim Journal」与中文小字「奇想日记」逐字从模糊浮现 | `motion` |
| `ScrollVelocity` | 首页第一屏下方的滚动带：英文向左、中文向右，页面滚动时会加速 | `motion` |
| `ScrollExpand` | 首页第二屏：风景图随滚动从中间一块小矩形展开到满屏；文案浮出时背景同步虚化 | 无 |
| `GlassSurface` | 二级页面里的玻璃件：列表页顶部「日记 / 笔记」的切换控件、详情页的「返回」药丸（真实的边缘折射与色散：SVG 滤镜 + backdrop-filter） | 无 |
| `GradualBlur` | 全站视口底部的渐进模糊：内容滚到边缘时逐渐虚化 | 无 |
| `StaggeredMenu` | 二级页面的导航：右上角那颗玻璃按钮展开覆盖式面板，色块错开滑入、菜单项逐条浮起；左上角 logo 可点回首页 | `gsap` |

**已下载但当前未接入**（源码在 `src/components/reactbits/`，素材在 `public/media/`，随时可以接回首页）：

| 组件 | 能做什么 | 依赖 | 自带视口暂停 |
| --- | --- | --- | --- |
| `DitherVeil` | 一张被抖动遮罩盖住的图，指针划过才揭开一点，松手又缓缓合上 | `ogl` | ✅ |
| `FlexCarousel` | 一排带弧度的图卡，自动轮播 + 可拖动，带标题目录 | `ogl` | ✅ |
| `MaskedHeading` | 把字画进 SVG 的 `clipPath`，再拿这个路径去裁一张铺满的图（「文字即图片」） | `gsap` | ✅ |
| `AnimatedContent` | 内容滚进视口时由 GSAP + ScrollTrigger 触发一段位移淡入 | `gsap` | — |
| `ShinyText` | 一道光缓缓扫过一行小字 | `motion` | ❌ 常驻 |

这些都**没被任何地方 import**，所以不会进任何 chunk、也不增加包体。当初做过一版「第三 ~ 五屏」用它们，
后来按需求把这三屏整个删掉了（首页回到两屏）。

只保留这十二个 —— 先后用过的 `DotGrid`（点阵粒子背景）、`TextType`（打字机）、`SplitText`（GSAP 逐字渐入）、`Topography`（等高线背景）、`DarkVeil`（极暗底背景）、`SpotlightCard`（指针微光卡片）都已按需求移除。

> 挑组件时先看依赖：`Silk`、`LightPillar` 这类要 `three` / `@react-three/fiber` 的一律没用，
> 最终用到的只吃已有的 `ogl`、`gsap` 与 `motion`，**没有引入任何新依赖**。
>
> **一条容易踩的线**：`Topography` 和 `DarkVeil` 曾经铺满整屏做 WebGL 背景，结果**明显卡顿**
> （三个 canvas 同时挂 + 全屏刷新），已撤掉。铺满视口的背景和局部组件不是一回事 ——
> **再加全屏背景之前先想清楚代价**。
>
> `MorphSlider` 也是候选之一，一直没上：它是这批里**唯一没有任何视口暂停**的，离开屏幕也会一直渲染。
> 想上之前先确认这一点。

> `ScrollExpand` 增加了一个原作没有的 `mediaBlur` 属性：覆盖文案淡入的同时把照片虚化，
> 否则亮部照片上的白字会读不清。
> `GlassSurface` 去掉了原作的 `useDarkMode` —— 它跟随系统 `prefers-color-scheme`，
> 浅色系统下会渲染成白玻璃，而本站是强制深色主题。
> 另外给它的 `ResizeObserver` 加了 120ms 防抖：原作在尺寸每次变化时都重建整张 displacement
> map（一段 SVG data URL，要生成、编码、再重新栅格化），容器尺寸连续变化时会明显掉帧。
> `MicroSlats` 只去掉了 Next.js 的 `'use client'`，渲染部分一行未改，配色由调用方传入本站的暗紫。
> `AnimatedContent`、`MaskedHeading`、`ShinyText` 都用显式类型替代了 `React.FC` 与 `React.` 命名空间引用。
> 注意：这些组件的类型原本挂在 `React.FC<Props>` 上，**去掉 `React.FC` 之后必须给参数补回
> `: XxxProps` 标注**，否则默认值会被推断成 `string`（`Topography` 当初就是这么踩到的）。
> `ShinyText` 靠 motion 的 `useAnimationFrame` 一直在跑（不随视口暂停），所以只用在屏眉这种小字上。
> **`DitherVeil` 和 `FlexCarousel` 的默认图原本是 Unsplash 直链，已换成本地 `/media/` 路径** ——
> 否则一旦调用方漏传 `src` / `items`，运行时就会真的发出外部请求，违反本项目的零请求约束。
> 以上改动都在各自文件头注释里写明了。

### 图片素材

全部放在 `public/media/`，**运行时零外部请求**。

| 文件 | 来源 |
| --- | --- |
| `scenery.jpg` | 首页第二屏的夜景灯塔（Unsplash，你亲自挑的）—— **唯一正在使用的** |
| `media/obsidian.jpg` / `media/chrome-flow.jpg` / `media/fins.jpg` / `media/three-forms.jpg` / `media/automaton.jpg` | 取自 React Bits 官方 registry 里 `FlexCarousel` 的 `DEFAULT_ITEMS` —— 作者按组件效果配的一批 Unsplash 图（深色棚拍 / 材质 / 雕塑），顺着 photo id 找到原始出处后下载的 |
| `media/flow-purple.jpg` | 暗紫流线（Unsplash，Pawel Czerwinski） |

`public/media/` 下那 6 张**当前都没被引用**（配套的三屏已删），统一压成 **1600×1067 / q76 / progressive**，
合计约 780 KB。要继续用它们，把三屏接回来即可。

> **为什么不用 Unsplash 上的「紫」**：Unsplash 上高饱和的赛博紫 / 红紫一抓一大把，
> 但和本站那个低饱和的 `#9b8fbf` 天生冲突。最后能用的是一批**几乎无彩色的深色材质图**，
> 反而和暗紫最搭。挑图时先看整体色相，别只看「有没有紫」。

组件源码取自官方 registry 的 `TS-TW` 版本，放在 `src/components/reactbits/`，文件顶部注明了原始出处与所做的**最小改动**（去掉 Next.js 的 `'use client'`、调整类型导入、根节点布局适配等）。

页面按路由做了代码分割。**首页那一包现在约 217 KB / gzip 69 KB**，只剩首屏那片海
（`MicroSlats`）+ 第二屏的展开图。GSAP 只被二级页面的 `StaggeredMenu` 用到，落在 `AppShell` 里。

> 演变过程记一笔：第 3 ~ 5 屏曾经用 `Topography` + `DarkVeil` 铺满整屏做 WebGL 背景，
> 包体到过 287 KB / gzip 97 KB 并且**明显卡顿**；换成局部组件后到过 310 KB / gzip 105 KB，
> 最后三屏整段删掉，回到 217 KB / gzip 69 KB。那几个组件和素材都还留着。

**Uiverse** — https://uiverse.io/ （社区作者，代码已改写以匹配本站配色）

| 样式 | 来源 | 用在哪 |
| --- | --- | --- |
| `.btn-halo` | by [dexter-st](https://uiverse.io/dexter-st) `cowardly-eel-21`（Tags: button, hover） | 首页「进入空间」：hover 时一圈光绕着按钮边缘转（原作是浅色金属底 + 青色光，这里换成深色底 + 暗紫点缀色） |
| `.btn-ghost` | by [KhaledMatalkah](https://uiverse.io/KhaledMatalkah) `old-emu-32`（Tags: button, hover） | 次按钮：细边框 + 一道极淡的斜向光泽（原作白光强度 0.34，这里压到 0.10） |

原先的 `.btn-glow`（霓虹发光）、`.card-aurora`（渐变光晕边框）、`.card-rise`（底部渐变升起）已随多彩渐变一起移除，卡片统一为 `.card`：轻玻璃、细边框、柔和阴影，hover 抬升 2px。

样式定义在 `src/index.css` 的 `@layer components` 中，注释标了原始出处。

### 动效白名单

除上述之外，全站只有这几处微交互：

- 主按钮 hover 提亮、次按钮 hover 光泽
- 卡片 hover 抬升与边框亮起
- 首页首屏那几处：标题逐字浮现（`BlurText`）、滚动带（`ScrollVelocity`）、海面（`MicroSlats`）、
  风景图展开（`ScrollExpand`）

**没有**打字机、3D 翻转、复杂滚动编排。系统开启「减弱动效」时全部自动关闭。

## 数据与边界

**已经做了**：全部路由的界面与动效；`/unlock` 的邀请码注册与账号登录；
`/app/*` 的笔记、日记、设置的读写（走 Supabase，靠 RLS 隔离）；登录守卫。

**仍然不做的**：

- 没有支付、没有第三方登录、没有多端实时同步（别的设备写的要刷新才看得到）；
- 没有离线能力 —— 断网时保存会失败并明确报错，**不会**假装成功，也不会退回假数据；
- AI 只用在「日记解读」这一处，而且用的是**每个用户自己的 Key**；
  `user_settings.api_key` 是明文存在数据库里的（靠 RLS 保护，只有本人读得到），
  但**模型调用发生在 Edge Function 里**，Key 不会随请求发到浏览器之外的地方；
- 设置页的「清除全部数据」是真的（带二次确认，连日记一起删）；「导出 / 导入」还没有做。

### 写数据时的一条约定

笔记详情页和日记页用的是同一个模式：**表单值 = 「用户改过的值」?? 「数据库里的值」?? 默认值**，
不额外存一份完整 state，也不需要 `useEffect` 把查询结果灌回表单 ——
这样既不会把正在输入的内容冲掉，也不会多一轮渲染。
保存成功后重新查一次（笔记页）或直接以本地那份为准（日记页），两边重新对齐。

`src/mocks/notes.ts`（6 篇笔记 + 3 天日记的假数据）现在**没有任何地方引用**，
留着只是留个对照。这份仓库还没有任何 commit，删掉是不可逆的，所以先放着。

## 安全说明（接入后必读）

这套方案里，**前端能看到的东西都是公开的**，请务必理解这一点：

| 东西 | 会不会暴露 | 说明 |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | ✅ 公开 | 就是你的项目地址，无法也不必要隐藏 |
| `VITE_SUPABASE_ANON_KEY` | ✅ **公开** | Vite 会把它打进产物。这是 Supabase 的设计，**不是漏洞** |
| `service_role` key | ❌ **绝不** | 绕过所有 RLS 的万能钥匙。它只存在于 Edge Function 的服务端环境里 |

因为 anon key 必然公开，**唯一的防线是数据库上的 RLS 策略**。漏开一张表，
就等于那张表对全世界开放。`supabase/migrations/0001_init.sql` 里每张业务表都开了 RLS 并配了
`auth.uid() = user_id` 的策略，`invites` 表则对客户端完全关闭（连 select 都没有）。

> **改动数据库结构时，请务必同时检查 RLS。** 新加一张表却忘了开 RLS，是本项目最容易犯、
> 后果也最严重的错误 —— Supabase 默认**不**为新表开启 RLS。

「邀请制」的真正生效点是：**Auth 里关闭了「允许自助注册」**，因此只有持有 `service_role`
的 Edge Function 能创建账号。前端那个邀请码输入框只是界面，绕过它没有用。

> 部署到 EdgeOne 时同理：`VITE_` 变量是在**构建时**被静态写进 `dist/` 的，
> 配在 EdgeOne 的项目设置里并不等于保密 —— 那只是让构建过程拿到值。
> 详见 [`DEPLOY.md`](./DEPLOY.md)。

## 已知事项

- **装完新依赖要重启 dev server**：Vite 的依赖预构建不会热更新，否则会出现 `Invalid hook call` 导致白屏。必要时删掉 `node_modules/.vite` 再 `npm run dev`。
- `npm audit` 会报告 3 条来自 `react-router-dom@6` 传递依赖 `@remix-run/router` 的告警（XSS via open redirect）。本项目的路由全部是静态路径、不把用户输入拼进 URL，不受影响；按需求锁定 React Router v6，未升级到 v7。
- GSAP 目前只被二级页面的导航菜单（`StaggeredMenu`）用到，落在 `AppShell` chunk 里；首页不再依赖它。
- **HMR 目前是关闭的**（`vite.config.ts` 里的 `hmr: false`）。原因：本机环境下 Vite 的 HMR WebSocket 连不上，客户端会每隔几秒 `location.reload()` 一次，表现为页面自己反复刷新。关掉之后页面不会自刷新，代价是改完代码要手动按一次 F5；确认环境正常后删掉那一行即可恢复。
- 系统开启「减弱动效」时，所有动画与滚动入场都会自动关闭。
- **构建需要 Node ≥ 20.19 或 ≥ 22.12**（Vite 8 的硬性要求）。本机是 22.14.0；
  EdgeOne 上必须手选 `22.17.1` 或 `24.5.0` —— 它预装的 `20.18.0` / `22.11.0` 都刚好差一点，
  用它们构建会失败。见 [`DEPLOY.md`](./DEPLOY.md)。
- **前端路由依赖 `edgeone.json` 里的那条 SPA fallback**：在 EdgeOne 上直接打开
  `/app/notes` 这类深链能不能成，取决于 `rewrites` 是否被平台识别为 SPA fallback。
  万一不生效，退路是改用 `HashRouter`（只动 `src/main.tsx` 一处，见 DEPLOY.md）。
- `supabase/README.md` 里写的「免费版 7 天不活动会被暂停」是真的 ——
  表现是打开站点直接报错，去 Dashboard 点一下唤醒即可。
- **没有自助找回密码**：合成邮箱收不到信。谁忘了密码，去 Supabase Dashboard →
  Authentication → Users 里直接改密码（另外注意：在 Dashboard 删掉一个用户后，
  TA 的邀请码仍是「已用」状态，不能拿去重新注册）。
