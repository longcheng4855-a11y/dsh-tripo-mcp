# Tripo 3D MCP · DeepSeek Harness 插件

把 [Tripo Studio](https://www.tripo3d.ai/) 的三维生成与编辑能力接入 DeepSeek Harness，
并提供一个**可视化状态面板**：检查本地桥接、MCP 连接、Tripo 账号和工具清单，
一键重新授权、刷新令牌或重连。登录一次后自动续期，智能体即可直接调用
`mcp__tripo__*` 工具生成、贴图、绑定、动画化和导出 3D 模型。

> A DeepSeek Harness bundle that connects the Tripo Studio MCP server and adds a
> dashboard for connection checks and one-click OAuth re-authorization.

## 面板在哪里

安装并启用后，左侧栏会出现一个**立方体图标**（提示文字 `Tripo 3D`），点击即可打开
整页面板。面板包含：

| 区域 | 内容 |
| --- | --- |
| 顶部状态 | 已连接 / 需要授权 / 连接中 / 桥接离线，以及刷新、重新连接、重新授权按钮 |
| 总览 | MCP 连接、Tripo 账号、本地桥接三张状态卡 |
| MCP 连接 | 服务名、本地端点、传输方式、连接状态、工具数量、注册与配置状态、错误信息 |
| Tripo 账号 | 登录状态、令牌到期时间与剩余时间、refresh token、OAuth scopes、令牌目录 |
| 本地桥接 | 进程 PID、启动时间、端口、上游地址、当前代理及来源、授权回调地址 |
| 授权流程 | 当前授权状态、回调地址、授权页面链接、取消授权、重新授权 |
| 网络代理 | 查看生效代理，填写并保存 `http://`/`https://` 代理；留空表示直连 |
| 工具探测 | 让 MCP 客户端真实连接一次 Tripo，列出服务器返回的工具名、数量与耗时 |
| 最近操作 | 本次面板会话里的操作记录，便于排查失败原因 |

面板每 4 秒自动刷新，所有状态都来自本机 `127.0.0.1` 上的 Host 路由；页面本身
看不到 access token / refresh token。

## 安装

### 方式一：发布包 tgz（推荐）

在 Harness 的**插件管理器 → 添加插件**输入框里，直接粘贴发布包地址：

```
https://github.com/longcheng4855-a11y/dsh-tripo-mcp/releases/download/v1.0.0/dsh-tripo-mcp-1.0.0.tgz
```

这个 `.tgz` 就是标准的 npm 包（根目录带 `package.json`），安装后刷新页面即可。
插件没有 npm 运行时依赖，不需要额外构建。不要在 DSH profile 目录里手动跑
`npm install` / `pnpm add`，让插件管理器负责安装和启用。

### 方式二：从源码目录安装

在**插件管理器 → 添加插件**中选择本仓库目录（含 `package.json` 与
`cordis.patch.yml`）。适合调试：修改 `client.js` 后需要刷新页面，修改 Host 侧
`index.js` / `bridge.mjs` 后需要重启 Harness。

### 升级

用新版本的 tgz 地址重新安装即可；重启 Harness 后 Host 侧新代码生效。面板顶部会显示
当前包版本，便于确认是否升级成功。

## 首次使用

1. 打开左侧栏的立方体面板，等待「本地桥接」显示在线。
2. 点击「登录 Tripo Studio」（或顶部的「重新授权」），浏览器会打开 Tripo 授权页。
3. 在授权页确认账号；成功后面板会自动重连 MCP，并显示工具数量。
4. 回到会话，让智能体生成或编辑 3D 模型即可。内置的 `tripo-studio-mcp` 技能会指导
   模型如何使用这些工具（含积分、任务恢复和交付规则）。

如果浏览器拦截了授权弹窗，面板里始终有一个「打开授权页面」链接可以继续。

## 工作原理

```
DeepSeek Harness
  └─ mcp__tripo__* 工具
       └─ MCP Streamable HTTP
            └─ 127.0.0.1:8791/mcp        ← 插件启动的本地桥接
                 ├─ 读取/刷新 OAuth 令牌（本地令牌目录）
                 └─ HTTPS（可走代理）→ https://msapi.tripo3d.ai/mcp
```

Harness 自带的 MCP 客户端只支持普通 Streamable HTTP，不处理 OAuth，也不能使用系统
代理；桥接补上这两件事：

- **OAuth 授权码 + PKCE**：客户端 ID `studio-codex`，回调
  `http://127.0.0.1:8765/callback`，scope 包含 `openid offline_access` 和
  `asset:*` / `task:*`。令牌接近过期或上游返回 `401` 时自动用 refresh token 续期，
  并重试一次。
- **代理**：桥接按面板设置（优先）或插件配置（其次）使用 HTTP/HTTPS 代理；两者都为空
  时直连。
- **安全**：桥接只监听 `127.0.0.1`；控制 API 还要求一个每次启动随机生成的
  `x-tripo-control` 令牌，并拒绝带 `Origin` 的跨站请求。令牌文件以请求 `0600`
  权限的方式写入本地目录（Windows 上实际权限由该目录的 ACL 决定）。

## 配置

默认值适用于大多数环境。需要时在 profile 的 `cordis.patch.yml` 里覆盖 `tripo-mcp`
行（`config` 是整体替换，请写全需要的字段）：

```yaml
- id: tripo-mcp
  name: dsh-tripo-mcp
  config:
    port: 8791
    serverName: tripo
    loginPort: 8765
    proxy: 'http://127.0.0.1:7897'
    tokenDir: 'C:/Users/me/.dsh/tripo-mcp'
    mcpUrl: 'https://msapi.tripo3d.ai/mcp'
    startupTimeoutMs: 45000
```

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `port` | `8791` | 本地桥接端口；MCP 端点为 `http://127.0.0.1:<port>/mcp` |
| `serverName` | `tripo` | MCP 服务名，决定工具前缀 `mcp__<serverName>__*` |
| `loginPort` | `8765` | OAuth 回调端口，由 Tripo 客户端注册固定 |
| `proxy` | 环境变量代理或空 | HTTP/HTTPS 代理；空字符串表示直连 |
| `tokenDir` | `%USERPROFILE%\.dsh\tripo-mcp` | 令牌与代理设置目录 |
| `mcpUrl` | `https://msapi.tripo3d.ai/mcp` | 上游 MCP 地址 |
| `startupTimeoutMs` | `45000` | 等待桥接输出 `READY` 的上限 |

面板里保存的代理写入 `tokenDir/settings.json`，优先级高于 `config.proxy`；留空并保存
会覆盖配置代理、改为直连。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 「本地桥接未运行」 | 先点「重新连接」。仍失败时看面板里的桥接错误；确认 8791 端口未被其他程序占用，或修改 `port` 后重启 Harness。 |
| 「授权回调端口 8765 已被占用」 | 关闭残留的旧授权进程；或改 `loginPort`（同时需要 Tripo 客户端允许该回调地址）。 |
| 授权页能打开，但面板一直等待 | 确认浏览器完成登录并回到回调页；授权 15 分钟未完成会超时，可重新发起。 |
| 登录成功但工具仍不可用 | 点「重新连接」重建 MCP 实例；再点「检测工具」确认 Tripo 返回了工具清单。 |
| `401` / refresh token 失效 | 点「重新授权」重新走一遍 OAuth；或在账号卡里点「退出登录」后重新登录。 |
| 上游超时 / `proxy CONNECT` 错误 | 如果本机需要代理才能访问 `tripo3d.ai`，在「网络代理」里填写代理地址并保存；不需要时留空。 |
| 面板提示 Host 路由未注册 | 插件行可能未启用或 Host 侧未加载。确认插件已启用，刷新页面或重启 Harness。 |

Tripo Studio 是第三方服务，生成/编辑会消耗其积分或额度；请以 Tripo 账号的实际规则为准。
本插件只负责连接、授权和状态展示，不代收费用。

## 数据与隐私

- OAuth 令牌只保存在本机 `tokenDir`（默认 `%USERPROFILE%\.dsh\tripo-mcp`），不会写入
  会话日志或仓库。
- 面板只读取令牌元数据（是否登录、到期时间、scope、目录），不返回令牌内容。
- 所有控制请求只走 `127.0.0.1`；没有遥测、上传或第三方中转服务。
- 卸载/停用插件会停止桥接并移除 MCP 工具；本地令牌目录不会自动删除，可在确认不再
  使用后手动删除。

## 开发

```powershell
cd dsh-tripo-mcp
npm test        # 校验 manifest、locale、icon、bundle patch 和 client 注册
npm pack        # 生成 dsh-tripo-mcp-<version>.tgz
```

仓库内的 `.github/workflows/release.yml` 在推送 `v*` 标签时运行测试、打包并把 tgz
上传到对应 GitHub Release。手动发布：

```powershell
git tag v1.0.0
git push origin v1.0.0
```

发布包的安装地址格式：

```
https://github.com/<owner>/<repo>/releases/download/<tag>/dsh-tripo-mcp-<version>.tgz
```

## 目录

| 文件 | 作用 |
| --- | --- |
| `index.js` | Host 半侧：启动/守护桥接、注册 MCP、提供 `/tripo-mcp/*` 状态与控制路由、注册内置技能 |
| `bridge.mjs` | 本地桥接：OAuth 登录、令牌续期、MCP 转发、控制 API |
| `client.js` | 可视化面板：左侧栏图标 + 整页 Dashboard |
| `cordis.patch.yml` | bundle 行定义 |
| `locale/*.json` | 插件管理器里的标题与描述 |
| `icon.svg` | 插件图标 |
| `skill/` | 内置 `tripo-studio-mcp` 技能与参考资料 |

## License

MIT，见 [LICENSE](./LICENSE)。
