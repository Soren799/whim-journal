# 开发与发布

默认分支为 `main`。从最新主分支创建 `feat/功能名`、`fix/问题名` 或 `docs/文档名`，短名称使用小写英文与连字符，例如 `fix/mobile-layout`。

## 提交与验证

1. 使用 Node.js 22.12 或更新的 22.x 版本，运行 `npm ci`。
2. 每次提交集中解决一个问题。提交标题使用 `类型: 中文摘要`，例如 `fix: 修复小屏页面横向滚动`。常用类型为 `feat`、`fix`、`docs`、`style`、`refactor`、`test`、`chore`、`ci`。
3. 运行 `npm run check`，再用 `git diff --cached` 检查待提交文件。截图使用示例数据，密钥和个人配置留在本地。
4. 向 `main` 发起拉取请求会运行 [Verify](.github/workflows/verify.yml)。也可以在 Actions 中手动运行。该检查只读代码，不部署、不签名、不发布。

可选的[提交模板](.gitmessage)可通过 `git config --local commit.template .gitmessage` 在当前仓库启用。运行不带 `-m` 的 `git commit` 时可见。

## 版本

版本格式为 `主版本.次版本.修订号`。修复使用 `patch`，兼容的新功能使用 `minor`，不兼容的改动使用 `major`。整理文档或调整工具时不用发版。

在工作区干净时执行 `npm version patch --no-git-tag-version`（按需替换为 `minor` 或 `major`），同步更新两个 npm 文件。在 [CHANGELOG.md](CHANGELOG.md) 中记录用户可见的变化，运行检查后一起提交。正式标签使用 `v` 前缀，已发布的标签和附件保持不变。

## 网站部署

向 `main` 推送应用代码、资源或构建配置会自动发布。只修改文档、截图、许可或工作流不会上线。若要单独应用部署配置，在 Actions 中选择部署工作流，从 `main` 手动运行。网站可持续部署，只有确定里程碑时才创建对应标签。
