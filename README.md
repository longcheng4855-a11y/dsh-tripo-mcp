# 3D MCP Studio · Tripo + Blender + 共享模型工作区

一个 DeepSeek Harness 插件（bundle `dsh-tripo-mcp`），把几个能力放在一个可视化面板里：

- **Tripo Studio**：OAuth 登录、MCP 状态、令牌续期、一键重新授权
- **Blender MCP**：自动检测本机多个 Blender 版本；检测不到时可手动指定 `blender.exe`；选择版本安装 MCP for Blender 插件，启用、启动、测试连接
- **共享模型工作区**：Tripo、Blender 和其他本地 MCP 共同读写的持久化模型目录
- **设置**：面板主题（粉色 / 白色 / 黑色 / 跟随系统）和首选模型下载格式（GLB/FBX/OBJ/STL/USDZ/3MF）
- **内置 Blender 运行时**：Windows x64 包内自带 `uv.exe`/`uvx.exe` 和 Blender MCP add-on，安装 add-on 不再依赖网络或单独下载 uv
- **版本更新**：每次启动 Harness 检查 GitHub 最新 Release；有新版本时在面板显示角标，确认后原地更新
- **参考图质量**：正交四视图、明暗交界/边缘对比、硬表面和角色部件拆分等图生模规则，来自游戏美术提示词库

> A DeepSeek Harness bundle that combines Tripo Studio generation, Blender MCP
> installation and modeling, and a persistent workspace shared by local MCPs.

## 面板

安装并启用后，左侧栏出现立方体图标 **「3D MCP」**，点击打开整页面板：

| 卡片 | 内容 |
| --- | --- |
| Tripo 账号 / MCP 连接 | 登录状态、令牌到期、scopes、MCP 工具数量、桥接进程、授权与代理 |
| Blender MCP | 检测到的 Blender 版本、手动 exe 路径、uvx 状态、插件安装/启用状态、MCP 注册状态、连接测试、启动 Blender |
| 模型工作区 | 当前目录、模型文件列表、大小、修改时间、目录选择/打开、保存 URL |
| 设置 | 面板主题切换、首选模型下载格式 |
| 工具探测 / 最近操作 | Tripo 工具清单、耗时、错误，以及本次面板的操作记录 |
| 顶部操作栏 | 刷新、重启桥接、重新授权，以及「检查更新 / 更新」和「有新版本」角标 |

面板每 4 秒刷新 Tripo 状态；Blender 状态约 15 秒刷新（检测结果缓存 45 秒）；工作区约 12 秒刷新。

## 安装

在 Harness 的**插件管理器 → 添加插件**里粘贴发布包地址：

```text
https://github.com/longcheng4855-a11y/dsh-tripo-mcp/releases/download/v1.5.0/dsh-tripo-mcp-1.5.0.tgz
```

安装后刷新页面；如果面板提示 Host 路由未注册，重启 Harness。插件没有 npm 运行时依赖，不需要手动跑 `npm install`。

## 版本更新

- 插件激活时（每次启动 Harness）自动请求 GitHub `releases/latest` 一次，面板右上角显示当前检查结果。
- 如果仓库最新版本高于当前版本，更新按钮旁出现 **「有新版本 vX.Y.Z」** 角标。
- 点击更新按钮（或角标状态下的「更新 vX.Y.Z」）会弹出确认框；确认后通过 Harness 插件管理器重新安装 Release 里的 `dsh-tripo-mcp-<version>.tgz`。
- 更新安装完成后通常需要刷新页面；如果提示 `restart-required`，重启一次 Harness 让 Host 代码生效。
- 没有新版本时点击按钮会重新检查，并提示「已是最新版本」；无法访问 GitHub 时会显示检查失败原因，不影响 Tripo/Blender/工作区功能。
- 更新只接受仓库 `longcheng4855-a11y/dsh-tripo-mcp` 最新 Release 的 `dsh-tripo-mcp-*.tgz`，不会安装面板传入的任意 URL。

## 首次使用

### 1. Tripo

1. 打开左侧栏「3D MCP」面板。
2. 点击「登录 Tripo Studio」，在浏览器完成 Tripo 授权。
3. 授权成功后面板会自动重新发起 MCP 连接；智能体获得 `mcp__tripo__*` 工具。
4. 令牌过期或 refresh token 失效时，点「重新授权」或「退出登录」后重新登录。

### 2. Blender

1. 先安装 Blender（[blender.org/download](https://www.blender.org/download/)），至少打开一次。
2. 回到面板点「重新检测」；如果装了多个版本，会在下拉框中全部列出，自行选择目标版本。
3. 如果自动检测不到，在 Blender 卡片底部的「手动指定 blender.exe」里粘贴完整路径（例如 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`），点「保存并检测」。路径会持久化并加入版本列表，标记为「手动」。
4. 点击「安装 MCP 到所选版本」。插件会通过 `uvx` 获取上游 `mcp-for-blender@2.4.1`，把 MCP for Blender 插件写入所选 Blender 的 `scripts/addons` 目录并尝试自动启用。
5. 如果 Blender 正在运行，需要重启 Blender；然后在 3D 视图侧栏打开 **MCP for Blender**，点击 **Start MCP Server**（端口 9876）。
6. 点击「测试连接」确认端口可达；点击「启动 Blender」可以由面板直接拉起所选 Blender。
7. 启用后，智能体获得 `mcp__blender__*` 工具，例如 `get_scene_info`、`execute_blender_code`、`generate_3d`、`search_assets`、`import_asset`。可以用 `execute_blender_code` 执行任意 `bpy` 建模、布置、灯光、相机和渲染代码。

> 安装 Blender MCP 在 Windows x64 上使用包内自带的 uv/uvx 和 Blender add-on，不需要单独下载 uv；其他平台会回退到系统 uv/PATH 或面板下载。MCP 服务端 Python 包仍由 `uvx` 在首次启动时解析。

### 3. 工作区

1. 在「模型工作区」卡片里点「浏览…」选择目录（不支持原生目录选择时可以直接输入路径），再点「应用」。
2. 点「打开文件夹」可以在资源管理器中查看。
3. 目录选择保存在 `tokenDir/workspace.json`，重启 Harness 后仍然生效。
4. Tripo 模型、Blender 导出文件和其他 MCP 都读写同一目录，不需要额外的导入导出协议。

默认工作区：

- Windows：`%USERPROFILE%\Documents\DSH 3D Workspace`（没有 Documents 时用 `%USERPROFILE%\DSH 3D Workspace`）
- macOS / Linux：`~/DSH 3D Workspace`

### 4. 设置

在「设置」卡片里：

- **外观主题**：粉色 / 白色 / 黑色 / 跟随系统。只影响本插件面板；「跟随系统」读取操作系统的浅色/深色偏好。即使 Host 设置保存暂时失败，也会先应用到当前面板。
- **首选下载格式**：GLB / FBX / OBJ / STL / USDZ / 3MF。智能体用 `tripo_download_model` 保存已完成的模型时，会优先使用该格式：原生文件已经是该格式就直接下载，否则提交 Tripo 导出任务；导出可能受套餐或导出配额限制，失败时会回退原生格式并报告。
- 设置保存在 `tokenDir/studio-settings.json`。

## 用图片生成 3D 模型

Tripo MCP 本身支持图片上传和 image-to-model。插件额外提供两个宿主工具，把“本地文件 → 上传授权 → 签名 PUT → Tripo 任务”串起来：

| 工具 | 作用 | 是否消耗积分 |
| --- | --- | --- |
| `tripo_upload_image` | 上传本地 PNG/JPEG/WebP（≤20 MiB），返回 `image_key`，供 `tripo_image_to_model` 使用 | 否 |
| `tripo_generate_from_image` | 上传图片并直接提交 Tripo image-to-model 任务；返回 task 结果、`image_key` 和 `idempotency_key` | **是** |
| `tripo_workspace_list` | 列出共享工作区里的模型/图片绝对路径 | 否 |
| `tripo_save_to_workspace` | 把 Tripo 的 `model_url`/图片 URL 原样下载到工作区 | 否 |
| `tripo_download_model` | 按「首选下载格式」下载已完成的模型；原生格式不匹配时自动导出（可能受配额限制），失败回退原生格式 | 否（导出可能受套餐/配额限制） |

使用方式：把图片作为附件发到会话，然后让智能体“用这张图生成 3D 模型”。智能体会：

1. 用图片的本地路径调用 `tripo_generate_from_image`（需要 `family`、`model_version`、`texture`）；
2. 用 `mcp__tripo__tripo_get_model_task` 轮询任务；
3. 用 `tripo_download_model` 按首选格式把模型保存到工作区（原生格式匹配时直接下载，否则导出）；
4. 需要 Blender 时，用 `mcp__blender__execute_blender_code` 或 `import_asset` 从工作区绝对路径导入。

`tripo_generate_from_image` 会消耗 Tripo 积分，只应在用户明确要求生成时调用。`tripo_upload_image` 只上传，不生成、不计费。

## 文生模型质量

“一辆列车”这种短句不足以让 Tripo 生成可读的机械结构，容易得到糊成一团、轮子和车身融合的结果。插件从 v1.4.0 起在系统提示和内置技能里强制要求：文生模型必须先构造**严谨、分部件、带空间关系**的提示词，而不是把用户的一句话原样提交。

建议提示词包含：

1. **单一主体和数量**：一辆列车、一辆车、一栋建筑；不要混入地面、背景、其他物体。
2. **轮廓和比例**：长宽高、车头位置、车鼻形状、车轮数量、车顶设备。
3. **主要部件及连接关系**：车身、驾驶室、挡风玻璃、车灯、车门、侧窗、车顶受电弓/通风、两个转向架、八个轮子、悬挂、车钩、面板接缝；要求“部件独立但连成一个整体”。
4. **材质和配色**：金属车身、玻璃、黑色底盘、红色/白色涂装、粗糙度。
5. **风格和视角**：写实工业设计、四分之三视角、纯色背景、无地面。
6. **负面提示词**：blurry、merged、fused、abstract、low detail、distorted、duplicate wheels、missing windows、background、ground、people、text。

对于列车、车辆、机甲、建筑等硬表面物体，推荐：

- `family: hd`
- 当前 HD `model_version`（例如 v3.5-20261108）
- `texture: true`、`pbr: true`
- `texture_quality: detailed`
- `geometry_quality: detailed`
- `face_limit`：**省略**以使用当前 HD 版本的 detailed 默认值（HD v3.5 detailed 默认 5,000,000）；如需显式指定，使用该版本 schema 的高值。不要手动设成低模预算。
- `quad: false`、`generate_parts: false`
- **不要默认用 `smart_mesh`**；它适合低模/游戏资产，机械细节容易糊

列车提示词和完整调用示例见 [text-to-model-quality.md](skill/references/text-to-model-quality.md)。高细节设置可能消耗更多积分；如果用户对成本敏感，智能体应先说明。若用户明确要求“原样使用这段提示词”，则保留原文；否则把短概念扩写成详细提示词，并在回复里简述关键结构。

复杂机械优先使用 image-to-model 或多视图；纯文本无法可靠推断隐藏结构。

## 参考图与多视图

从用户提供的《AI提示词（游戏美术向）》中提取了与 3D 重建直接相关的部分，融合进内置技能 [asset-reference-quality.md](skill/references/asset-reference-quality.md)。

核心原则：

- Image-to-3D 依赖**明暗交界线、边缘对比度和 Lambertian 漫反射**；参考图不要用景深虚化、SSS、半透明边缘、强轮廓光溢出的图。
- 主体要完整、轮廓清晰、纯色背景、无地面/道具/文字；材质尽量亚光不透明。
- 正交四视图：正面 0°、右侧 90°、背面 180°、左侧 270°，严格正交、无透视、四视图同比例同基线；角色用 21:9，汽车/列车等长物体用 9:16。
- 硬表面（列车/车辆/机甲/武器）严格保留参考图分件和比例，不新增零件；用真实 PBR 材质和克制的工业微观细节。
- 复杂角色/道具拆分头发、上衣、裤子、鞋子、手部、配件分别图生模，再在 Blender 拼装；不要把整张四视图拼图直接传给单图 image-to-model。
- 多视图时把四视图裁成单独的正面/右/后/左图片，再交给 `tripo_multiview_to_model`。

四视图、硬表面、角色中性姿态和部件提取的完整模板在技能参考文件中。原始文档以图片生成为主，作者 Bilibili：https://space.bilibili.com/265616968 。

## 配置

默认值适用于大多数环境。需要时在 profile 的 `cordis.patch.yml` 里覆盖 `tripo-mcp` 行（`config` 是整体替换，请写全需要的字段）：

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
    blenderServerName: blender
    blenderPort: 9876
    workspace: 'C:/Users/me/Documents/DSH 3D Workspace'
```

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `port` | `8791` | Tripo 本地桥接端口 |
| `serverName` | `tripo` | Tripo MCP 服务名 → `mcp__tripo__*` |
| `loginPort` | `8765` | Tripo OAuth 回调端口 |
| `proxy` | 环境变量代理或空 | Tripo 上游代理；空字符串直连 |
| `tokenDir` | `%USERPROFILE%\.dsh\tripo-mcp` | 令牌、Blender 状态、工作区选择的持久化目录 |
| `mcpUrl` | `https://msapi.tripo3d.ai/mcp` | Tripo MCP 上游 |
| `blenderServerName` | `blender` | Blender MCP 服务名 → `mcp__blender__*` |
| `blenderPort` | `9876` | Blender add-on 的 TCP 端口 |
| `workspace` | 文档目录下的 DSH 3D Workspace | 初始工作区；面板里选择后会持久化覆盖 |

## Blender MCP 细节

- 使用上游项目 [`mcp-for-blender`](https://github.com/ahujasid/mcp-for-blender) **2.4.1** 作为 MCP 服务器和 Blender add-on。插件不重新分发它，而是通过 `uvx` 安装/运行，安装时写入所选 Blender 的用户 addons 目录。
- 兼容 Blender 3.0+；面板会运行 `blender.exe --version` 读取真实版本，并区分多个安装。自动检测不到时，可以手动粘贴 `blender.exe` 完整路径，路径会持久化并加入版本列表。
- add-on 以单文件 `blender_mcp.py` 安装；启用通过 Blender 后台脚本调用 `addon_utils.enable('blender_mcp')` 并保存用户偏好。
- Blender 正在运行时不会强行改偏好，面板会提示重启 Blender 后手动启用。
- 连接测试直接 TCP 连接 `127.0.0.1:9876`，发送 `{"type":"ping"}`；成功说明 Blender add-on 的 MCP server 正在监听。
- MCP 服务器通过 stdio 注册，启动时设置了 `BLENDER_MCP_DISABLE_TELEMETRY=1` 等变量，关闭上游遥测和更新检查。
- 上游 add-on 是 GPL-3.0-or-later，MCP 服务器及其依赖由 `uvx` 安装；本仓库只包含 MIT 插件代码和连接/安装逻辑。

## 数据与隐私

- Tripo OAuth 令牌只保存在本机 `tokenDir`，面板只读取元数据，不返回令牌内容。
- Blender 安装记录、工作区选择、面板主题和首选下载格式保存在 `tokenDir/blender.json`、`tokenDir/workspace.json`、`tokenDir/studio-settings.json`。
- 所有控制请求只走 `127.0.0.1`；Tripo 桥接控制 API 还要求每次启动随机生成的 `x-tripo-control` 令牌。
- Blender MCP 遥测通过环境变量关闭；`mcp-for-blender` 仍可能按其自身策略访问网络（例如生成类工具），请以它的说明为准。
- 工作区是普通本地目录，任何能读该目录的本地程序都可以读取其中的模型。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 未检测到 Blender | 确认已安装 Blender 并至少打开过一次；点「重新检测」。也可以在 Blender 卡片底部手动粘贴 `blender.exe` 完整路径后「保存并检测」。 |
| 手动路径无效 | 必须指向真正的 Blender 可执行文件（`blender.exe` / `Blender`），且该文件能执行 `--version`。 |
| 首选格式下载失败 | 导出可能受套餐/配额限制；工具会回退原生格式并返回 warning。可在「设置」里改回 GLB 或检查 Tripo 套餐。 |
| 没有 uv/uvx | Windows x64 包内已自带 uv/uvx；如果仍显示「安装 uv」，刷新页面/重启 Harness 读取新检测结果。其他平台可自行安装 uv 后重新检测。 |
| 安装 uv 一直显示正在安装 | v1.3.2 起 Windows x64 直接使用包内 uv，不再下载；其他平台或旧 Host 请重启 Harness。所有 Blender 安装操作都有客户端超时，不会无限卡住。 |
| 切换主题没有变化 | v1.3.2 使用内联主题变量，切换后应立即改变面板颜色；如果 Host 较旧，设置可能只在本面板生效并提示保存失败，重启 Harness 加载新 Host。 |
| 安装成功但未启用 | 重启 Blender，在 3D 视图侧栏启用 MCP for Blender；或关闭 Blender 后点「启用 MCP」。 |
| 测试连接失败 | 打开 Blender → 3D 视图侧栏 → MCP for Blender → Start MCP Server；确认 9876 未被占用。 |
| Blender 启动后没有端口 | 首次启动可能被 GPU/设置向导拦住；完成向导后手动 Start MCP Server。虚拟机可能因 OpenGL 不支持而无法启动 Blender GUI。 |
| Tripo 401 / refresh 失效 | 面板「重新授权」；或先「退出登录」再登录。 |
| 文生模型糊成一团 | 不要只发“一辆列车”；用文生模型质量章节的结构化提示词，硬表面用 HD + detailed + 高 face_limit，并加负面提示。复杂物体优先提供参考图。 |
| 上游超时 / proxy CONNECT | 如果本机需要代理访问 `tripo3d.ai`，在「网络代理」里填写并保存；不需要时留空。 |
| 工作区不可写 | 换一个普通用户目录；不要选择磁盘根目录或 Windows 系统目录。 |
| 检查更新失败 | 确认能访问 GitHub；稍后点「检查更新」重试。检查失败不影响 Tripo/Blender/工作区。 |
| 更新后按钮仍显示「正在更新」 | v1.3.1 起最多等待 60 秒，然后提示重启或重试；更新安装期间本插件会被替换，HTTP 响应可能丢失。仍卡住时重启 Harness，或直接安装最新 Release。 |
| 更新后按钮仍显示旧版本 | 刷新页面；如果提示需要重启，完全退出并重开 Harness。 |
| 面板提示 Host 路由未注册 | 确认插件行已启用，刷新页面或重启 Harness。 |

## 开发

```powershell
cd dsh-tripo-mcp
npm test        # manifest、locale、icon、bundle patch、client 注册、消息键、版本比较/更新检查
npm pack        # 生成 dsh-tripo-mcp-<version>.tgz
```

发布：

```powershell
git tag v1.5.0
git push origin v1.5.0
```

`.github/workflows/release.yml` 会在 `v*` 标签推送时运行测试、打包并上传 tgz 到对应 GitHub Release。

## 目录

| 文件 | 作用 |
| --- | --- |
| `index.js` | Host 半侧：Tripo 桥接/路由、Blender 安装与注册、工作区路由、系统提示、技能 |
| `bridge.mjs` | Tripo 本地桥接：OAuth、令牌续期、MCP 转发、控制 API |
| `blender.mjs` | Blender 检测、add-on 安装/启用、连接测试、启动、uv 安装 |
| `workspace.mjs` | 持久化工作区、文件列表、URL 下载 |
| `settings.mjs` | 面板主题、首选下载格式、手动 Blender 路径的持久化 |
| `vendor/` | 内置 uv/uvx（Windows x64）和 Blender MCP add-on，附上游许可证 |
| `tripo-tools.mjs` | 图片上传、图生模型、工作区列表/保存、按首选格式下载模型等工具 |
| `update.mjs` | GitHub Release 版本检查、semver 比较、更新包校验 |
| `client.js` | 可视化面板 |
| `skill/` | 内置 `tripo-studio-mcp` 技能 |

## 第三方与许可证

本仓库代码 MIT，见 [LICENSE](./LICENSE)。Blender 集成使用上游 `mcp-for-blender`（GPL-3.0-or-later）及其 Blender add-on；它们通过 `uvx` 安装，不随本包分发。Tripo Studio 是第三方服务，生成/编辑会消耗其积分；请以 Tripo 账号的实际规则为准。
