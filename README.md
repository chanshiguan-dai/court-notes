# 场上手记 · Court Notes

个人篮球训练计划、比赛复盘与成长记录。打开 GitHub Pages 发布网址即可使用。

## 使用方式

- 训练项目逐项勾选，支持比赛与训练复盘、成长统计、记录搜索、JSON 导入导出。
- 默认保存在浏览器本地。点击「GitHub 同步」，支持连接独立的私有日志仓库 chanshiguan-dai/court-notes-data。
- 在 GitHub 设置中创建细粒度 Personal Access Token，仓库范围仅选 court-notes-data，Contents 权限 Read and write；将其输入网站中的同步界面。令牌仅保留在当前页面内存中，刷新后需重新连接，不会写入仓库。
- 连接后在私有仓库的 journal.json 同步日志。未连接时新增或修改的记录保留在本机，连接后可同步。
- 不要向公开仓库上传个人日志或任何令牌。

## 开发构建
`npm install` 后运行 `npm run build` 重新生成 index.html。
GitHub Pages 可直接从 main 分支根目录部署 index.html，无需服务器。
