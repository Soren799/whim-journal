# 接入 Supabase（操作手册）

这份文档是给**你**看的，照着点就行。代码那边已经写好了，你只需要把 Supabase 项目建起来、
跑一遍迁移、部署一个函数，再把两个值填进 `.env.local`。

全程免费版就够，不需要绑卡。

---

## ⚠️ 三个必踩的坑，先说

这三个如果不做，会以「注册永远失败」或「登不进去」或「邀请码形同虚设」的形式表现出来，
而且报错信息不会指向真正的原因。所以先记住：

| 坑 | 症状 | 在哪改 |
| --- | --- | --- |
| **1. Edge Function 的 `Verify JWT` 没关** | 点注册，永远提示服务不可用 | Edge Functions → `redeem-invite` → 关闭 `Verify JWT` |
| **2. Auth 的 `Confirm email` 没关** | 注册看起来成功，但登录说「邮箱未验证」 | Authentication → Sign In / Providers → Email → 关闭 `Confirm email` |
| **3. Auth 还允许自助注册** | 别人不需要邀请码就能自己注册 | 同上那一页 → 关闭 `Allow new users to sign up` |

第 3 条尤其重要：**关掉之后，只有我们的 Edge Function（用 `service_role`）能建账号**，
公开的注册接口被彻底堵死。这才是「邀请制」真正生效的地方，前端那个输入框只是界面。

---

## 第 1 步：建项目

1. 打开 https://supabase.com ，注册/登录
2. `New project`
3. 填：
   - **Name**：`whim-journal`
   - **Database Password**：点 `Generate a password`，然后**存到密码管理器里**
     （这个密码是数据库超级用户的，平时用不到，但丢了就只能重置）
   - **Region**：选离你和朋友最近的。国内的话 `Southeast Asia (Singapore)` 通常最快
   - **Plan**：`Free`
4. 等 1~2 分钟，项目初始化完成

---

## 第 2 步：跑迁移（建表 + 20 个邀请码）

1. 左侧栏 → `SQL Editor` → `New query`
2. 打开本项目里的 **`supabase/migrations/0001_init.sql`**，**整段复制**贴进去
3. 点 `Run`（或按 Ctrl+Enter）

跑完之后验证一下，在同一个 SQL Editor 里执行：

```sql
select count(*) from public.invites;                     -- 应该是 20
select code, username, used_at from public.invites order by created_at;
```

应该看到 20 行，`username` 是 `moon` / `pine` / `ember` … 这样的名字，`used_at` 全是空。

> **想改账号名？** 就直接改 `invites` 表：
> ```sql
> update public.invites set username = '你的名字' where code = 'WHIM-MOON-2F7K';
> ```
> 约束只有一条：`username` 只能是小写字母 / 数字 / 下划线 / 连字符，且以小写字母开头
> （因为它会被拼进合成邮箱）。**发出邀请码之后就别再改了** —— 那是别人登录要用的。

### 顺便确认 RLS 开了

左侧栏 → `Table Editor`，应该能看到 4 张表。再走 `Authentication → Policies`，
确认 `profiles` / `notes` / `user_settings` 各自都有 4 条（或 4 条以内）以 `auth.uid()` 为条件的策略。

**`invites` 表应该一条策略都没有** —— 这是故意的，它对客户端完全关闭。

---

## 第 3 步：部署 Edge Function

1. 左侧栏 → `Edge Functions` → `Create a new function`
2. 名字必须是 **`redeem-invite`**（代码里写死了这个路径，名字不对就调不通）
3. 打开本项目里的 **`supabase/functions/redeem-invite/index.ts`**，整段复制，覆盖掉模板里的示例代码
4. **找到 `Verify JWT` 这个开关，把它关掉** ← 坑 1
5. 点 `Deploy`

这一页上能看到 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY` 两个自动注入的密钥 ——
**不用你配，也不要去复制它们**。`service_role` 一旦出现在前端代码或 Vercel 的环境变量里，
整个数据库就等于公开了。

### 第 3 步 · 续：再部署一个 `ai-review`（日记的 AI 解读）

同样的位置，`Create a new function`，这次：

1. 名字必须是 **`ai-review`**
2. 打开 **`supabase/functions/ai-review/index.ts`**，整段复制覆盖模板代码
3. **`Verify JWT` 这次要保持开着** ← ⚠️ 和第 3 步**相反**
   - `redeem-invite` 关掉它，是因为调用者还没登录（注册前没有人身份）
   - `ai-review` 必须开着，因为它要知道「你是谁」才能读你自己的设置
4. 点 `Deploy`

这个函数**不需要配任何密钥** —— 它用的是每个用户在「设置」页自己填的 API Key
（用调用者的登录身份去读 `user_settings`，RLS 保证只能读到自己的那一行）。

---

## 第 4 步：关掉邮箱验证和自助注册

左侧栏 → `Authentication` → `Sign In / Providers` → 找到 `Email`：

| 开关 | 设成 | 为什么 |
| --- | --- | --- |
| `Enable Email provider` | ✅ 保持开着 | 我们要用它做密码登录 |
| `Confirm email` | ❌ **关掉** ← 坑 2 | 我们的邮箱是合成的，收不到信 |
| `Allow new users to sign up` | ❌ **关掉** ← 坑 3 | 堵死自助注册，只留邀请码这条路 |

> 关掉 `Allow new users to sign up` 之后，`signInWithPassword`（登录）不受影响，
> 而 Edge Function 里的 `auth.admin.createUser` 用的是 `service_role`，也不受影响。
> 所以效果正好是我们要的：**只有拿到邀请码的人能进**。

---

## 第 5 步：填环境变量

1. 左侧栏 → `Settings` → `API`
2. 复制两个值：
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / public** 那一栏（**不是** `service_role`！）→ `VITE_SUPABASE_ANON_KEY`
3. 在项目根目录：

```powershell
Copy-Item .env.example .env.local
```

4. 打开 `.env.local`，把两行填上：

```
VITE_SUPABASE_URL=https://你的项目ref.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

5. **重启 dev server**（Vite 只在启动时读 `.env.local`）：

```powershell
npm.cmd run dev
```

---

## 第 6 步：验证

打开 http://127.0.0.1:5173/unlock ，走一遍注册：

1. 页面默认是**登录**模式，点下面那条「用邀请码注册」切过去
2. 填邀请码 `WHIM-MOON-2F7K`、设一个至少 8 位的密码、昵称可以留空
3. 提交 → 建号成功后会**自动登录**并进到 `/app`，列表页上方能看到账号名（`@moon`）
4. 写一条试写：日记页「记下这一笔」，或者新建一篇笔记，刷新页面内容应该还在
5. 退出登录（右上角菜单 → 退出），再用 `moon` + 刚才那个密码登一次 → 应该进得去

然后回 Supabase 检查：

```sql
select code, username, used_at, used_by from public.invites where code = 'WHIM-MOON-2F7K';
-- used_at 应该有时间了，used_by 应该是一个 uuid

select * from public.profiles;
-- 应该有一行，username = 'moon'

select kind, title, entry_date, updated_at from public.notes;
-- 应该有刚刚写的那几条
```

**再试一次同一个邀请码** —— 应该被拒绝，提示「邀请码无效或已被使用」。
这一条是在验证那个原子占用逻辑，值得试。

跑通之后就可以上线了，步骤见 **[`../DEPLOY.md`](../DEPLOY.md)**。

---

## 常见问题

**注册报「服务暂时不可用」**
→ 九成是坑 1（`Verify JWT` 没关）。去 Edge Functions 看一眼。

**注册成功但登录说邮箱未验证**
→ 坑 2。关掉 `Confirm email`，然后删掉那个用户重建（`Authentication → Users` 里删）。

**登录说「账号或密码不对」，但密码肯定没错**
→ 检查一下账号名是不是输错了。登录时前端会把账号拼成 `账号@whim-journal.local`，
拼错了 Supabase 就查不到人。注意账号名里的 `_` 和 `-` 不要打成空格。

**Edge Function 报「邮箱地址无效」**
→ 说明 Supabase 不接受 `whim-journal.local` 这个域名。改两个地方：
`supabase/functions/redeem-invite/index.ts` 和 `src/lib/supabase.ts` 里的 `EMAIL_DOMAIN`，
换成 `whim-journal.com` 之类，重新部署。**两处必须一致**，否则注册完登不进去。

**想加第 21 个人**
→ 在 SQL Editor 里加一行就行，没有硬性上限：
```sql
insert into public.invites (code, username) values ('WHIM-NEW-0001', 'newname');
```

---

## 关于免费版

- **项目 7 天不活动会被暂停**。你这个「朋友专属、偶尔写写」的用法很容易触发。
  表现是打开网站报错，需要去 Dashboard 点一下唤醒。这是免费版最烦人的一点。
- **没有自动备份**。别人的日记在里面，建议你偶尔手动导一份：
  Dashboard → `Database` → `Backups`，或本地装 `pg_dump` 定期拉。
- 额度：500 MB 数据库 / 5 GB 流量 / 50,000 月活。20 个人写日记，用不到零头。
