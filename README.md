# 侧栏便签

在 DSH 左侧栏加入「便签」入口，打开一块随手记。输入后稍等片刻会自动保存，重启 DSH 后内容仍在。

## 安装

在 DSH 的「插件 → 添加插件」中粘贴仓库地址 `https://github.com/qingz3416/dsh-sidebar-notes`，或通过插件市场的「侧栏便签」条目安装。

## 使用

1. 在左侧栏点击「便签」（英文界面为 `Notes`）。
2. 直接在主区域写字；输入框右下角显示「正在保存…」「已保存」或「保存失败」。
3. 点击右上角「复制全文」可把当前便签复制到剪贴板。

## 数据与边界

- 便签保存在当前 DSH 数据目录：`$DSH_HOME/sidebar-notes/note.json`（默认 `~/.dsh/sidebar-notes/note.json`）。同一 DSH 数据目录下共用一份。
- 内容不会进入会话记录、上下文或模型请求，也不会上传到外部服务；界面只在本机 DSH 的同源认证路由中读写便签。
- 上限为 256 KB（UTF-8）；超出后会提示「超出长度上限」，不会覆盖上一次已保存的内容。
- 写入先落到同目录临时文件，再原子替换正式文件。需要清空便签时，在编辑区删掉内容并等待状态回到「空白便签」，或关闭 DSH 后删除上述文件。
- 停用或卸载插件不会自动删除已有便签文件。
- 多个窗口同时编辑同一份便签时，以最后一次保存为准，不提供实时同步。

## 实现

- Host 通过 `ctx.connection.fetch.register` 注册需要登录的精确路由 `/api/sidebar-notes/note`，提供 `GET` / `POST`。
- Client 在 `main` 槽注册 `sidebar-notes` 面板，并在 `sidebar.panellist` 槽注册同名入口。
- 界面文本通过 Client locale 服务提供中文与英文；容器、控件和状态色只使用 DSH 主题 token。
- 兼容当前运行的 DSH `0.3.0-rc.4`（`engines.dsh: ^0.3.0-rc.4`）。

## 测试

```sh
node test/host.test.mjs
node test/client.test.mjs
```
