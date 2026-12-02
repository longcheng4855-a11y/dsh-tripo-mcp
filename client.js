/**
 * Client half of the Tripo 3D MCP bundle.
 *
 * Renders one global dashboard (sidebar panel "Tripo 3D MCP") that reads the
 * Host routes under `/tripo-mcp/*`: bridge, MCP connection, Tripo account,
 * sign-in state and tool probe. Every action is a same-origin POST; the page
 * never sees the OAuth tokens themselves.
 */
window.__ModuleLoader__.load({
  id: "dsh-tripo-mcp",
  factory(require) {
    var React = require("react");
    var h = React.createElement;

    var STATUS_URL = "/tripo-mcp/status";
    var POLL_MS = 4000;

    /* ── visible text ───────────────────────────────────────────────────── */

    var MESSAGES = {
      zh: {
        tab: "3D MCP",
        title: "3D MCP Studio",
        subtitle: "Tripo 生成 + Blender 建模 + 共享模型工作区",
        refresh: "刷新",
        refreshing: "刷新中…",
        loading: "正在读取 Tripo MCP 状态…",
        loadingShort: "读取中",
        restart: "重新连接",
        restarting: "重连中…",
        reauth: "重新授权",
        login: "登录 Tripo Studio",
        loggingIn: "正在打开授权页…",
        cancelLogin: "取消授权",
        waitingTitle: "等待浏览器授权",
        authPendingHint: "已打开 Tripo 授权页面，请在新窗口完成登录。此面板会自动检测结果并恢复连接。",
        openAuth: "打开授权页面",
        popupBlocked: "浏览器拦截了授权窗口，请点击「打开授权页面」完成登录。",
        loginFailed: "无法启动授权流程。",
        loginErrorTitle: "Tripo 授权失败",
        loginErrorHint: "授权没有完成。请重试；如果问题持续，请先取消授权再重新发起。",
        loginSuccess: "授权成功，已重新发起 MCP 连接。",
        loginSuccessNoRestart: "授权成功，但自动重连失败，请点击「重新连接」。",
        logoutDone: "已清除本机保存的 Tripo 授权。",
        confirmLogout: "再次点击以确认退出",
        offlineTitle: "本地桥接未运行",
        offlineBody: "插件启动的本地桥接进程没有响应。请先点击「重新连接」；仍失败时查看下方桥接错误，并确认本地桥接端口（默认 8791）没有被占用。",
        authTitleBanner: "尚未登录 Tripo Studio",
        authExpiredTitle: "Tripo 授权已过期",
        authBody: "登录后，Tripo Studio 的建模、贴图、绑定与导出工具会以 mcp__tripo__* 出现在智能体工具列表中。",
        errorTitle: "MCP 连接失败",
        errorBody: "本地桥接在线，但 MCP 客户端没有连上。可先「重新连接」，若仍失败再「重新授权」。",
        connectingTitle: "正在连接 Tripo MCP",
        connectingBody: "MCP 客户端正在建立连接，几秒后会自动刷新。",
        mcpMissingHint: "MCP 服务尚未注册。请点击「重新连接」让插件重新注册本地桥接。",
        mcpClosedHint: "MCP 连接已断开。请点击「重新连接」重新建立连接。",
        mcpDisabledHint: "该 MCP 服务当前被禁用。请检查插件行是否已启用。",
        readyTitle: "MCP 已连接",
        readyBody: "Tripo Studio 工具已可用。可以在会话中直接让智能体生成或编辑 3D 模型。",
        metricMcp: "MCP 连接",
        metricAccount: "Tripo 账号",
        metricBridge: "本地桥接",
        metricTools: "个工具",
        notConnected: "未连接",
        signedIn: "已登录",
        signedOut: "未登录",
        expiredSignedIn: "已登录 · 已过期",
        tokenExpiredHint: "Tripo 令牌已过期。可先点「刷新令牌」；仍失败时点「重新授权」。",
        unknown: "未知",
        errorLabel: "错误",
        online: "在线",
        offline: "离线",
        connectionTitle: "MCP 连接",
        accountTitle: "Tripo 账号",
        bridgeTitle: "本地桥接",
        authTitle: "授权流程",
        proxyTitle: "网络代理",
        probeTitle: "工具探测",
        logTitle: "最近操作",
        blenderTitle: "Blender MCP",
        blenderDetect: "重新检测",
        blenderDetecting: "检测中…",
        blenderNoBlender: "未检测到 Blender",
        blenderNoBlenderHint: "请先安装 Blender；安装后回到这里点「重新检测」。",
        blenderDownload: "下载 Blender",
        blenderSelect: "选择 Blender 版本",
        blenderNoSelection: "请先选择一个 Blender 版本",
        blenderUvxMissing: "未找到 uv/uvx。安装 Blender MCP 需要 uv，可点击下方按钮自动安装。",
        blenderInstallUv: "安装 uv",
        blenderInstallingUv: "正在安装 uv…",
        blenderInstall: "安装 MCP 到所选版本",
        blenderInstalling: "正在安装 MCP…",
        blenderEnable: "启用 MCP",
        blenderEnabling: "正在启用…",
        blenderDisable: "停用 MCP",
        blenderTest: "测试连接",
        blenderTesting: "测试中…",
        blenderLaunch: "启动 Blender",
        blenderLaunching: "正在启动 Blender…",
        blenderInstalled: "已安装",
        blenderNotInstalled: "未安装",
        blenderAddonInstalledNotEnabled: "已安装，未启用",
        blenderInstallForSelected: "所选 Blender 版本还没有安装 MCP；先点「安装 MCP 到所选版本」。",
        blenderAddonEnabled: "插件已启用",
        blenderAddonDisabled: "插件未启用",
        blenderMcpRegistered: "MCP 服务已注册",
        blenderMcpMissing: "MCP 服务未注册",
        blenderConnectionOk: "连接成功",
        blenderConnectionFail: "连接失败",
        blenderNotTested: "尚未测试",
        blenderPort: "端口",
        blenderVersionLabel: "版本",
        blenderPathLabel: "路径",
        blenderUvxLabel: "uvx",
        blenderAddonState: "插件状态",
        blenderMcpState: "MCP 状态",
        blenderTestResult: "连接测试",
        blenderRunningState: "运行状态",
        blenderRunning: "Blender 正在运行",
        blenderNotRunning: "Blender 未运行",
        blenderActive: "已启用",
        blenderInactive: "已停用",
        blenderRestartHint: "如果 Blender 正在运行，请重启它，然后在 3D 视图侧栏启用「MCP for Blender」并点击 Start MCP Server。",
        blenderStartHint: "在 Blender 的 3D 视图侧栏打开「MCP for Blender」，点击 Start MCP Server（端口 9876）。",
        blenderToolsHint: "启用后，模型可使用 mcp__blender__* 工具进行建模、布置和导入工作区模型。",
        blenderInstallDone: "Blender MCP 已安装。",
        blenderEnableDone: "Blender MCP 已启用。",
        blenderDisableDone: "Blender MCP 已停用。",
        blenderLaunchDone: "已启动 Blender。",
        blenderUvInstalled: "uv 已安装。",
        blenderUvFailed: "uv 安装失败",
        blenderActionFailed: "Blender 操作失败",
        blenderMcpTools: "工具",
        workspaceTitle: "模型工作区",
        workspaceSubtitle: "Tripo、Blender 和其他 MCP 共享的模型目录",
        workspaceChoose: "浏览…",
        workspaceChoosing: "选择中…",
        workspaceUse: "应用",
        workspaceOpen: "打开文件夹",
        workspaceRefresh: "刷新",
        workspacePath: "目录",
        workspaceCount: "文件",
        workspaceTotal: "总大小",
        workspaceEmpty: "工作区还没有模型文件。",
        workspaceLoading: "正在读取工作区…",
        workspaceNoPath: "尚未设置工作区",
        workspaceTruncated: "只显示前 240 个文件",
        workspaceSaveUrl: "保存 URL",
        workspaceUrlPlaceholder: "粘贴模型或图片的 http(s) URL",
        workspaceSaving: "保存中…",
        workspaceSaved: "已保存到工作区。",
        settingsTitle: "设置",
        settingsTheme: "外观主题",
        themePink: "粉色",
        themeWhite: "白色",
        themeBlack: "黑色",
        themeSystem: "跟随系统",
        settingsFormat: "首选下载格式",
        settingsFormatHint: "保存 Tripo 模型时优先使用该格式；需要转换时会提交导出任务，可能受套餐或导出配额限制。",
        settingsSaved: "设置已保存。",
        settingsLocalOnly: "已应用到当前面板，但保存设置失败；重启 Harness 后可能需要重新设置。",
        settingsSaveFailed: "保存设置失败",
        blenderManual: "手动指定 blender.exe",
        blenderManualPlaceholder: "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe",
        blenderManualHint: "自动检测不到时，粘贴 Blender 可执行文件的完整路径，保存后会立即读取版本并加入列表。",
        blenderManualSave: "保存并检测",
        blenderManualSaving: "检测中…",
        blenderManualSaved: "已保存手动 Blender 路径。",
        blenderManualCleared: "已清除手动 Blender 路径。",
        blenderManualInvalid: "手动 Blender 路径无效",
        blenderManualSource: "手动",
        blenderManualClear: "清除手动路径",
        workspaceUpdated: "工作区已更新。",
        workspacePickUnavailable: "当前界面不支持目录选择，请手动输入路径。",
        workspaceInputPlaceholder: "C:\\Users\\me\\Documents\\DSH 3D Workspace",
        workspacePathHint: "模型保存在这个目录；其他本地 MCP 可直接读取同一路径。",
        workspaceFilesTitle: "文件列表",
        workspaceFileModel: "模型",
        workspaceFileImage: "图片",
        workspaceFileBlend: "Blender",
        workspaceModified: "修改时间",
        workspaceFileCount: "个文件",
        server: "服务名",
        endpoint: "本地端点",
        transport: "传输",
        stateLabel: "状态",
        toolCount: "工具数",
        configured: "已配置",
        registered: "已注册",
        signedInLabel: "登录状态",
        expiresAt: "令牌到期",
        expiresIn: "剩余",
        refreshToken: "刷新令牌",
        scope: "授权范围",
        tokenDir: "令牌目录",
        onlineLabel: "运行状态",
        pid: "进程",
        startedAt: "启动时间",
        port: "端口",
        upstream: "上游地址",
        proxy: "当前代理",
        proxySource: "代理来源",
        loginPort: "授权端口",
        redirect: "回调地址",
        loginState: "授权状态",
        finishedAt: "完成时间",
        effectiveProxy: "生效代理",
        yes: "是",
        no: "否",
        direct: "直连",
        sourceSettings: "面板设置",
        sourceConfig: "插件配置",
        sourceDirect: "直连",
        sourceUnknown: "未知",
        actionDone: "操作完成。",
        restartFailed: "但 MCP 重新连接失败",
        actionRefreshToken: "刷新令牌",
        actionLogout: "退出登录",
        actionProbe: "检测工具",
        actionSave: "保存代理",
        actionTimeout: "操作超时，请重试；如果一直卡住，重启 Harness。",
        updateCheck: "检查更新",
        updateChecking: "检查中…",
        updateAvailable: "有新版本",
        updateTo: "更新",
        updateUpToDate: "已是最新版本",
        updateCheckFailed: "检查更新失败",
        updateConfirmTitle: "发现新版本",
        updateConfirmBody: "是否将 3D MCP Studio 更新到 v",
        updateConfirmTail: "？更新会重新安装插件，完成后可能需要刷新页面或重启 Harness。",
        updateConfirm: "立即更新",
        updateCancel: "取消",
        updateInstalling: "正在更新",
        updateInstalled: "更新已安装，请重启 Harness 或刷新页面。",
        updateRestartShort: "重启生效",
        updateOverridden: "更新已安装，但被更高优先级的插件配置覆盖，未生效；请在插件管理器检查冲突。",
        updateUnchanged: "插件管理器没有做出更改；请重启 Harness 后重试。",
        updateNewerFound: "仓库出现了更新的版本 v",
        updateNewerFoundTail: "，请重新确认。",
        updateDone: "更新完成。",
        updateFailed: "更新失败：",
        updateTimeout: "更新请求已发送，但版本尚未变化；请稍后刷新页面，必要时重启 Harness。",
        updateRelease: "查看 Release",
        updateCurrent: "当前版本",
        updateLatest: "最新版本",
        saving: "保存中…",
        probing: "检测中…",
        probeHint: "点击「检测工具」让 MCP 客户端连接一次 Tripo，并列出服务器返回的工具（受探测上限影响）。",
        probeSuccess: "探测成功",
        probeFailure: "探测失败",
        probeServer: "服务器",
        probeTools: "工具清单",
        probeDuration: "耗时",
        probeTruncated: "工具列表已截断",
        probeNoTools: "服务器没有返回工具。",
        probeStage: "失败阶段",
        probeCleanup: "清理",
        proxyHint: "留空表示直连；例如 http://127.0.0.1:7897。保存后会重启 MCP 连接。",
        proxySaved: "代理已保存，MCP 正在重新连接。",
        proxyPlaceholder: "http://127.0.0.1:7897",
        proxyDisabled: "桥接离线时无法保存代理。",
        logEmpty: "还没有操作记录。",
        logClear: "清空",
        loadError: "无法读取状态",
        loadErrorHint: "Host 路由可能未注册。请确认插件行已启用，然后刷新页面或重启 Harness。",
        retry: "重试",
        stale: "状态刷新失败，显示的是上一次结果：",
        footer: "令牌只保存在本机；面板通过回环地址读取状态，每 4 秒自动刷新。",
        version: "版本",
        notAvailable: "—",
        never: "从未",
        tokenExpired: "已过期",
        tokenUnknown: "未知",
        minutes: "分钟",
        hours: "小时",
        items: "项",
        authExplain: "授权使用 OAuth 授权码 + PKCE，客户端 ID 为 studio-codex，回调地址默认为 127.0.0.1:8765（以面板显示为准）。令牌保存在本机令牌目录中。",
        authOffline: "桥接离线时无法操作授权。",
        state: {
          ready: "已连接",
          auth: "需要授权",
          pending: "等待授权",
          connecting: "连接中",
          offline: "桥接离线",
          error: "连接失败",
          idle: "未连接",
        },
        mcpStates: {
          connected: "已连接",
          connecting: "正在连接",
          reconnecting: "正在重连",
          "waiting-credentials": "等待凭据",
          closed: "已断开",
          failed: "失败",
          disabled: "已禁用",
          missing: "未注册",
        },
        loginStates: {
          idle: "未开始",
          pending: "等待授权",
          success: "授权成功",
          error: "授权失败",
        },
      },
      en: {
        tab: "3D MCP",
        title: "3D MCP Studio",
        subtitle: "Tripo generation + Blender modeling + a shared model workspace",
        refresh: "Refresh",
        refreshing: "Refreshing…",
        loading: "Reading the Tripo MCP status…",
        loadingShort: "Loading",
        restart: "Reconnect",
        restarting: "Reconnecting…",
        reauth: "Re-authorize",
        login: "Sign in to Tripo Studio",
        loggingIn: "Opening the authorization page…",
        cancelLogin: "Cancel authorization",
        waitingTitle: "Waiting for browser authorization",
        authPendingHint: "The Tripo authorization page is open. Finish signing in there; this panel detects the result and reconnects automatically.",
        openAuth: "Open authorization page",
        popupBlocked: "The browser blocked the authorization window. Use “Open authorization page” to continue.",
        loginFailed: "Could not start the authorization flow.",
        loginErrorTitle: "Tripo authorization failed",
        loginErrorHint: "Authorization did not complete. Try again; if it keeps failing, cancel and start a fresh authorization.",
        loginSuccess: "Authorization complete; an MCP reconnect was requested.",
        loginSuccessNoRestart: "Authorization complete, but the automatic reconnect failed. Click “Reconnect”.",
        logoutDone: "The locally stored Tripo authorization was removed.",
        confirmLogout: "Click again to confirm sign-out",
        offlineTitle: "Local bridge is not running",
        offlineBody: "The bridge process this plugin starts is not responding. Click “Reconnect”; if it still fails, check the bridge error below and make sure the local bridge port (default 8791) is free.",
        authTitleBanner: "Not signed in to Tripo Studio",
        authExpiredTitle: "Tripo authorization expired",
        authBody: "After signing in, Tripo Studio modeling, texturing, rigging and export tools appear to the agent as mcp__tripo__*.",
        errorTitle: "MCP connection failed",
        errorBody: "The local bridge is online but the MCP client could not connect. Try “Reconnect” first, then “Re-authorize” if it still fails.",
        connectingTitle: "Connecting to Tripo MCP",
        connectingBody: "The MCP client is opening the connection. This panel refreshes automatically in a few seconds.",
        mcpMissingHint: "The MCP server is not registered. Click “Reconnect” so the plugin registers the local bridge.",
        mcpClosedHint: "The MCP connection is closed. Click “Reconnect” to establish it again.",
        mcpDisabledHint: "This MCP server is disabled. Check that the plugin row is enabled.",
        readyTitle: "MCP connected",
        readyBody: "Tripo Studio tools are available. Ask the agent to generate or edit a 3D model in the conversation.",
        metricMcp: "MCP connection",
        metricAccount: "Tripo account",
        metricBridge: "Local bridge",
        metricTools: "tools",
        notConnected: "Not connected",
        signedIn: "Signed in",
        signedOut: "Signed out",
        expiredSignedIn: "Signed in · expired",
        tokenExpiredHint: "The Tripo token has expired. Try “Refresh token”; if it still fails, use “Re-authorize”.",
        unknown: "Unknown",
        errorLabel: "Error",
        online: "Online",
        offline: "Offline",
        connectionTitle: "MCP connection",
        accountTitle: "Tripo account",
        bridgeTitle: "Local bridge",
        authTitle: "Authorization flow",
        proxyTitle: "Network proxy",
        probeTitle: "Tool probe",
        logTitle: "Recent actions",
        blenderTitle: "Blender MCP",
        blenderDetect: "Detect again",
        blenderDetecting: "Detecting…",
        blenderNoBlender: "No Blender installation detected",
        blenderNoBlenderHint: "Install Blender first, then click “Detect again”.",
        blenderDownload: "Download Blender",
        blenderSelect: "Choose a Blender version",
        blenderNoSelection: "Choose a Blender version first",
        blenderUvxMissing: "uv/uvx was not found. Installing Blender MCP needs uv; use the button below to install it.",
        blenderInstallUv: "Install uv",
        blenderInstallingUv: "Installing uv…",
        blenderInstall: "Install MCP for selected Blender",
        blenderInstalling: "Installing MCP…",
        blenderEnable: "Enable MCP",
        blenderEnabling: "Enabling…",
        blenderDisable: "Disable MCP",
        blenderTest: "Test connection",
        blenderTesting: "Testing…",
        blenderLaunch: "Launch Blender",
        blenderLaunching: "Launching Blender…",
        blenderInstalled: "Installed",
        blenderNotInstalled: "Not installed",
        blenderAddonInstalledNotEnabled: "Installed, not enabled",
        blenderInstallForSelected: "MCP is not installed for the selected Blender version. Click “Install MCP for selected Blender” first.",
        blenderAddonEnabled: "Add-on enabled",
        blenderAddonDisabled: "Add-on disabled",
        blenderMcpRegistered: "MCP server registered",
        blenderMcpMissing: "MCP server not registered",
        blenderConnectionOk: "Connected",
        blenderConnectionFail: "Connection failed",
        blenderNotTested: "Not tested yet",
        blenderPort: "Port",
        blenderVersionLabel: "Version",
        blenderPathLabel: "Path",
        blenderUvxLabel: "uvx",
        blenderAddonState: "Add-on",
        blenderMcpState: "MCP",
        blenderTestResult: "Connection test",
        blenderRunningState: "Runtime",
        blenderRunning: "Blender is running",
        blenderNotRunning: "Blender is not running",
        blenderActive: "Enabled",
        blenderInactive: "Disabled",
        blenderRestartHint: "If Blender is running, restart it, then enable “MCP for Blender” in the 3D viewport sidebar and click Start MCP Server.",
        blenderStartHint: "Open “MCP for Blender” in Blender's 3D viewport sidebar and click Start MCP Server (port 9876).",
        blenderToolsHint: "Once enabled, the model can use mcp__blender__* tools to model, arrange objects and import workspace models.",
        blenderInstallDone: "Blender MCP installed.",
        blenderEnableDone: "Blender MCP enabled.",
        blenderDisableDone: "Blender MCP disabled.",
        blenderLaunchDone: "Blender launched.",
        blenderUvInstalled: "uv installed.",
        blenderUvFailed: "uv installation failed",
        blenderActionFailed: "Blender action failed",
        blenderMcpTools: "tools",
        workspaceTitle: "Model workspace",
        workspaceSubtitle: "A model directory shared by Tripo, Blender and other MCPs",
        workspaceChoose: "Browse…",
        workspaceChoosing: "Choosing…",
        workspaceUse: "Apply",
        workspaceOpen: "Open folder",
        workspaceRefresh: "Refresh",
        workspacePath: "Directory",
        workspaceCount: "Files",
        workspaceTotal: "Total size",
        workspaceEmpty: "No model files in the workspace yet.",
        workspaceLoading: "Reading the workspace…",
        workspaceNoPath: "No workspace set",
        workspaceTruncated: "Showing the first 240 files",
        workspaceSaveUrl: "Save URL",
        workspaceUrlPlaceholder: "Paste an http(s) model or image URL",
        workspaceSaving: "Saving…",
        workspaceSaved: "Saved to the workspace.",
        settingsTitle: "Settings",
        settingsTheme: "Appearance",
        themePink: "Pink",
        themeWhite: "White",
        themeBlack: "Black",
        themeSystem: "Follow system",
        settingsFormat: "Preferred download format",
        settingsFormatHint: "When saving a Tripo model, use this format first. Converting may submit an export task and may be limited by plan or export quota.",
        settingsSaved: "Settings saved.",
        settingsLocalOnly: "Applied to this panel, but saving failed; you may need to set it again after restarting Harness.",
        settingsSaveFailed: "Could not save settings",
        blenderManual: "Specify blender.exe manually",
        blenderManualPlaceholder: "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe",
        blenderManualHint: "If automatic detection misses Blender, paste the full executable path. It is read immediately and added to the version list.",
        blenderManualSave: "Save and detect",
        blenderManualSaving: "Detecting…",
        blenderManualSaved: "Manual Blender path saved.",
        blenderManualCleared: "Manual Blender path cleared.",
        blenderManualInvalid: "Invalid manual Blender path",
        blenderManualSource: "manual",
        blenderManualClear: "Clear manual path",
        workspaceUpdated: "Workspace updated.",
        workspacePickUnavailable: "This UI cannot open a directory picker; enter the path manually.",
        workspaceInputPlaceholder: "C:\\Users\\me\\Documents\\DSH 3D Workspace",
        workspacePathHint: "Models live in this directory; other local MCPs can read the same paths.",
        workspaceFilesTitle: "Files",
        workspaceFileModel: "Model",
        workspaceFileImage: "Image",
        workspaceFileBlend: "Blender",
        workspaceModified: "Modified",
        workspaceFileCount: "files",
        server: "Server",
        endpoint: "Local endpoint",
        transport: "Transport",
        stateLabel: "State",
        toolCount: "Tools",
        configured: "Configured",
        registered: "Registered",
        signedInLabel: "Sign-in",
        expiresAt: "Token expires",
        expiresIn: "Remaining",
        refreshToken: "Refresh token",
        scope: "Scopes",
        tokenDir: "Token directory",
        onlineLabel: "Runtime",
        pid: "PID",
        startedAt: "Started",
        port: "Port",
        upstream: "Upstream",
        proxy: "Proxy",
        proxySource: "Proxy source",
        loginPort: "Callback port",
        redirect: "Redirect URI",
        loginState: "Authorization",
        finishedAt: "Finished",
        effectiveProxy: "Effective proxy",
        yes: "Yes",
        no: "No",
        direct: "Direct",
        sourceSettings: "Dashboard setting",
        sourceConfig: "Plugin config",
        sourceDirect: "Direct",
        sourceUnknown: "Unknown",
        actionDone: "Done.",
        restartFailed: "but the MCP reconnect failed",
        actionRefreshToken: "Refresh token",
        actionLogout: "Sign out",
        actionProbe: "Probe tools",
        actionSave: "Save proxy",
        actionTimeout: "The operation timed out; retry, or restart Harness if it stays stuck.",
        updateCheck: "Check for updates",
        updateChecking: "Checking…",
        updateAvailable: "Update available",
        updateTo: "Update",
        updateUpToDate: "You are up to date",
        updateCheckFailed: "Update check failed",
        updateConfirmTitle: "New version available",
        updateConfirmBody: "Update 3D MCP Studio to v",
        updateConfirmTail: "? The plugin will be reinstalled; you may need to refresh the page or restart Harness afterwards.",
        updateConfirm: "Update now",
        updateCancel: "Cancel",
        updateInstalling: "Updating",
        updateInstalled: "Update installed; restart Harness or refresh the page.",
        updateRestartShort: "Restart to apply",
        updateOverridden: "The update was installed but a higher-priority plugin patch overrides it, so it is not active; check the plugin manager for conflicts.",
        updateUnchanged: "The plugin manager made no change; restart Harness and try again.",
        updateNewerFound: "A newer version appeared in the repository: v",
        updateNewerFoundTail: "; please confirm again.",
        updateDone: "Update complete.",
        updateFailed: "Update failed: ",
        updateTimeout: "The update request was sent but the version has not changed yet; refresh later, or restart Harness if needed.",
        updateRelease: "View release",
        updateCurrent: "Current version",
        updateLatest: "Latest version",
        saving: "Saving…",
        probing: "Probing…",
        probeHint: "Probe connects to Tripo once through the MCP client and lists the tools the server returns (subject to the probe caps).",
        probeSuccess: "Probe succeeded",
        probeFailure: "Probe failed",
        probeServer: "Server",
        probeTools: "Tools",
        probeDuration: "Duration",
        probeTruncated: "The tool list was truncated",
        probeNoTools: "The server returned no tools.",
        probeStage: "Failing stage",
        probeCleanup: "Cleanup",
        proxyHint: "Leave empty for a direct connection; for example http://127.0.0.1:7897. Saving restarts the MCP connection.",
        proxySaved: "The proxy was saved; the MCP connection is restarting.",
        proxyPlaceholder: "http://127.0.0.1:7897",
        proxyDisabled: "The proxy cannot be saved while the bridge is offline.",
        logEmpty: "No actions yet.",
        logClear: "Clear",
        loadError: "Could not read the status",
        loadErrorHint: "The Host routes may not be registered. Confirm the plugin row is enabled, then refresh the page or restart Harness.",
        retry: "Retry",
        stale: "Status refresh failed; showing the previous result: ",
        footer: "Tokens stay on this machine; the panel reads status over loopback and refreshes every 4 seconds.",
        version: "Version",
        notAvailable: "—",
        never: "Never",
        tokenExpired: "Expired",
        tokenUnknown: "Unknown",
        minutes: "min",
        hours: "h",
        items: "items",
        authExplain: "Authorization uses OAuth authorization code + PKCE with client ID studio-codex and a default loopback redirect of 127.0.0.1:8765 (the panel shows the effective URI). Tokens are stored in the local token directory.",
        authOffline: "Authorization is unavailable while the bridge is offline.",
        state: {
          ready: "Connected",
          auth: "Authorization needed",
          pending: "Waiting for authorization",
          connecting: "Connecting",
          offline: "Bridge offline",
          error: "Connection failed",
          idle: "Not connected",
        },
        mcpStates: {
          connected: "Connected",
          connecting: "Connecting",
          reconnecting: "Reconnecting",
          "waiting-credentials": "Waiting for credentials",
          closed: "Closed",
          failed: "Failed",
          disabled: "Disabled",
          missing: "Not registered",
        },
        loginStates: {
          idle: "Idle",
          pending: "Waiting",
          success: "Succeeded",
          error: "Failed",
        },
      },
    };

    /* ── services, locale and formatting ────────────────────────────────── */

    function serviceOf(ctx, name) {
      try {
        if (ctx && typeof ctx.get === "function") return ctx.get(name);
        return ctx ? ctx[name] : undefined;
      } catch (error) {
        return undefined;
      }
    }

    function detectLang(ctx) {
      var locale = serviceOf(ctx, "locale");
      try {
        var snapshot = locale && typeof locale.getSnapshot === "function" ? locale.getSnapshot() : undefined;
        var active = snapshot && typeof snapshot.active === "string" ? snapshot.active : "";
        if (/^zh/i.test(active)) return "zh";
        if (/^en/i.test(active)) return "en";
        return active ? "en" : "zh";
      } catch (error) {
        return "zh";
      }
    }

    function useLang(ctx) {
      var state = React.useState(function () {
        return detectLang(ctx);
      });
      var lang = state[0];
      var setLang = state[1];
      React.useEffect(
        function () {
          var locale = serviceOf(ctx, "locale");
          if (!locale || typeof locale.subscribe !== "function") return undefined;
          return locale.subscribe(function () {
            setLang(detectLang(ctx));
          });
        },
        [ctx],
      );
      return lang;
    }

    function pad2(value) {
      return value < 10 ? "0" + value : String(value);
    }

    function formatClock(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return "—";
      var date = new Date(ms);
      return pad2(date.getHours()) + ":" + pad2(date.getMinutes()) + ":" + pad2(date.getSeconds());
    }

    function formatTime(ms, lang) {
      if (!Number.isFinite(ms) || ms <= 0) return "—";
      try {
        return new Date(ms).toLocaleString(lang === "en" ? "en-US" : "zh-CN");
      } catch (error) {
        return new Date(ms).toISOString();
      }
    }

    function formatDuration(ms) {
      if (!Number.isFinite(ms) || ms < 0) return "—";
      if (ms < 1000) return Math.round(ms) + " ms";
      return (ms / 1000).toFixed(ms < 10_000 ? 1 : 0) + " s";
    }

    function formatExpiry(ms, t, withPrefix) {
      if (!Number.isFinite(ms) || ms <= 0) return t.notAvailable;
      var diff = ms - Date.now();
      if (diff <= 0) return t.tokenExpired;
      var prefix = withPrefix === false ? "" : t.expiresIn + " ";
      var minutes = Math.ceil(diff / 60_000);
      if (minutes < 60) return prefix + minutes + " " + t.minutes;
      var hours = Math.floor(minutes / 60);
      var rest = minutes % 60;
      return prefix + hours + " " + t.hours + (rest ? " " + rest + " " + t.minutes : "");
    }

    function toolsText(count, lang) {
      if (!Number.isFinite(count)) return "—";
      if (lang === "en") return count + " tool" + (count === 1 ? "" : "s");
      return count + " 个工具";
    }

    function itemsText(count, lang) {
      if (!Number.isFinite(count)) return "—";
      if (lang === "en") return count + " item" + (count === 1 ? "" : "s");
      return count + " 项";
    }

    function filesText(count, lang) {
      if (!Number.isFinite(count)) return "—";
      if (lang === "en") return count + " file" + (count === 1 ? "" : "s");
      return count + " 个文件";
    }

    function formatBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes < 0) return "—";
      if (bytes < 1024) return bytes + " B";
      const units = ["KB", "MB", "GB", "TB"];
      let value = bytes / 1024;
      let index = 0;
      while (value >= 1024 && index < units.length - 1) {
        value /= 1024;
        index += 1;
      }
      return value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2) + " " + units[index];
    }

    function fileKindLabel(t, kind) {
      if (kind === "model") return t.workspaceFileModel;
      if (kind === "image") return t.workspaceFileImage;
      if (kind === "blend") return t.workspaceFileBlend;
      return t.notAvailable;
    }

    /* ── data ───────────────────────────────────────────────────────────── */

    function requestJson(path, options) {
      return fetch(path, Object.assign({ cache: "no-store" }, options || {})).then(function (response) {
        return response
          .json()
          .catch(function () {
            return null;
          })
          .then(function (data) {
            if (!response.ok) {
              var error = new Error((data && (data.error || data.message)) || "HTTP " + response.status);
              error.status = response.status;
              error.data = data;
              throw error;
            }
            if (data === null || typeof data !== "object" || Array.isArray(data)) {
              throw new Error("empty or invalid status response");
            }
            return data;
          });
      });
    }

    function postJson(path, body) {
      return requestJson(path, {
        method: "POST",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    }

    function withClientTimeout(promise, timeoutMs, message) {
      var timer;
      return Promise.race([
        promise,
        new Promise(function (_, reject) {
          timer = setTimeout(function () {
            reject(new Error(message));
          }, timeoutMs);
        }),
      ]).finally(function () {
        clearTimeout(timer);
      });
    }

    function useStatus(ctx) {
      var state = React.useState({ phase: "loading", data: null, error: null, updatedAt: 0 });
      var snapshot = state[0];
      var setSnapshot = state[1];
      var reloadState = React.useState(0);
      var reload = reloadState[1];
      var refresh = React.useCallback(function () {
        reload(function (value) {
          return value + 1;
        });
      }, []);

      React.useEffect(
        function () {
          var alive = true;
          var timer = null;

          function load(silent) {
            if (!alive) return;
            if (!silent) {
              setSnapshot(function (previous) {
                return {
                  phase: previous.data ? "refreshing" : "loading",
                  data: previous.data,
                  error: null,
                  updatedAt: previous.updatedAt,
                };
              });
            }
            requestJson(STATUS_URL)
              .then(function (data) {
                if (!alive) return;
                setSnapshot({ phase: "ready", data: data, error: null, updatedAt: Date.now() });
              })
              .catch(function (error) {
                if (!alive) return;
                setSnapshot(function (previous) {
                  return {
                    phase: previous.data ? "stale" : "error",
                    data: previous.data,
                    error: error.message,
                    updatedAt: previous.updatedAt,
                  };
                });
              });
          }

          load(false);
          timer = setInterval(function () {
            if (document.visibilityState !== "hidden") load(true);
          }, POLL_MS);
          return function () {
            alive = false;
            clearInterval(timer);
          };
        },
        [ctx, reloadState[0]],
      );

      return { snapshot: snapshot, refresh: refresh };
    }

    function useWorkspace(ctx) {
      var state = React.useState({ phase: "loading", data: null, error: null });
      var snapshot = state[0];
      var setSnapshot = state[1];
      var reloadState = React.useState(0);
      var reload = reloadState[1];
      var refresh = React.useCallback(function () {
        reload(function (value) {
          return value + 1;
        });
      }, []);

      React.useEffect(
        function () {
          var alive = true;
          var timer = null;
          function load(silent) {
            if (!alive) return;
            requestJson("/workspace")
              .then(function (data) {
                if (!alive) return;
                setSnapshot({ phase: "ready", data: data.workspace, error: null });
              })
              .catch(function (error) {
                if (!alive) return;
                setSnapshot(function (previous) {
                  return { phase: previous.data ? "stale" : "error", data: previous.data, error: error.message };
                });
              });
          }
          load(false);
          timer = setInterval(function () {
            if (document.visibilityState !== "hidden") load(true);
          }, 12_000);
          return function () {
            alive = false;
            clearInterval(timer);
          };
        },
        [ctx, reloadState[0]],
      );
      return { snapshot: snapshot, refresh: refresh };
    }

    function useBlenderStatus(ctx) {
      var state = React.useState({ phase: "loading", data: null, error: null });
      var snapshot = state[0];
      var setSnapshot = state[1];
      var reloadState = React.useState(0);
      var reload = reloadState[1];
      var forceRef = React.useRef(false);
      var refresh = React.useCallback(function (force) {
        forceRef.current = force === true;
        reload(function (value) {
          return value + 1;
        });
      }, []);

      React.useEffect(
        function () {
          var alive = true;
          var timer = null;
          function load(force) {
            if (!alive) return;
            requestJson("/blender/status" + (force ? "?force=1" : ""))
              .then(function (data) {
                if (!alive) return;
                setSnapshot({ phase: "ready", data: data, error: null });
              })
              .catch(function (error) {
                if (!alive) return;
                setSnapshot(function (previous) {
                  return { phase: previous.data ? "stale" : "error", data: previous.data, error: error.message };
                });
              });
          }
          var force = forceRef.current;
          forceRef.current = false;
          load(force);
          timer = setInterval(function () {
            if (document.visibilityState !== "hidden") load(false);
          }, 15_000);
          return function () {
            alive = false;
            clearInterval(timer);
          };
        },
        [ctx, reloadState[0]],
      );
      return { snapshot: snapshot, refresh: refresh };
    }

    function overall(data, t, lang) {
      if (!data) return { tone: "idle", label: t.loadingShort, hint: t.loading };
      if (!data.bridge || !data.bridge.online) {
        return {
          tone: "offline",
          label: t.state.offline,
          hint: (data.bridge && data.bridge.error) || data.error || t.offlineBody,
        };
      }
      if (data.login && data.login.state === "pending") {
        return { tone: "pending", label: t.state.pending, hint: t.authPendingHint };
      }
      if (data.login && data.login.state === "error") {
        return {
          tone: "error",
          label: t.loginStates.error,
          hint: data.login.error || t.loginErrorHint,
        };
      }
      if (!data.auth || !data.auth.signedIn) {
        return { tone: "auth", label: t.state.auth, hint: t.authBody };
      }
      if (data.auth.expired) {
        return { tone: "auth", label: t.state.auth, hint: t.tokenExpiredHint };
      }
      var mcp = data.mcp && data.mcp.status ? data.mcp.status : { state: "missing" };
      if (mcp.state === "connected") {
        return {
          tone: "ready",
          label: t.state.ready,
          hint: typeof mcp.toolCount === "number" ? toolsText(mcp.toolCount, lang) : t.readyBody,
        };
      }
      if (mcp.state === "connecting" || mcp.state === "reconnecting") {
        return { tone: "connecting", label: t.state.connecting, hint: t.connectingBody };
      }
      if (mcp.state === "failed") {
        return { tone: "error", label: t.state.error, hint: mcp.lastError || t.errorBody };
      }
      if (mcp.state === "waiting-credentials") {
        return { tone: "auth", label: t.state.auth, hint: mcp.lastError || t.authBody };
      }
      if (mcp.state === "missing") {
        return { tone: "idle", label: t.mcpStates.missing, hint: t.mcpMissingHint };
      }
      if (mcp.state === "closed") {
        return { tone: "idle", label: t.mcpStates.closed, hint: t.mcpClosedHint };
      }
      if (mcp.state === "disabled") {
        return { tone: "idle", label: t.mcpStates.disabled, hint: t.mcpDisabledHint };
      }
      return { tone: "idle", label: t.state.idle, hint: t.mcpClosedHint };
    }

    function mcpTone(state) {
      if (state === "connected") return "ready";
      if (state === "failed") return "error";
      if (state === "waiting-credentials") return "auth";
      if (state === "connecting" || state === "reconnecting") return "pending";
      return "idle";
    }

    function loginTone(state) {
      if (state === "success") return "ready";
      if (state === "error") return "error";
      if (state === "pending") return "pending";
      return "idle";
    }

    function sourceLabel(t, source) {
      if (source === "settings") return t.sourceSettings;
      if (source === "config") return t.sourceConfig;
      if (source === "direct") return t.sourceDirect;
      return t.sourceUnknown;
    }

    function samePath(left, right) {
      const normalize = function (value) {
        return String(value || "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
      };
      return normalize(left) !== "" && normalize(left) === normalize(right);
    }

    function themeLabel(t, value) {
      if (value === "pink") return t.themePink;
      if (value === "white") return t.themeWhite;
      if (value === "black") return t.themeBlack;
      return t.themeSystem;
    }

    var THEME_PALETTES = {
      pink: {
        "--dsw-alias-bg-base": "#fff5f8",
        "--dsw-alias-bg-layer-1": "#fffafd",
        "--dsw-alias-bg-layer-2": "#ffeaf2",
        "--dsw-alias-bg-overlay": "#fffafd",
        "--dsw-alias-border-l1": "#f0c7d7",
        "--dsw-alias-border-l2": "#dda6bd",
        "--dsw-alias-brand-primary": "#b31557",
        "--dsw-alias-label-primary": "#38121f",
        "--dsw-alias-label-secondary": "#7d4558",
        "--dsw-alias-label-tertiary": "#9a6878",
        "--dsw-alias-state-success-primary": "#1f7a4d",
        "--dsw-alias-state-error-primary": "#b3122e",
        "--dsw-alias-state-warn-primary": "#9a6300",
        "--dsw-alias-state-idle-primary": "#7d4558",
        "--dsw-alias-button-primary-fill": "#b31557",
        "--dsw-alias-button-primary-hover": "#97104a",
        "--dsw-alias-label-primary-foreground": "#ffffff",
      },
      white: {
        "--dsw-alias-bg-base": "#ffffff",
        "--dsw-alias-bg-layer-1": "#ffffff",
        "--dsw-alias-bg-layer-2": "#f3f5f8",
        "--dsw-alias-bg-overlay": "#ffffff",
        "--dsw-alias-border-l1": "#e2e5ea",
        "--dsw-alias-border-l2": "#cbd1da",
        "--dsw-alias-brand-primary": "#111318",
        "--dsw-alias-label-primary": "#111318",
        "--dsw-alias-label-secondary": "#59606b",
        "--dsw-alias-label-tertiary": "#7b838f",
        "--dsw-alias-state-success-primary": "#1f7a4d",
        "--dsw-alias-state-error-primary": "#b3122e",
        "--dsw-alias-state-warn-primary": "#946200",
        "--dsw-alias-state-idle-primary": "#7b838f",
        "--dsw-alias-button-primary-fill": "#111318",
        "--dsw-alias-button-primary-hover": "#2b3038",
        "--dsw-alias-label-primary-foreground": "#ffffff",
      },
      black: {
        "--dsw-alias-bg-base": "#08090c",
        "--dsw-alias-bg-layer-1": "#101218",
        "--dsw-alias-bg-layer-2": "#171a21",
        "--dsw-alias-bg-overlay": "#12151b",
        "--dsw-alias-border-l1": "#292e38",
        "--dsw-alias-border-l2": "#3b4250",
        "--dsw-alias-brand-primary": "#f5f6f8",
        "--dsw-alias-label-primary": "#f5f6f8",
        "--dsw-alias-label-secondary": "#a6adb9",
        "--dsw-alias-label-tertiary": "#7e8694",
        "--dsw-alias-state-success-primary": "#5dd39e",
        "--dsw-alias-state-error-primary": "#ff7474",
        "--dsw-alias-state-warn-primary": "#ffbf5c",
        "--dsw-alias-state-idle-primary": "#a6adb9",
        "--dsw-alias-button-primary-fill": "#f5f6f8",
        "--dsw-alias-button-primary-hover": "#dfe3e9",
        "--dsw-alias-label-primary-foreground": "#08090c",
      },
    };

    function themeStyle(value) {
      var palette = THEME_PALETTES[value] || THEME_PALETTES.white;
      return Object.assign({ colorScheme: value === "black" ? "dark" : "light" }, palette);
    }

    function mcpLabel(t, state) {
      return (t.mcpStates && t.mcpStates[state]) || state || t.notAvailable;
    }

    function loginLabel(t, state) {
      return (t.loginStates && t.loginStates[state]) || state || t.notAvailable;
    }

    function accountLabel(t, auth, bridgeOnline) {
      if (!bridgeOnline) return t.unknown;
      if (!auth || !auth.signedIn) return t.signedOut;
      if (auth.expired) return t.expiredSignedIn;
      return t.signedIn;
    }

    function accountTone(auth, bridgeOnline) {
      if (!bridgeOnline) return "idle";
      if (!auth || !auth.signedIn || auth.expired) return "auth";
      return "ready";
    }

    /* ── small components ───────────────────────────────────────────────── */

    function Glyph(props) {
      var size = typeof props.size === "number" && props.size > 0 ? props.size : 16;
      var common = {
        viewBox: "0 0 24 24",
        width: size,
        height: size,
        fill: "none",
        stroke: "currentColor",
        strokeWidth: props.weight || 1.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        focusable: "false",
        style: { display: "block", flex: "none" },
      };
      var children;
      switch (props.name) {
        case "cube":
          children = [
            h("path", { key: "a", d: "M12 2.6 21 7.8v9.4L12 22.4 3 17.2V7.8L12 2.6Z" }),
            h("path", { key: "b", d: "M3 7.8 12 13l9-5.2M12 13v9.4" }),
          ];
          break;
        case "refresh":
          children = [
            h("path", { key: "a", d: "M20 11a8 8 0 1 0-2.3 6.4" }),
            h("path", { key: "b", d: "M20 4.5V11h-6.5" }),
          ];
          break;
        case "plug":
          children = [
            h("path", { key: "a", d: "M9 7V3M15 7V3" }),
            h("path", { key: "b", d: "M6 7h12v4a6 6 0 0 1-12 0V7Z" }),
            h("path", { key: "c", d: "M12 17v4" }),
          ];
          break;
        case "key":
          children = [
            h("circle", { key: "a", cx: 8, cy: 8, r: 4.5 }),
            h("path", { key: "b", d: "m11.5 11.5 8 8M16 16l2-2M19 19l2-2" }),
          ];
          break;
        case "link":
          children = [
            h("path", { key: "a", d: "M14 4h6v6" }),
            h("path", { key: "b", d: "M20 4 11 13" }),
            h("path", { key: "c", d: "M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5" }),
          ];
          break;
        case "shield":
          children = [
            h("path", { key: "a", d: "M12 2.8 20 6v5.5c0 4.8-3.3 8.1-8 9.7-4.7-1.6-8-4.9-8-9.7V6l8-3.2Z" }),
            h("path", { key: "b", d: "m8.6 11.8 2.2 2.2 4.6-4.6" }),
          ];
          break;
        case "server":
          children = [
            h("rect", { key: "a", x: 3, y: 4, width: 18, height: 6, rx: 1.4 }),
            h("rect", { key: "b", x: 3, y: 14, width: 18, height: 6, rx: 1.4 }),
            h("path", { key: "c", d: "M7 7h.01M7 17h.01" }),
          ];
          break;
        case "tools":
          children = [
            h("path", { key: "a", d: "M14.5 6.5a4 4 0 0 0-5.6 5.6L4 17l3 3 4.9-4.9a4 4 0 0 0 5.6-5.6l-2.5 2.5-2.5-2.5 2-3Z" }),
          ];
          break;
        case "alert":
          children = [
            h("path", { key: "a", d: "M12 3 22 20H2L12 3Z" }),
            h("path", { key: "b", d: "M12 9v5M12 17h.01" }),
          ];
          break;
        case "check":
          children = [h("path", { key: "a", d: "m4 12.5 5 5L20 6.5" })];
          break;
        case "clock":
          children = [
            h("circle", { key: "a", cx: 12, cy: 12, r: 9 }),
            h("path", { key: "b", d: "M12 7v5.3l3.4 2" }),
          ];
          break;
        case "trash":
          children = [
            h("path", { key: "a", d: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" }),
            h("path", { key: "b", d: "M10 11v5M14 11v5" }),
          ];
          break;
        case "globe":
          children = [
            h("circle", { key: "a", cx: 12, cy: 12, r: 9 }),
            h("path", { key: "b", d: "M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21M12 3c-2.5 2.5-3.8 5.5-3.8 9S9.5 18.5 12 21" }),
          ];
          break;
        default:
          children = [h("circle", { key: "a", cx: 12, cy: 12, r: 8 })];
      }
      return h("svg", common, children);
    }

    function Button(props) {
      var variant = props.variant || "ghost";
      return h(
        "button",
        {
          type: "button",
          className: "tp-btn tp-btn-" + variant + (props.className ? " " + props.className : ""),
          onClick: props.onClick,
          disabled: props.disabled === true,
          title: props.title,
          autoFocus: props.autoFocus === true,
          "aria-busy": props.busy === true ? "true" : undefined,
        },
        props.icon ? h("span", { className: "tp-btnIcon" }, props.icon) : null,
        h("span", null, props.children),
      );
    }

    function StatusPill(props) {
      return h(
        "span",
        { className: "tp-pill is-" + props.tone, role: "status" },
        h("span", { className: "tp-dot" }),
        props.label,
      );
    }

    function StateChip(props) {
      return h("span", { className: "tp-stateChip is-" + props.tone }, props.label);
    }

    function Badge(props) {
      return h("span", { className: "tp-badge" + (props.tone ? " is-" + props.tone : "") }, props.children);
    }

    function KV(props) {
      if (props.v === undefined || props.v === null) return null;
      return h(
        "div",
        { className: "tp-kv" },
        h("dt", null, props.k),
        h("dd", { className: props.mono === false ? undefined : "tp-mono" }, props.v),
      );
    }

    function Card(props) {
      return h(
        "section",
        { className: "tp-card" + (props.wide ? " tp-span2" : "") },
        h(
          "div",
          { className: "tp-cardHead" },
          h("h2", { className: "tp-cardTitle" }, props.title),
          props.aside ? h("span", { className: "tp-cardAside" }, props.aside) : null,
        ),
        props.children,
      );
    }

    function Banner(props) {
      return h(
        "section",
        { className: "tp-banner is-" + props.tone },
        h("div", { className: "tp-bannerIcon" }, h(Glyph, { name: props.icon || "alert", size: 19 })),
        h(
          "div",
          { className: "tp-bannerBody" },
          h("h2", { className: "tp-bannerTitle" }, props.title),
          h("p", { className: "tp-bannerText" }, props.text),
        ),
        props.children ? h("div", { className: "tp-bannerActions" }, props.children) : null,
      );
    }

    function SidebarIcon(props) {
      var size = typeof props.size === "number" && props.size > 0 ? props.size : 18;
      var active = props.active === true;
      return h(
        "svg",
        {
          viewBox: "0 0 64 64",
          width: size,
          height: size,
          "aria-hidden": "true",
          focusable: "false",
          style: { display: "block", opacity: active ? 1 : 0.72 },
        },
        h("path", {
          d: "M32 5 57 19.5 32 34 7 19.5 32 5Z",
          fill: "currentColor",
          opacity: 0.16,
        }),
        h("path", {
          d: "M32 5 57 19.5v25L32 59 7 44.5v-25L32 5Z",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 4.5,
          strokeLinejoin: "round",
        }),
        h("path", {
          d: "M7 19.5 32 34l25-14.5M32 34v25",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 4.5,
          strokeLinejoin: "round",
        }),
      );
    }

    /* ── dashboard ──────────────────────────────────────────────────────── */

    function Dashboard(props) {
      var ctx = props.ctx;
      var lang = useLang(ctx);
      var t = MESSAGES[lang] || MESSAGES.zh;
      var status = useStatus(ctx);
      var snapshot = status.snapshot;
      var data = snapshot.data;
      var health = overall(data, t, lang);
      var effectiveTheme = themeSetting === "system" ? (systemDark ? "black" : "white") : themeSetting;
      var rootThemeClass = "tp-theme-" + effectiveTheme;
      var rootClass = "tp-root " + rootThemeClass;
      var rootThemeStyle = themeStyle(effectiveTheme);
      var themeSummary =
        themeLabel(t, themeSetting) +
        (themeSetting === "system" ? " · " + (systemDark ? t.themeBlack : t.themeWhite) : "");
      var workspaceState = useWorkspace(ctx);
      var workspaceSnapshot = workspaceState.snapshot;
      var workspaceData = workspaceSnapshot.data;
      var blenderState = useBlenderStatus(ctx);
      var blenderSnapshot = blenderState.snapshot;
      var blenderData = blenderSnapshot.data;

      var busyState = React.useState(null);
      var busy = busyState[0];
      var setBusy = busyState[1];
      var busyRef = React.useRef(false);

      var noticeState = React.useState(null);
      var notice = noticeState[0];
      var setNotice = noticeState[1];

      var logState = React.useState([]);
      var log = logState[0];
      var setLog = logState[1];

      var probeState = React.useState(null);
      var probe = probeState[0];
      var setProbe = probeState[1];
      var probeAtState = React.useState(0);
      var probeAt = probeAtState[0];
      var setProbeAt = probeAtState[1];

      var authUrlState = React.useState(null);
      var authUrl = authUrlState[0];
      var setAuthUrl = authUrlState[1];
      var popupState = React.useState(false);
      var popupBlocked = popupState[0];
      var setPopupBlocked = popupState[1];
      var authWindowRef = React.useRef(null);

      var confirmState = React.useState(false);
      var confirmLogout = confirmState[0];
      var setConfirmLogout = confirmState[1];

      var proxyState = React.useState("");
      var proxyDraft = proxyState[0];
      var setProxyDraft = proxyState[1];
      var proxyTouched = React.useRef(false);

      var blenderBusyState = React.useState(null);
      var blenderBusy = blenderBusyState[0];
      var setBlenderBusy = blenderBusyState[1];
      var blenderBusyRef = React.useRef(false);
      var selectedBlenderState = React.useState("");
      var selectedBlenderId = selectedBlenderState[0];
      var setSelectedBlenderId = selectedBlenderState[1];
      var blenderTestState = React.useState(null);
      var blenderTest = blenderTestState[0];
      var setBlenderTest = blenderTestState[1];

      var workspaceBusyState = React.useState(null);
      var workspaceBusy = workspaceBusyState[0];
      var setWorkspaceBusy = workspaceBusyState[1];
      var workspaceBusyRef = React.useRef(false);
      var workspaceDraftState = React.useState("");
      var workspaceDraft = workspaceDraftState[0];
      var setWorkspaceDraft = workspaceDraftState[1];
      var workspaceUrlState = React.useState("");
      var workspaceUrl = workspaceUrlState[0];
      var setWorkspaceUrl = workspaceUrlState[1];

      var themeInit = "system";
      try {
        var storedTheme = window.localStorage.getItem("dsh-3d-theme");
        if (storedTheme === "pink" || storedTheme === "white" || storedTheme === "black" || storedTheme === "system") {
          themeInit = storedTheme;
        }
      } catch {}
      var themeSettingState = React.useState(themeInit);
      var themeSetting = themeSettingState[0];
      var setThemeSetting = themeSettingState[1];
      var preferredFormatState = React.useState("glb");
      var preferredFormat = preferredFormatState[0];
      var setPreferredFormat = preferredFormatState[1];
      var systemDarkState = React.useState(false);
      var systemDark = systemDarkState[0];
      var setSystemDark = systemDarkState[1];
      var settingsBusyState = React.useState(false);
      var settingsBusy = settingsBusyState[0];
      var setSettingsBusy = settingsBusyState[1];
      var blenderPathDraftState = React.useState("");
      var blenderPathDraft = blenderPathDraftState[0];
      var setBlenderPathDraft = blenderPathDraftState[1];
      var settingsSeededRef = React.useRef(false);

      var updateConfirmState = React.useState(false);
      var updateConfirm = updateConfirmState[0];
      var setUpdateConfirm = updateConfirmState[1];
      var updateTargetState = React.useState("");
      var updateTarget = updateTargetState[0];
      var setUpdateTarget = updateTargetState[1];
      var updateCheckingState = React.useState(false);
      var updateChecking = updateCheckingState[0];
      var setUpdateChecking = updateCheckingState[1];
      var updateInstallingState = React.useState(false);
      var updateInstalling = updateInstallingState[0];
      var setUpdateInstalling = updateInstallingState[1];
      var updateInstallStaleState = React.useState(false);
      var updateInstallStale = updateInstallStaleState[0];
      var setUpdateInstallStale = updateInstallStaleState[1];
      var updateRestartNeededState = React.useState(false);
      var updateRestartNeeded = updateRestartNeededState[0];
      var setUpdateRestartNeeded = updateRestartNeededState[1];
      var updatePollRef = React.useRef(null);
      var updateFlowRef = React.useRef(null);

      var lastLogin = React.useRef(null);
      var autoRestarting = React.useRef(false);
      var lastBridgePid = React.useRef(null);

      React.useEffect(
        function () {
          if (!notice || notice.kind === "error") return undefined;
          var timer = setTimeout(function () {
            setNotice(null);
          }, 8000);
          return function () {
            clearTimeout(timer);
          };
        },
        [notice],
      );

      React.useEffect(
        function () {
          return function () {
            if (updatePollRef.current) clearTimeout(updatePollRef.current);
            if (updateFlowRef.current) updateFlowRef.current.done = true;
          };
        },
        [],
      );

      React.useEffect(
        function () {
          if (!updateConfirm) return undefined;
          var onKey = function (event) {
            if (event.key === "Escape") setUpdateConfirm(false);
          };
          document.addEventListener("keydown", onKey);
          return function () {
            document.removeEventListener("keydown", onKey);
          };
        },
        [updateConfirm],
      );

      React.useEffect(
        function () {
          if (!confirmLogout) return undefined;
          var timer = setTimeout(function () {
            setConfirmLogout(false);
          }, 4000);
          return function () {
            clearTimeout(timer);
          };
        },
        [confirmLogout],
      );

      React.useEffect(
        function () {
          if (!data || !data.bridge || !data.bridge.online || !data.bridge.pid) return;
          if (lastBridgePid.current !== null && lastBridgePid.current !== data.bridge.pid) {
            setProbe(null);
            setProbeAt(0);
          }
          lastBridgePid.current = data.bridge.pid;
        },
        [data],
      );

      React.useEffect(
        function () {
          if (!blenderData) return;
          var versions = (blenderData.detection && blenderData.detection.versions) || [];
          if (versions.some(function (entry) { return entry.id === selectedBlenderId; })) return;
          var savedExecutable = blenderData.state && blenderData.state.executable;
          var match =
            versions.find(function (entry) { return entry.executable === savedExecutable; }) || versions[0];
          setSelectedBlenderId(match ? match.id : "");
        },
        [blenderData, selectedBlenderId],
      );

      React.useEffect(
        function () {
          if (blenderData && blenderData.lastTest) setBlenderTest(blenderData.lastTest);
        },
        [blenderData && blenderData.lastTest && blenderData.lastTest.at],
      );

      React.useEffect(
        function () {
          if (workspaceData && workspaceData.path) setWorkspaceDraft(workspaceData.path);
        },
        [workspaceData && workspaceData.path],
      );

      React.useEffect(
        function () {
          if (!data) return;
          var value = "";
          if (data.bridge && data.bridge.online) {
            value = data.bridge.proxy || "";
            if (!value && data.bridge.proxySource === "config" && data.config && data.config.proxySeed) {
              value = data.config.proxySeed;
            }
          }
          if (!proxyTouched.current) setProxyDraft(value);
        },
        [data],
      );

      React.useEffect(
        function () {
          if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
          var query = window.matchMedia("(prefers-color-scheme: dark)");
          var update = function () {
            setSystemDark(query.matches === true);
          };
          update();
          if (typeof query.addEventListener === "function") {
            query.addEventListener("change", update);
            return function () {
              query.removeEventListener("change", update);
            };
          }
          if (typeof query.addListener === "function") {
            query.addListener(update);
            return function () {
              query.removeListener(update);
            };
          }
          return undefined;
        },
        [],
      );

      React.useEffect(
        function () {
          if (!data || !data.settings || settingsSeededRef.current) return;
          settingsSeededRef.current = true;
          var saved = data.settings;
          if (typeof saved.theme === "string") setThemeSetting(saved.theme);
          if (typeof saved.preferredFormat === "string") setPreferredFormat(saved.preferredFormat);
          setBlenderPathDraft(typeof saved.blenderPath === "string" ? saved.blenderPath : "");
        },
        [data],
      );

      React.useEffect(
        function () {
          var install = data && data.update && data.update.install;
          if (!install || install.status !== "installing" || updateFlowRef.current) return undefined;
          var flow = { done: false };
          updateFlowRef.current = flow;
          setUpdateInstalling(true);
          pollUpdate(install.target || "", install.startedAt || Date.now(), flow);
          return function () {
            flow.done = true;
            if (updateFlowRef.current === flow) updateFlowRef.current = null;
            if (updatePollRef.current) {
              clearTimeout(updatePollRef.current);
              updatePollRef.current = null;
            }
            setUpdateInstalling(false);
          };
        },
        [
          data && data.update && data.update.install && data.update.install.status,
          data && data.update && data.update.install && data.update.install.startedAt,
          data && data.update && data.update.install && data.update.install.target,
        ],
      );

      React.useEffect(
        function () {
          if (!data || !data.login || data.login.state !== "pending") setAuthUrl(null);
        },
        [data],
      );

      React.useEffect(
        function () {
          if (!data || !data.login || data.login.state !== "success") return;
          var stamp = data.login.finishedAt || 0;
          if (!stamp || Date.now() - stamp > 120_000) return;
          var sessionKey = "dsh-tripo-mcp:login-restart:" + stamp;
          try {
            if (window.sessionStorage && window.sessionStorage.getItem(sessionKey)) return;
            if (window.sessionStorage) window.sessionStorage.setItem(sessionKey, "1");
          } catch (error) {
            /* storage can be unavailable; the ref still guards this mount */
          }
          if (lastLogin.current === stamp || autoRestarting.current) return;
          lastLogin.current = stamp;
          autoRestarting.current = true;
          try {
            if (authWindowRef.current && !authWindowRef.current.closed) authWindowRef.current.close();
          } catch (error) {
            /* the popup may already be gone */
          }
          authWindowRef.current = null;
          setPopupBlocked(false);
          setProbe(null);
          setProbeAt(0);
          postJson("/tripo-mcp/restart")
            .then(function () {
              setNotice({ kind: "success", text: t.loginSuccess });
              status.refresh();
            })
            .catch(function (error) {
              setNotice({ kind: "warn", text: t.loginSuccessNoRestart + " " + error.message });
            })
            .finally(function () {
              autoRestarting.current = false;
            });
        },
        [data, t, status.refresh],
      );

      function pushLog(kind, text) {
        setLog(function (previous) {
          return [
            {
              id: Date.now() + "-" + Math.random().toString(36).slice(2, 7),
              at: Date.now(),
              kind: kind,
              text: text,
            },
          ]
            .concat(previous)
            .slice(0, 8);
        });
      }

      function run(action, path, options) {
        if (busyRef.current) return Promise.resolve();
        options = options || {};
        busyRef.current = true;
        setBusy(action);
        setNotice(null);
        return postJson(path, options.body)
          .then(function (result) {
            var probeResult = result && result.probe ? result.probe : null;
            if (probeResult) {
              setProbe(probeResult);
              setProbeAt(Date.now());
            }
            if (probeResult && probeResult.ok === false) {
              var probeMessage = t.probeFailure + (probeResult.message ? ": " + probeResult.message : "");
              setNotice({ kind: "error", text: probeMessage });
              pushLog("fail", (options.label || action) + " · " + probeMessage);
              status.refresh();
              return result;
            }
            var text = options.successText || t.actionDone;
            var warning = Boolean(result && result.restart === "failed");
            var message = warning
              ? text + " " + t.restartFailed + (result.restartError ? ": " + result.restartError : "")
              : text;
            setNotice({ kind: warning ? "warn" : "success", text: message });
            pushLog(warning ? "fail" : "ok", (options.label || action) + " · " + message);
            if (action === "restart" || action === "settings" || action === "logout") {
              setProbe(null);
              setProbeAt(0);
            }
            status.refresh();
            return result;
          })
          .catch(function (error) {
            if (action === "probe") {
              setProbe(null);
              setProbeAt(0);
            }
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", (options.label || action) + " · " + error.message);
            status.refresh();
          })
          .finally(function () {
            busyRef.current = false;
            setBusy(null);
          });
      }

      function startLogin() {
        if (busyRef.current) return;
        try {
          if (authWindowRef.current && !authWindowRef.current.closed) authWindowRef.current.close();
        } catch (error) {
          /* the popup may already be gone */
        }
        authWindowRef.current = null;
        setPopupBlocked(false);
        var popup = null;
        try {
          popup = window.open("about:blank", "tripo-oauth", "popup=yes,width=620,height=800");
        } catch (error) {
          popup = null;
        }
        authWindowRef.current = popup;
        if (!popup) setPopupBlocked(true);
        busyRef.current = true;
        setBusy("login");
        setNotice(null);
        postJson("/tripo-mcp/login")
          .then(function (result) {
            var url = result && result.login && result.login.authorizeUrl;
            if (url) {
              setAuthUrl(url);
              if (popup && !popup.closed) {
                try {
                  popup.location.replace(url);
                } catch (error) {
                  popup.location.href = url;
                }
              } else {
                setPopupBlocked(true);
                setNotice({ kind: "warn", text: t.popupBlocked });
              }
              pushLog("ok", t.reauth + " · " + t.waitingTitle);
            } else {
              if (popup && !popup.closed) popup.close();
              authWindowRef.current = null;
              setPopupBlocked(false);
              setAuthUrl(null);
              var message = (result && result.login && result.login.error) || t.loginFailed;
              setNotice({ kind: "error", text: message });
              pushLog("fail", t.reauth + " · " + message);
            }
            status.refresh();
          })
          .catch(function (error) {
            if (popup && !popup.closed) popup.close();
            authWindowRef.current = null;
            setPopupBlocked(false);
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", t.reauth + " · " + error.message);
            status.refresh();
          })
          .finally(function () {
            busyRef.current = false;
            setBusy(null);
          });
      }

      function cancelLogin() {
        if (busyRef.current) return;
        run("cancel-login", "/tripo-mcp/login/cancel", {
          label: t.cancelLogin,
          successText: t.actionDone,
        }).then(function (result) {
          if (!result) return;
          try {
            if (authWindowRef.current && !authWindowRef.current.closed) authWindowRef.current.close();
          } catch (error) {
            /* the popup may already be gone */
          }
          authWindowRef.current = null;
          setAuthUrl(null);
          setPopupBlocked(false);
        });
      }

      function requestLogout() {
        if (!confirmLogout) {
          setConfirmLogout(true);
          return;
        }
        setConfirmLogout(false);
        run("logout", "/tripo-mcp/logout", {
          label: t.actionLogout,
          successText: t.logoutDone,
        }).then(function (result) {
          if (!result) return;
          try {
            if (authWindowRef.current && !authWindowRef.current.closed) authWindowRef.current.close();
          } catch (error) {
            /* the popup may already be gone */
          }
          authWindowRef.current = null;
          setAuthUrl(null);
          setPopupBlocked(false);
          setProbe(null);
          setProbeAt(0);
        });
      }

      function saveProxy() {
        if (!bridgeOnline || busyRef.current) return;
        var value = proxyDraft.trim();
        run("settings", "/tripo-mcp/settings", {
          label: t.actionSave,
          body: { proxy: value },
          successText: t.proxySaved,
        }).then(function (result) {
          proxyTouched.current = !result;
        });
      }

      function checkUpdates() {
        if (updateChecking || updateInstalling) return;
        setUpdateChecking(true);
        setNotice(null);
        requestJson("/tripo-mcp/update")
          .then(function (data) {
            status.refresh();
            var info = (data && data.update) || {};
            if (info.error) {
              setNotice({ kind: "error", text: t.updateCheckFailed + ": " + info.error });
              return;
            }
            if (info.available && info.latest) {
              setUpdateTarget(info.latest.version);
              setUpdateConfirm(true);
              return;
            }
            setNotice({ kind: "success", text: t.updateUpToDate });
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: t.updateCheckFailed + ": " + error.message });
          })
          .finally(function () {
            setUpdateChecking(false);
          });
      }

      function handleUpdateClick() {
        if (updateNeedsRestart) return;
        if (updateAvailable) {
          setUpdateTarget(updateLatestVersion);
          setUpdateConfirm(true);
          return;
        }
        checkUpdates();
      }

      function pollUpdate(target, startedAt, flow) {
        if (updatePollRef.current) {
          clearTimeout(updatePollRef.current);
          updatePollRef.current = null;
        }
        function finish(text, kind) {
          if (flow.done) return;
          flow.done = true;
          if (updateFlowRef.current === flow) updateFlowRef.current = null;
          updatePollRef.current = null;
          setUpdateInstalling(false);
          setNotice({ kind: kind, text: text });
          status.refresh();
        }
        function schedule(delay) {
          if (flow.done) return;
          updatePollRef.current = setTimeout(tick, delay);
        }
        function tick() {
          if (flow.done) return;
          requestJson("/tripo-mcp/status")
            .then(function (data) {
              if (flow.done) return;
              var version = data && data.package ? data.package.version : null;
              var install = (data && data.update && data.update.install) || {};
              if (version === target) {
                setUpdateRestartNeeded(false);
                finish(t.updateDone, "success");
                return;
              }
              if (install.status === "restart-required") {
                setUpdateRestartNeeded(true);
                finish(t.updateInstalled, "warn");
                return;
              }
              if (install.status === "installed") {
                setUpdateRestartNeeded(true);
                finish(t.updateInstalled, "warn");
                return;
              }
              if (install.status === "failed") {
                finish(t.updateFailed + (install.error || t.unknown), "error");
                return;
              }
              if (install.status === "overridden") {
                finish(t.updateOverridden, "warn");
                return;
              }
              if (install.status === "unchanged") {
                finish(t.updateUnchanged, "warn");
                return;
              }
              if (install.status === "installing") {
                if (install.startedAt && Date.now() - install.startedAt > 60_000) {
                  setUpdateInstallStale(true);
                  finish(t.updateTimeout, "warn");
                  return;
                }
              } else {
                setUpdateInstallStale(false);
              }
              if (Date.now() - startedAt > 60_000) {
                setUpdateInstallStale(true);
                finish(t.updateTimeout, "warn");
                return;
              }
              schedule(2_500);
            })
            .catch(function () {
              if (flow.done) return;
              if (Date.now() - startedAt > 60_000) {
                setUpdateInstallStale(true);
                finish(t.updateTimeout, "warn");
                return;
              }
              schedule(2_500);
            });
        }
        schedule(1_200);
      }

      function updateErrorDetail(error) {
        var data = error && error.data;
        var diagnostic =
          (data && data.diagnostic) ||
          (data && data.install && data.install.result && data.install.result.error && data.install.result.error.diagnostic);
        return diagnostic || (error && error.message) || "";
      }

      function confirmUpdate() {
        var target = updateTarget;
        if (!target) {
          setUpdateConfirm(false);
          return;
        }
        setUpdateConfirm(false);
        setUpdateInstalling(true);
        setUpdateInstallStale(false);
        setUpdateRestartNeeded(false);
        setNotice({ kind: "success", text: t.updateInstalling + " v" + target + "…" });
        var startedAt = Date.now();
        var flow = { done: false };
        updateFlowRef.current = flow;
        function endFlow() {
          flow.done = true;
          if (updateFlowRef.current === flow) updateFlowRef.current = null;
          if (updatePollRef.current) {
            clearTimeout(updatePollRef.current);
            updatePollRef.current = null;
          }
        }
        // Poll from the first second: the install replaces this Host process and
        // its HTTP response can be lost before the fetch settles.
        pollUpdate(target, startedAt, flow);
        postJson("/tripo-mcp/update/install", { version: target })
          .then(function (result) {
            if (flow.done) return;
            var install = (result && result.install) || {};
            var currentVersion =
              result && result.status && result.status.package ? result.status.package.version : null;
            if (install.status === "failed") {
              endFlow();
              setUpdateInstalling(false);
              setNotice({ kind: "error", text: t.updateFailed + updateErrorDetail({ data: result }) });
              status.refresh();
              return;
            }
            if (install.status === "restart-required" || install.status === "installed") {
              endFlow();
              setUpdateInstalling(false);
              if (currentVersion === target) {
                setUpdateRestartNeeded(false);
                setNotice({ kind: "success", text: t.updateDone });
              } else {
                setUpdateRestartNeeded(true);
                setNotice({ kind: "warn", text: t.updateInstalled });
              }
              status.refresh();
              return;
            }
            if (install.status === "overridden") {
              endFlow();
              setUpdateInstalling(false);
              setNotice({ kind: "warn", text: t.updateOverridden });
              status.refresh();
              return;
            }
            if (install.status === "unchanged") {
              endFlow();
              setUpdateInstalling(false);
              setNotice({ kind: "warn", text: t.updateUnchanged });
              status.refresh();
              return;
            }
          })
          .catch(function (error) {
            if (flow.done) return;
            var data = (error && error.data) || {};
            var info = data.update || {};
            if (error.status === 409) {
              endFlow();
              setUpdateInstalling(false);
              if (
                info.install &&
                (info.install.status === "restart-required" || info.install.status === "installed")
              ) {
                setUpdateRestartNeeded(true);
                setNotice({ kind: "warn", text: t.updateInstalled });
              } else if (info.available && info.latest) {
                setUpdateTarget(info.latest.version);
                setUpdateConfirm(true);
                setNotice({
                  kind: "warn",
                  text: t.updateNewerFound + info.latest.version + t.updateNewerFoundTail,
                });
              } else {
                setNotice({ kind: "success", text: t.updateUpToDate });
              }
              status.refresh();
              return;
            }
            if (error.status) {
              endFlow();
              setUpdateInstalling(false);
              setNotice({ kind: "error", text: t.updateFailed + updateErrorDetail(error) });
              status.refresh();
              return;
            }
            // A network/unload error is expected for self-replacement. The poll
            // started above remains in charge and will report success/restart.
          });
      }

      function runBlender(action, path, body, options) {
        if (blenderBusyRef.current) return Promise.resolve();
        options = options || {};
        blenderBusyRef.current = true;
        setBlenderBusy(action);
        setNotice(null);
        var requestTimeout =
          options.timeoutMs || (action === "test" ? 30_000 : action === "launch" ? 90_000 : 300_000);
        return withClientTimeout(postJson(path, body), requestTimeout, t.actionTimeout)
          .then(function (result) {
            var text = options.successText || t.actionDone;
            if (result && result.result && result.result.message) text += " " + result.result.message;
            if (result && result.ok === false) {
              var failure = (result.error || t.blenderActionFailed) + (result.advice ? " " + result.advice : "");
              setNotice({ kind: "error", text: failure });
              pushLog("fail", (options.label || action) + " · " + failure);
            } else {
              setNotice({ kind: "success", text: text });
              pushLog("ok", (options.label || action) + " · " + text);
            }
            blenderState.refresh(true);
            status.refresh();
            return result;
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", (options.label || action) + " · " + error.message);
            blenderState.refresh(true);
            status.refresh();
          })
          .finally(function () {
            blenderBusyRef.current = false;
            setBlenderBusy(null);
          });
      }

      function detectBlender() {
        blenderState.refresh(true);
      }

      function installSelectedBlender() {
        if (!selectedBlenderId) {
          setNotice({ kind: "error", text: t.blenderNoSelection });
          return;
        }
        runBlender("install", "/blender/install", { id: selectedBlenderId }, {
          label: t.blenderInstall,
          successText: t.blenderInstallDone,
        });
      }

      function toggleBlenderMcp(enabled) {
        runBlender(enabled ? "enable" : "disable", "/blender/enable", { enabled }, {
          label: enabled ? t.blenderEnable : t.blenderDisable,
          successText: enabled ? t.blenderEnableDone : t.blenderDisableDone,
        });
      }

      function installUvAction() {
        runBlender("uv", "/blender/install-uv", undefined, {
          label: t.blenderInstallUv,
          successText: t.blenderUvInstalled,
        });
      }

      function testBlender() {
        if (blenderBusyRef.current) return;
        blenderBusyRef.current = true;
        setBlenderBusy("test");
        setNotice(null);
        postJson("/blender/test", selectedBlenderId ? { id: selectedBlenderId } : {})
          .then(function (result) {
            setBlenderTest(result.connection || null);
            if (result.connection && result.connection.ok) {
              setNotice({ kind: "success", text: t.blenderConnectionOk });
              pushLog("ok", t.blenderTest + " · " + t.blenderConnectionOk);
            } else {
              var message = (result.connection && result.connection.error) || t.blenderConnectionFail;
              setNotice({ kind: "error", text: message });
              pushLog("fail", t.blenderTest + " · " + message);
            }
            blenderState.refresh(false);
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", t.blenderTest + " · " + error.message);
          })
          .finally(function () {
            blenderBusyRef.current = false;
            setBlenderBusy(null);
          });
      }

      function launchBlenderAction() {
        if (blenderBusyRef.current) return;
        blenderBusyRef.current = true;
        setBlenderBusy("launch");
        setNotice(null);
        postJson("/blender/launch", selectedBlenderId ? { id: selectedBlenderId } : {})
          .then(function (result) {
            var launched = result.launched || {};
            if (launched.ok) {
              setBlenderTest(launched);
              setNotice({ kind: "success", text: t.blenderLaunchDone });
              pushLog("ok", t.blenderLaunch + " · " + t.blenderLaunchDone);
            } else {
              var message = launched.error || t.blenderConnectionFail;
              setNotice({ kind: "warn", text: message });
              pushLog("fail", t.blenderLaunch + " · " + message);
            }
            blenderState.refresh(false);
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", t.blenderLaunch + " · " + error.message);
          })
          .finally(function () {
            blenderBusyRef.current = false;
            setBlenderBusy(null);
          });
      }

      function runWorkspace(action, path, body, options) {
        if (workspaceBusyRef.current) return Promise.resolve();
        options = options || {};
        workspaceBusyRef.current = true;
        setWorkspaceBusy(action);
        setNotice(null);
        return postJson(path, body)
          .then(function (result) {
            setNotice({ kind: "success", text: options.successText || t.actionDone });
            pushLog("ok", (options.label || action) + " · " + (options.successText || t.actionDone));
            workspaceState.refresh();
            status.refresh();
            return result;
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", (options.label || action) + " · " + error.message);
            workspaceState.refresh();
          })
          .finally(function () {
            workspaceBusyRef.current = false;
            setWorkspaceBusy(null);
          });
      }

      function setWorkspacePath(path) {
        if (typeof path !== "string" || !path.trim()) {
          setNotice({ kind: "error", text: t.workspaceNoPath });
          return;
        }
        runWorkspace("set", "/workspace/set", { path }, {
          label: t.workspacePath,
          successText: t.workspaceUpdated,
        });
      }

      function pickWorkspace() {
        if (workspaceBusyRef.current) return;
        var service = serviceOf(ctx, "uiWorkspace");
        if (!service || typeof service.pickDirectory !== "function") {
          setNotice({ kind: "warn", text: t.workspacePickUnavailable });
          return;
        }
        workspaceBusyRef.current = true;
        setWorkspaceBusy("pick");
        setNotice(null);
        Promise.resolve(service.pickDirectory())
          .then(function (picked) {
            if (!picked) return undefined;
            return postJson("/workspace/set", { path: picked }).then(function () {
              setNotice({ kind: "success", text: t.workspaceUpdated });
              pushLog("ok", t.workspaceChoose + " · " + picked);
              workspaceState.refresh();
              status.refresh();
            });
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: error.message });
            pushLog("fail", t.workspaceChoose + " · " + error.message);
          })
          .finally(function () {
            workspaceBusyRef.current = false;
            setWorkspaceBusy(null);
          });
      }

      function openWorkspace() {
        runWorkspace("open", "/workspace/open", undefined, {
          label: t.workspaceOpen,
          successText: t.workspaceOpen,
        });
      }

      function saveWorkspaceUrl() {
        var value = workspaceUrl.trim();
        if (!value) {
          setNotice({ kind: "error", text: t.workspaceUrlPlaceholder });
          return;
        }
        runWorkspace("save", "/workspace/save", { url: value }, {
          label: t.workspaceSaveUrl,
          successText: t.workspaceSaved,
        }).then(function (result) {
          if (result) setWorkspaceUrl("");
        });
      }

      function persistStudioSettings(patch) {
        if (settingsBusy) return Promise.resolve(null);
        setSettingsBusy(true);
        setNotice(null);
        return postJson("/studio/settings", patch)
          .then(function (result) {
            if (result && result.settings) {
              if (typeof result.settings.theme === "string") setThemeSetting(result.settings.theme);
              if (typeof result.settings.preferredFormat === "string") setPreferredFormat(result.settings.preferredFormat);
            }
            setNotice({ kind: "success", text: t.settingsSaved });
            status.refresh();
            return result;
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: t.settingsSaveFailed + ": " + error.message });
            status.refresh();
            return null;
          })
          .finally(function () {
            setSettingsBusy(false);
          });
      }

      function changeTheme(value) {
        setThemeSetting(value);
        try {
          window.localStorage.setItem("dsh-3d-theme", value);
        } catch {}
        persistStudioSettings({ theme: value }).then(function (result) {
          if (!result) setNotice({ kind: "warn", text: t.settingsLocalOnly });
        });
      }

      function changeFormat(value) {
        setPreferredFormat(value);
        persistStudioSettings({ preferredFormat: value }).then(function (result) {
          if (!result) setNotice({ kind: "warn", text: t.settingsLocalOnly });
        });
      }

      function saveBlenderPath(clear) {
        var value = clear ? "" : blenderPathDraft.trim();
        if (!clear && !value) {
          setNotice({ kind: "error", text: t.blenderManualInvalid });
          return;
        }
        if (blenderBusyRef.current) return;
        blenderBusyRef.current = true;
        setBlenderBusy("path");
        setNotice(null);
        postJson("/blender/path", { path: value })
          .then(function (result) {
            if (result.settings && typeof result.settings.blenderPath === "string") {
              setBlenderPathDraft(result.settings.blenderPath);
            }
            var text = clear
              ? t.blenderManualCleared
              : t.blenderManualSaved + (result.version ? " v" + result.version.version : "");
            setNotice({ kind: "success", text: text });
            blenderState.refresh(true);
            status.refresh();
          })
          .catch(function (error) {
            setNotice({ kind: "error", text: t.blenderManualInvalid + ": " + error.message });
          })
          .finally(function () {
            blenderBusyRef.current = false;
            setBlenderBusy(null);
          });
      }

      var config = (data && data.config) || {};
      var bridge = (data && data.bridge) || {};
      var auth = (data && data.auth) || {};
      var login = (data && data.login) || null;
      var mcp = (data && data.mcp) || {};
      var mcpStatus = mcp.status || { state: "missing" };
      var mcpState = mcpStatus.state || "missing";
      var bridgeOnline = bridge.online === true;
      var pendingLogin = Boolean((login && login.state === "pending") || authUrl);
      var pendingAuthUrl = pendingLogin ? (login && login.authorizeUrl) || authUrl : null;
      var scopes = typeof auth.scope === "string" && auth.scope.trim() ? auth.scope.trim().split(/\s+/) : [];
      var toolNames = probe && probe.ok && Array.isArray(probe.toolNames) ? probe.toolNames : [];
      var updateInfo = (data && data.update) || {};
      var updateAvailable = updateInfo.available === true && Boolean(updateInfo.latest);
      var updateLatestVersion = updateInfo.latest ? updateInfo.latest.version : "";
      var updateInstallInfo = updateInfo.install || {};
      var serverUpdateInstalling = updateInstallInfo.status === "installing" && !updateInstallStale;
      var updateNeedsRestart = Boolean(
        updateInstallInfo.status === "restart-required" ||
          updateRestartNeeded ||
          (updateInstallInfo.status === "installed" &&
            updateInstallInfo.target &&
            (!data || !data.package || data.package.version !== updateInstallInfo.target)),
      );
      var updateBusy = Boolean(
        serverUpdateInstalling || updateInstalling || updateChecking || updateInfo.checking,
      );
      var blenderDetection = (blenderData && blenderData.detection) || {};
      var blenderVersions = Array.isArray(blenderDetection.versions) ? blenderDetection.versions : [];
      var selectedBlender = blenderVersions.find(function (entry) {
        return entry.id === selectedBlenderId;
      });
      var blenderSaved = (blenderData && blenderData.state) || (data && data.blender && data.blender.state) || {};
      var blenderMcp =
        (blenderData && blenderData.mcp) || (data && data.blender && data.blender.mcp) || {};
      var blenderMcpState = (blenderMcp.status && blenderMcp.status.state) || "missing";
      var blenderUvx = blenderDetection.uvx || null;
      var blenderTestData = blenderTest || (blenderData && blenderData.lastTest) || null;
      var selectedIsSaved = Boolean(
        selectedBlender && blenderSaved.executable && samePath(selectedBlender.executable, blenderSaved.executable),
      );
      var blenderAddonLabel = selectedIsSaved
        ? blenderSaved.addonEnabled
          ? t.blenderAddonEnabled
          : t.blenderAddonDisabled
        : selectedBlender && selectedBlender.addonInstalled
          ? t.blenderAddonInstalledNotEnabled
          : t.blenderNotInstalled;
      var blenderCanToggle = Boolean(selectedIsSaved && blenderSaved.installedAt);
      var workspace = workspaceData || {};
      var workspaceFiles = Array.isArray(workspace.files) ? workspace.files : [];
      var workspaceService = serviceOf(ctx, "uiWorkspace");
      var workspacePickAvailable = Boolean(workspaceService && typeof workspaceService.pickDirectory === "function");

      var actions = h(
        "div",
        { className: "tp-actions" },
        h(
          Button,
          {
            onClick: status.refresh,
            disabled: snapshot.phase === "refreshing",
            icon: h(Glyph, { name: "refresh", size: 15 }),
          },
          snapshot.phase === "refreshing" ? t.refreshing : t.refresh,
        ),
        h(
          Button,
          {
            onClick: function () {
              run("restart", "/tripo-mcp/restart", { label: t.restart, successText: t.actionDone });
            },
            disabled: Boolean(busy) || !data,
            icon: h(Glyph, { name: "plug", size: 15 }),
          },
          busy === "restart" ? t.restarting : t.restart,
        ),
        h(
          Button,
          {
            variant: auth.signedIn && !auth.expired ? "primary" : "ghost",
            onClick: startLogin,
            disabled: Boolean(busy) || pendingLogin || !data || !bridgeOnline,
            icon: h(Glyph, { name: "key", size: 15 }),
          },
          busy === "login" ? t.loggingIn : auth.signedIn ? t.reauth : t.login,
        ),
        h(
          "div",
          { className: "tp-updateAction" },
          h(
            Button,
            {
              onClick: handleUpdateClick,
              disabled: Boolean(busy) || updateBusy || updateNeedsRestart || !data,
              icon: h(Glyph, { name: "refresh", size: 15 }),
            },
            updateNeedsRestart
              ? t.updateRestartShort
              : updateInstalling || serverUpdateInstalling
                ? t.updateInstalling + "…"
                : updateChecking || updateInfo.checking
                  ? t.updateChecking
                  : updateAvailable
                    ? t.updateTo + " v" + updateLatestVersion
                    : t.updateCheck,
          ),
          updateAvailable && !updateNeedsRestart
            ? h(
                "span",
                { className: "tp-updateBadge", role: "status", "aria-live": "polite" },
                t.updateAvailable + " v" + updateLatestVersion,
              )
            : null,
        ),
      );

      var header = h(
        "header",
        { className: "tp-head" },
        h(
          "div",
          { className: "tp-headMain" },
          h(
            "div",
            { className: "tp-titleRow" },
            h("span", { className: "tp-titleIcon" }, h(Glyph, { name: "cube", size: 22 })),
            h("h1", { className: "tp-h1" }, t.title),
            h(StatusPill, { tone: health.tone, label: health.label }),
            data && data.package ? h("span", { className: "tp-version" }, "v" + data.package.version) : null,
          ),
          h("p", { className: "tp-sub" }, t.subtitle),
        ),
        actions,
      );

      var noticeBar = notice
        ? h("div", { className: "tp-notice is-" + notice.kind, role: "status", "aria-live": "polite" }, notice.text)
        : null;
      var staleBar =
        snapshot.phase === "stale" && snapshot.error
          ? h("div", { className: "tp-notice is-warn", role: "status" }, t.stale + snapshot.error)
          : null;

      if (!data) {
        return h(
          "main",
          { className: rootClass, style: rootThemeStyle, "aria-busy": snapshot.phase === "loading" ? "true" : "false" },
          h("style", null, STYLE),
          header,
          noticeBar,
          snapshot.phase === "error"
            ? h(
                "section",
                { className: "tp-errorState" },
                h("h2", { className: "tp-errorTitle" }, t.loadError),
                h("p", { className: "tp-errorText" }, snapshot.error),
                h("p", { className: "tp-hint" }, t.loadErrorHint),
                h(
                  Button,
                  { variant: "primary", onClick: status.refresh, icon: h(Glyph, { name: "refresh", size: 15 }) },
                  t.retry,
                ),
              )
            : h(
                "div",
                { className: "tp-loading" },
                h("span", { className: "tp-spinner", "aria-hidden": "true" }),
                t.loading,
              ),
        );
      }

      var banner = null;
      if (pendingLogin) {
        banner = h(
          Banner,
          {
            tone: "pending",
            icon: "key",
            title: t.waitingTitle,
            text: popupBlocked ? t.popupBlocked : t.authPendingHint,
          },
          pendingAuthUrl
            ? h(
                "a",
                {
                  className: "tp-btn tp-btn-primary",
                  href: pendingAuthUrl,
                  target: "_blank",
                  rel: "noreferrer",
                },
                h("span", { className: "tp-btnIcon" }, h(Glyph, { name: "link", size: 14 })),
                h("span", null, t.openAuth),
              )
            : null,
          h(
            Button,
            {
              onClick: cancelLogin,
              disabled: Boolean(busy),
            },
            t.cancelLogin,
          ),
        );
      } else if (!bridgeOnline) {
        banner = h(
          Banner,
          { tone: "offline", icon: "alert", title: t.offlineTitle, text: bridge.error || data.error || t.offlineBody },
          h(
            Button,
            {
              variant: "primary",
              onClick: function () {
                run("restart", "/tripo-mcp/restart", { label: t.restart, successText: t.actionDone });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "plug", size: 14 }),
            },
            t.restart,
          ),
        );
      } else if (login && login.state === "error") {
        banner = h(
          Banner,
          {
            tone: "error",
            icon: "key",
            title: t.loginErrorTitle,
            text: login.error || t.loginErrorHint,
          },
          h(
            Button,
            {
              variant: "primary",
              onClick: startLogin,
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "key", size: 14 }),
            },
            t.reauth,
          ),
        );
      } else if (!auth.signedIn || auth.expired) {
        banner = h(
          Banner,
          {
            tone: "auth",
            icon: "key",
            title: auth.expired ? t.authExpiredTitle : t.authTitleBanner,
            text: auth.expired ? t.tokenExpiredHint : t.authBody,
          },
          h(
            Button,
            {
              variant: "primary",
              onClick: startLogin,
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "key", size: 14 }),
            },
            auth.expired ? t.reauth : t.login,
          ),
          auth.expired
            ? h(
                Button,
                {
                  onClick: function () {
                    run("refresh", "/tripo-mcp/refresh", {
                      label: t.actionRefreshToken,
                      successText: t.actionDone,
                    });
                  },
                  disabled: Boolean(busy),
                  icon: h(Glyph, { name: "refresh", size: 14 }),
                },
                t.actionRefreshToken,
              )
            : null,
        );
      } else if (mcpState === "failed" || mcpState === "waiting-credentials") {
        banner = h(
          Banner,
          { tone: "error", icon: "alert", title: t.errorTitle, text: mcpStatus.lastError || health.hint },
          h(
            Button,
            {
              variant: "primary",
              onClick: function () {
                run("restart", "/tripo-mcp/restart", { label: t.restart, successText: t.actionDone });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "refresh", size: 14 }),
            },
            t.restart,
          ),
          h(
            Button,
            { onClick: startLogin, disabled: Boolean(busy), icon: h(Glyph, { name: "key", size: 14 }) },
            t.reauth,
          ),
        );
      } else if (mcpState === "missing" || mcpState === "closed" || mcpState === "disabled") {
        var mcpFallbackHint =
          mcpState === "missing" ? t.mcpMissingHint : mcpState === "closed" ? t.mcpClosedHint : t.mcpDisabledHint;
        banner = h(
          Banner,
          {
            tone: mcpState === "disabled" ? "pending" : "error",
            icon: "plug",
            title: mcpLabel(t, mcpState),
            text: mcpFallbackHint,
          },
          h(
            Button,
            {
              variant: "primary",
              onClick: function () {
                run("restart", "/tripo-mcp/restart", { label: t.restart, successText: t.actionDone });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "refresh", size: 14 }),
            },
            t.restart,
          ),
        );
      } else if (mcpState === "connected") {
        banner = h(
          Banner,
          { tone: "ready", icon: "check", title: t.readyTitle, text: t.readyBody },
          h(
            Button,
            {
              onClick: function () {
                run("probe", "/tripo-mcp/probe", { label: t.actionProbe });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "tools", size: 14 }),
            },
            busy === "probe" ? t.probing : t.actionProbe,
          ),
        );
      } else {
        banner = h(Banner, {
          tone: "connecting",
          icon: "plug",
          title: t.connectingTitle,
          text: t.connectingBody,
        });
      }

      var metrics = h(
        "div",
        { className: "tp-metrics" },
        h(
          "div",
          { className: "tp-metric" },
          h("div", { className: "tp-metricLabel" }, t.metricMcp),
          h(
            "div",
            { className: "tp-metricValue" },
            h(StateChip, {
              tone: bridgeOnline ? mcpTone(mcpState) : "idle",
              label: bridgeOnline ? mcpLabel(t, mcpState) : t.unknown,
            }),
          ),
          h(
            "div",
            { className: "tp-metricHint" },
            !bridgeOnline
              ? t.notAvailable
              : typeof mcpStatus.toolCount === "number"
                ? toolsText(mcpStatus.toolCount, lang)
                : mcp.registered === false
                  ? t.notConnected
                  : t.notAvailable,
          ),
        ),
        h(
          "div",
          { className: "tp-metric" },
          h("div", { className: "tp-metricLabel" }, t.metricAccount),
          h(
            "div",
            { className: "tp-metricValue" },
            h(StateChip, { tone: accountTone(auth, bridgeOnline), label: accountLabel(t, auth, bridgeOnline) }),
          ),
          h(
            "div",
            { className: "tp-metricHint" },
            bridgeOnline && auth.signedIn ? formatExpiry(auth.expiresAt, t) : t.notAvailable,
          ),
        ),
        h(
          "div",
          { className: "tp-metric" },
          h("div", { className: "tp-metricLabel" }, t.metricBridge),
          h(
            "div",
            { className: "tp-metricValue" },
            h(StateChip, { tone: bridgeOnline ? "ready" : "error", label: bridgeOnline ? t.online : t.offline }),
          ),
          h("div", { className: "tp-metricHint" }, bridgeOnline ? "127.0.0.1:" + bridge.port : bridge.error || t.offline),
        ),
      );

      var connectionCard = h(
        Card,
        { title: t.connectionTitle, aside: bridgeOnline ? mcpLabel(t, mcpState) : t.unknown },
        h(
          "dl",
          { className: "tp-kvList" },
          h(KV, { k: t.server, v: mcp.name || config.serverName }),
          h(KV, { k: t.endpoint, v: mcp.url }),
          h(KV, { k: t.transport, v: "Streamable HTTP", mono: true }),
          h(KV, {
            k: t.stateLabel,
            v: h(StateChip, {
              tone: bridgeOnline ? mcpTone(mcpState) : "idle",
              label: bridgeOnline ? mcpLabel(t, mcpState) : t.unknown,
            }),
          }),
          bridgeOnline && typeof mcpStatus.toolCount === "number"
            ? h(KV, { k: t.toolCount, v: String(mcpStatus.toolCount) })
            : null,
          h(KV, { k: t.configured, v: mcp.configured ? t.yes : t.no }),
          h(KV, { k: t.registered, v: mcp.registered ? t.yes : t.no }),
          mcpStatus.lastError
            ? h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, mcpStatus.lastError) })
            : null,
          mcp.error ? h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, mcp.error) }) : null,
        ),
        h(
          "div",
          { className: "tp-btnRow" },
          h(
            Button,
            {
              onClick: function () {
                run("restart", "/tripo-mcp/restart", { label: t.restart, successText: t.actionDone });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "refresh", size: 14 }),
            },
            busy === "restart" ? t.restarting : t.restart,
          ),
        ),
      );

      var accountCard = h(
        Card,
        { title: t.accountTitle, aside: accountLabel(t, auth, bridgeOnline) },
        h(
          "dl",
          { className: "tp-kvList" },
          h(KV, {
            k: t.signedInLabel,
            v: h(StateChip, {
              tone: accountTone(auth, bridgeOnline),
              label: accountLabel(t, auth, bridgeOnline),
            }),
          }),
          h(KV, { k: t.expiresAt, v: bridgeOnline ? formatTime(auth.expiresAt, lang) : t.notAvailable }),
          h(KV, {
            k: t.expiresIn,
            v: bridgeOnline && auth.signedIn ? formatExpiry(auth.expiresAt, t, false) : t.notAvailable,
          }),
          h(KV, {
            k: t.refreshToken,
            v: bridgeOnline ? (auth.hasRefreshToken ? t.yes : t.no) : t.notAvailable,
          }),
          h(KV, {
            k: t.scope,
            v: bridgeOnline && scopes.length ? itemsText(scopes.length, lang) : t.notAvailable,
          }),
          h(KV, { k: t.tokenDir, v: auth.tokenDir || config.tokenDir }),
          auth.refreshError
            ? h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, auth.refreshError) })
            : null,
        ),
        scopes.length && bridgeOnline
          ? h(
              "div",
              { className: "tp-chips" },
              scopes.map(function (scope) {
                return h("span", { className: "tp-chip", key: scope }, scope);
              }),
            )
          : null,
        h(
          "div",
          { className: "tp-btnRow" },
          h(
            Button,
            {
              onClick: function () {
                run("refresh", "/tripo-mcp/refresh", {
                  label: t.actionRefreshToken,
                  successText: t.actionDone,
                });
              },
              disabled: Boolean(busy) || !auth.signedIn || !bridgeOnline,
              icon: h(Glyph, { name: "refresh", size: 14 }),
            },
            t.actionRefreshToken,
          ),
          h(
            Button,
            {
              variant: confirmLogout ? "danger" : "ghost",
              onClick: requestLogout,
              disabled: Boolean(busy) || !auth.signedIn || !bridgeOnline,
              icon: h(Glyph, { name: "trash", size: 14 }),
            },
            confirmLogout ? t.confirmLogout : t.actionLogout,
          ),
        ),
        h("p", { className: "tp-hint" }, bridgeOnline ? t.authExplain : t.authOffline),
      );

      var bridgeCard = h(
        Card,
        { title: t.bridgeTitle, aside: bridgeOnline ? t.online : t.offline },
        h(
          "dl",
          { className: "tp-kvList" },
          h(KV, { k: t.onlineLabel, v: h(StateChip, { tone: bridgeOnline ? "ready" : "error", label: bridgeOnline ? t.online : t.offline }) }),
          h(KV, { k: t.pid, v: bridge.pid ? String(bridge.pid) : t.notAvailable }),
          h(KV, { k: t.startedAt, v: formatTime(bridge.startedAt, lang) }),
          h(KV, { k: t.port, v: String(bridge.port || config.port) }),
          h(KV, { k: t.upstream, v: bridge.upstream || config.upstream }),
          h(KV, { k: t.proxy, v: bridgeOnline ? bridge.proxy || t.direct : t.notAvailable }),
          h(KV, { k: t.proxySource, v: bridgeOnline ? sourceLabel(t, bridge.proxySource) : t.notAvailable }),
          h(KV, { k: t.loginPort, v: String(bridge.loginPort || config.loginPort) }),
          h(KV, { k: t.tokenDir, v: bridge.tokenDir || config.tokenDir }),
          bridge.error ? h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, bridge.error) }) : null,
        ),
      );

      var authCard = h(
        Card,
        { title: t.authTitle, aside: bridgeOnline && login ? loginLabel(t, login.state) : t.unknown },
        h(
          "dl",
          { className: "tp-kvList" },
          h(KV, {
            k: t.loginState,
            v: h(StateChip, {
              tone: bridgeOnline ? loginTone(login && login.state) : "idle",
              label: bridgeOnline ? loginLabel(t, login && login.state) : t.unknown,
            }),
          }),
          h(KV, { k: t.redirect, v: (login && login.redirectUri) || bridge.redirectUri || "—" }),
          h(KV, { k: t.startedAt, v: formatTime(login && login.startedAt, lang) }),
          h(KV, { k: t.finishedAt, v: formatTime(login && login.finishedAt, lang) }),
          login && login.error
            ? h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, login.error) })
            : null,
        ),
        pendingAuthUrl
          ? h(
              "div",
              { className: "tp-btnRow" },
              h(
                "a",
                {
                  className: "tp-btn tp-btn-primary",
                  href: pendingAuthUrl,
                  target: "_blank",
                  rel: "noreferrer",
                },
                h("span", { className: "tp-btnIcon" }, h(Glyph, { name: "link", size: 14 })),
                h("span", null, t.openAuth),
              ),
              h(
                Button,
                {
                  onClick: cancelLogin,
                  disabled: Boolean(busy),
                },
                t.cancelLogin,
              ),
            )
          : h(
              "div",
              { className: "tp-btnRow" },
              h(
                Button,
                {
                  variant: "primary",
                  onClick: startLogin,
                  disabled: Boolean(busy) || !bridgeOnline,
                  icon: h(Glyph, { name: "key", size: 14 }),
                },
                busy === "login" ? t.loggingIn : auth.signedIn ? t.reauth : t.login,
              ),
            ),
        h("p", { className: "tp-hint" }, bridgeOnline ? t.authExplain : t.authOffline),
      );

      var proxyCard = h(
        Card,
        { title: t.proxyTitle, aside: bridgeOnline ? sourceLabel(t, bridge.proxySource) : t.unknown, wide: true },
        h(
          "dl",
          { className: "tp-kvList" },
          h(KV, { k: t.effectiveProxy, v: bridgeOnline ? bridge.proxy || t.direct : t.notAvailable }),
          h(KV, { k: t.proxySource, v: bridgeOnline ? sourceLabel(t, bridge.proxySource) : t.notAvailable }),
        ),
        h(
          "div",
          { className: "tp-field" },
          h("input", {
            className: "tp-input",
            type: "text",
            value: proxyDraft,
            placeholder: t.proxyPlaceholder,
            spellCheck: false,
            autoComplete: "off",
            "aria-label": t.proxyTitle,
            onChange: function (event) {
              proxyTouched.current = true;
              setProxyDraft(event.target.value);
            },
            onKeyDown: function (event) {
              if (event.key === "Enter" && bridgeOnline && !busy) saveProxy();
            },
          }),
          h(
            Button,
            {
              variant: "primary",
              onClick: saveProxy,
              disabled: Boolean(busy) || !bridgeOnline,
              icon: h(Glyph, { name: "globe", size: 14 }),
            },
            busy === "settings" ? t.saving : t.actionSave,
          ),
        ),
        h("p", { className: "tp-hint" }, bridgeOnline ? t.proxyHint : t.proxyDisabled),
      );

      var settingsCard = h(
        Card,
        { title: t.settingsTitle, aside: themeSummary, wide: true },
        h(
          "div",
          { className: "tp-settingsGrid" },
          h(
            "div",
            { className: "tp-settingsBlock" },
            h("div", { className: "tp-fieldLabel" }, t.settingsTheme),
            h(
              "div",
              { className: "tp-themeChoices" },
              ["pink", "white", "black", "system"].map(function (value) {
                return h(
                  "button",
                  {
                    key: value,
                    type: "button",
                    className: "tp-themeChoice" + (themeSetting === value ? " is-active" : ""),
                    "aria-pressed": themeSetting === value,
                    disabled: settingsBusy,
                    onClick: function () {
                      changeTheme(value);
                    },
                  },
                  h("span", { className: "tp-themeSwatch is-" + value, "aria-hidden": "true" }),
                  h("span", null, themeLabel(t, value)),
                );
              }),
            ),
          ),
          h(
            "div",
            { className: "tp-settingsBlock" },
            h(
              "label",
              { className: "tp-fieldLabel" },
              h("span", null, t.settingsFormat),
              h(
                "select",
                {
                  className: "tp-select",
                  value: preferredFormat,
                  disabled: settingsBusy,
                  onChange: function (event) {
                    changeFormat(event.target.value);
                  },
                },
                ["glb", "fbx", "obj", "stl", "usdz", "3mf"].map(function (value) {
                  return h("option", { key: value, value: value }, value.toUpperCase());
                }),
              ),
            ),
            h("p", { className: "tp-hint" }, t.settingsFormatHint),
          ),
        ),
      );

      var manualBlenderPath = (data && data.settings && data.settings.blenderPath) || "";
      var manualBlender = h(
        "div",
        { className: "tp-manualBlender" },
        h("label", { className: "tp-fieldLabel" }, t.blenderManual),
        h(
          "div",
          { className: "tp-pathRow" },
          h("input", {
            className: "tp-input",
            value: blenderPathDraft,
            placeholder: t.blenderManualPlaceholder,
            spellCheck: false,
            autoComplete: "off",
            disabled: Boolean(blenderBusy),
            onChange: function (event) {
              setBlenderPathDraft(event.target.value);
            },
            onKeyDown: function (event) {
              if (event.key === "Enter" && !blenderBusy) saveBlenderPath(false);
            },
          }),
          h(
            Button,
            {
              onClick: function () {
                saveBlenderPath(false);
              },
              disabled: Boolean(blenderBusy) || !blenderPathDraft.trim(),
              icon: h(Glyph, { name: "check", size: 14 }),
            },
            blenderBusy === "path" ? t.blenderManualSaving : t.blenderManualSave,
          ),
          manualBlenderPath
            ? h(
                Button,
                {
                  onClick: function () {
                    saveBlenderPath(true);
                  },
                  disabled: Boolean(blenderBusy),
                },
                t.blenderManualClear,
              )
            : null,
        ),
        h("p", { className: "tp-hint" }, t.blenderManualHint),
      );

      var blenderCard = h(
        Card,
        {
          title: t.blenderTitle,
          aside: blenderVersions.length ? (selectedBlender ? selectedBlender.version : blenderSaved.version || "") : t.blenderNoBlender,
          wide: true,
        },
        blenderSnapshot.phase === "loading" && !blenderData
          ? h("p", { className: "tp-hint" }, t.blenderDetecting)
          : h(
              "div",
              null,
              blenderSnapshot.error ? h("p", { className: "tp-errorText" }, blenderSnapshot.error) : null,
              blenderVersions.length === 0
                ? h(
                    "div",
                    { className: "tp-empty" },
                    h("p", { className: "tp-hint", style: { marginTop: 0 } }, t.blenderNoBlender + " " + t.blenderNoBlenderHint),
                    h(
                      "div",
                      { className: "tp-btnRow" },
                      h(
                        Button,
                        {
                          onClick: detectBlender,
                          disabled: Boolean(blenderBusy),
                          icon: h(Glyph, { name: "refresh", size: 14 }),
                        },
                        blenderBusy === "detect" ? t.blenderDetecting : t.blenderDetect,
                      ),
                      h(
                        "a",
                        {
                          className: "tp-btn",
                          href: "https://www.blender.org/download/",
                          target: "_blank",
                          rel: "noreferrer",
                        },
                        h("span", { className: "tp-btnIcon" }, h(Glyph, { name: "link", size: 14 })),
                        h("span", null, t.blenderDownload),
                      ),
                    ),
                  )
                : h(
                    "div",
                    null,
                    h(
                      "div",
                      { className: "tp-blenderHead" },
                      h(
                        "label",
                        { className: "tp-fieldLabel" },
                        h("span", null, t.blenderSelect),
                        h(
                          "select",
                          {
                            className: "tp-select",
                            value: selectedBlenderId,
                            disabled: Boolean(blenderBusy),
                            onChange: function (event) {
                              setSelectedBlenderId(event.target.value);
                            },
                          },
                          blenderVersions.map(function (entry) {
                            return h(
                              "option",
                              { key: entry.id, value: entry.id },
                              entry.version +
                                " · " +
                                entry.executable +
                                (entry.source === "manual" ? " · " + t.blenderManualSource : ""),
                            );
                          }),
                        ),
                      ),
                      h(
                        "div",
                        { className: "tp-btnRow" },
                        h(
                          Button,
                          {
                            onClick: detectBlender,
                            disabled: Boolean(blenderBusy),
                            icon: h(Glyph, { name: "refresh", size: 14 }),
                          },
                          blenderBusy === "detect" ? t.blenderDetecting : t.blenderDetect,
                        ),
                      ),
                    ),
                    h(
                      "dl",
                      { className: "tp-kvList" },
                      selectedBlender ? h(KV, { k: t.blenderVersionLabel, v: selectedBlender.version }) : null,
                      selectedBlender ? h(KV, { k: t.blenderPathLabel, v: selectedBlender.executable }) : null,
                      h(KV, { k: t.blenderUvxLabel, v: blenderUvx ? blenderUvx.path : t.notAvailable }),
                      h(KV, { k: t.blenderPort, v: String((blenderData && blenderData.port) || 9876) }),
                      h(KV, {
                        k: t.blenderAddonState,
                        v: blenderAddonLabel,
                      }),
                      h(KV, {
                        k: t.blenderMcpState,
                        v: blenderMcp.registered
                          ? t.blenderMcpRegistered +
                            (blenderMcp.status &&
                            blenderMcp.status.state === "connected" &&
                            Number.isFinite(blenderMcp.status.toolCount)
                              ? " · " + toolsText(blenderMcp.status.toolCount, lang)
                              : "")
                          : t.blenderMcpMissing,
                      }),
                      h(KV, {
                        k: t.blenderRunningState,
                        v: blenderDetection.running ? t.blenderRunning : t.blenderNotRunning,
                      }),
                      h(KV, {
                        k: t.blenderTestResult,
                        v: blenderTestData
                          ? blenderTestData.ok
                            ? t.blenderConnectionOk
                            : blenderTestData.error || t.blenderConnectionFail
                          : t.blenderNotTested,
                      }),
                    ),
                    blenderMcp.error ? h("p", { className: "tp-errorText" }, blenderMcp.error) : null,
                    blenderTestData && !blenderTestData.ok && blenderTestData.error
                      ? h("p", { className: "tp-errorText" }, blenderTestData.error)
                      : null,
                    selectedIsSaved && blenderSaved.message
                      ? h("p", { className: "tp-hint" }, blenderSaved.message)
                      : !selectedIsSaved && selectedBlender
                        ? h("p", { className: "tp-hint" }, t.blenderInstallForSelected)
                        : null,
                    h(
                      "div",
                      { className: "tp-btnRow" },
                      h(
                        Button,
                        {
                          variant: "primary",
                          onClick: installSelectedBlender,
                          disabled: Boolean(blenderBusy) || !selectedBlenderId || !blenderUvx,
                          icon: h(Glyph, { name: "tools", size: 14 }),
                        },
                        blenderBusy === "install" ? t.blenderInstalling : t.blenderInstall,
                      ),
                      h(
                        Button,
                        {
                          onClick: testBlender,
                          disabled: Boolean(blenderBusy),
                          icon: h(Glyph, { name: "plug", size: 14 }),
                        },
                        blenderBusy === "test" ? t.blenderTesting : t.blenderTest,
                      ),
                      h(
                        Button,
                        {
                          onClick: launchBlenderAction,
                          disabled: Boolean(blenderBusy),
                          icon: h(Glyph, { name: "link", size: 14 }),
                        },
                        blenderBusy === "launch" ? t.blenderLaunching : t.blenderLaunch,
                      ),
                      blenderCanToggle
                        ? h(
                            Button,
                            {
                              onClick: function () {
                                toggleBlenderMcp(!blenderSaved.enabled);
                              },
                              disabled: Boolean(blenderBusy),
                              icon: h(Glyph, { name: "key", size: 14 }),
                            },
                            blenderSaved.enabled ? t.blenderDisable : t.blenderEnable,
                          )
                        : null,
                    ),
                    !blenderUvx
                      ? h(
                          "div",
                          { className: "tp-btnRow" },
                          h(
                            Button,
                            {
                              onClick: installUvAction,
                              disabled: Boolean(blenderBusy),
                            },
                            blenderBusy === "uv" ? t.blenderInstallingUv : t.blenderInstallUv,
                          ),
                        )
                      : null,
                    !blenderUvx ? h("p", { className: "tp-hint" }, t.blenderUvxMissing) : null,
                    h("p", { className: "tp-hint" }, blenderSaved.needsRestart ? t.blenderRestartHint : t.blenderStartHint),
                    h("p", { className: "tp-hint" }, t.blenderToolsHint),
                  ),
              manualBlender,
            ),
      );

      var workspaceCard = h(
        Card,
        {
          title: t.workspaceTitle,
          aside: workspace.path
            ? filesText(Number.isFinite(workspace.count) ? workspace.count : 0, lang)
            : t.workspaceNoPath,
          wide: true,
        },
        workspaceSnapshot.phase === "loading" && !workspaceData
          ? h("p", { className: "tp-hint" }, t.workspaceLoading)
          : h(
              "div",
              null,
              h("p", { className: "tp-hint", style: { marginTop: 0 } }, t.workspaceSubtitle),
              workspaceSnapshot.error ? h("p", { className: "tp-errorText" }, workspaceSnapshot.error) : null,
              h(
                "dl",
                { className: "tp-kvList" },
                h(KV, { k: t.workspacePath, v: workspace.path || t.workspaceNoPath }),
                h(KV, { k: t.workspaceCount, v: filesText(Number.isFinite(workspace.count) ? workspace.count : 0, lang) }),
                h(KV, { k: t.workspaceTotal, v: formatBytes(Number.isFinite(workspace.totalBytes) ? workspace.totalBytes : 0) }),
              ),
              h(
                "div",
                { className: "tp-field" },
                h("input", {
                  className: "tp-input",
                  type: "text",
                  value: workspaceDraft,
                  placeholder: t.workspaceInputPlaceholder,
                  spellCheck: false,
                  autoComplete: "off",
                  "aria-label": t.workspacePath,
                  onChange: function (event) {
                    setWorkspaceDraft(event.target.value);
                  },
                  onKeyDown: function (event) {
                    if (event.key === "Enter" && !workspaceBusy) setWorkspacePath(workspaceDraft);
                  },
                }),
                h(
                  Button,
                  {
                    onClick: function () {
                      setWorkspacePath(workspaceDraft);
                    },
                    disabled: Boolean(workspaceBusy),
                  },
                  t.workspaceUse,
                ),
                workspacePickAvailable
                  ? h(
                      Button,
                      {
                        onClick: pickWorkspace,
                        disabled: Boolean(workspaceBusy),
                        icon: h(Glyph, { name: "globe", size: 14 }),
                      },
                      workspaceBusy === "pick" ? t.workspaceChoosing : t.workspaceChoose,
                    )
                  : null,
                h(
                  Button,
                  {
                    onClick: openWorkspace,
                    disabled: Boolean(workspaceBusy),
                    icon: h(Glyph, { name: "link", size: 14 }),
                  },
                  t.workspaceOpen,
                ),
                h(
                  Button,
                  {
                    onClick: workspaceState.refresh,
                    disabled: Boolean(workspaceBusy),
                    icon: h(Glyph, { name: "refresh", size: 14 }),
                  },
                  t.workspaceRefresh,
                ),
              ),
              h("p", { className: "tp-hint" }, t.workspacePathHint),
              h(
                "div",
                { className: "tp-field" },
                h("input", {
                  className: "tp-input",
                  type: "text",
                  value: workspaceUrl,
                  placeholder: t.workspaceUrlPlaceholder,
                  spellCheck: false,
                  autoComplete: "off",
                  "aria-label": t.workspaceSaveUrl,
                  onChange: function (event) {
                    setWorkspaceUrl(event.target.value);
                  },
                  onKeyDown: function (event) {
                    if (event.key === "Enter" && !workspaceBusy) saveWorkspaceUrl();
                  },
                }),
                h(
                  Button,
                  {
                    variant: "primary",
                    onClick: saveWorkspaceUrl,
                    disabled: Boolean(workspaceBusy) || !workspaceUrl.trim(),
                    icon: h(Glyph, { name: "check", size: 14 }),
                  },
                  workspaceBusy === "save" ? t.workspaceSaving : t.workspaceSaveUrl,
                ),
              ),
              h(
                "div",
                { className: "tp-workspaceFiles" },
                workspaceFiles.length
                  ? workspaceFiles.map(function (file) {
                      return h(
                        "div",
                        { className: "tp-workspaceFile", key: file.path },
                        h("span", { className: "tp-workspaceFileName", title: file.path }, file.relativePath),
                        h("span", { className: "tp-badge" }, fileKindLabel(t, file.kind)),
                        h(
                          "span",
                          { className: "tp-workspaceMeta" },
                          formatBytes(file.size) + " · " + formatTime(file.modifiedAt, lang),
                        ),
                      );
                    })
                  : h("p", { className: "tp-hint" }, t.workspaceEmpty),
              ),
              workspace.truncated ? h("p", { className: "tp-hint" }, t.workspaceTruncated) : null,
            ),
      );

      var probeBody;
      if (!probe) {
        probeBody = h(
          "div",
          { className: "tp-empty" },
          h("p", { className: "tp-hint", style: { marginTop: 0 } }, t.probeHint),
          h(
            Button,
            {
              onClick: function () {
                run("probe", "/tripo-mcp/probe", { label: t.actionProbe });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "tools", size: 14 }),
            },
            busy === "probe" ? t.probing : t.actionProbe,
          ),
        );
      } else if (probe.ok) {
        probeBody = h(
          "div",
          null,
          h(
            "div",
            { className: "tp-probeHead" },
            h(Badge, { tone: "ready" }, t.probeSuccess),
            h("span", { className: "tp-muted" }, t.probeDuration + " " + formatDuration(probe.durationMs)),
            probe.truncated ? h(Badge, null, t.probeTruncated) : null,
          ),
          h(
            "dl",
            { className: "tp-kvList" },
            probe.serverInfo
              ? h(KV, {
                  k: t.probeServer,
                  v: (probe.serverInfo.name || "—") + (probe.serverInfo.version ? " " + probe.serverInfo.version : ""),
                })
              : null,
            h(KV, { k: t.probeTools, v: String(toolNames.length) }),
            h(KV, { k: t.probeCleanup, v: probe.closeConfirmed ? t.yes : t.no }),
            probe.cleanupError ? h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, probe.cleanupError) }) : null,
          ),
          h(
            "div",
            { className: "tp-toolChips" },
            toolNames.length
              ? toolNames.map(function (name, index) {
                  return h("span", { className: "tp-toolChip", key: name + "-" + index }, name);
                })
              : h("span", { className: "tp-muted" }, t.probeNoTools),
          ),
        );
      } else {
        probeBody = h(
          "div",
          null,
          h(
            "div",
            { className: "tp-probeHead" },
            h(Badge, { tone: "error" }, t.probeFailure),
            h("span", { className: "tp-muted" }, t.probeDuration + " " + formatDuration(probe.durationMs)),
          ),
          h(
            "dl",
            { className: "tp-kvList" },
            h(KV, { k: t.probeStage, v: probe.stage || t.notAvailable }),
            h(KV, { k: t.errorLabel, v: h("span", { className: "tp-errorText" }, probe.message || t.notAvailable) }),
          ),
        );
      }

      var probeCard = h(
        Card,
        {
          title: t.probeTitle,
          aside: probe
            ? (probe.ok ? t.probeSuccess : t.probeFailure) + (probeAt ? " · " + formatClock(probeAt) : "")
            : t.notAvailable,
          wide: true,
        },
        probeBody,
        h(
          "div",
          { className: "tp-btnRow" },
          h(
            Button,
            {
              onClick: function () {
                run("probe", "/tripo-mcp/probe", { label: t.actionProbe });
              },
              disabled: Boolean(busy),
              icon: h(Glyph, { name: "tools", size: 14 }),
            },
            busy === "probe" ? t.probing : t.actionProbe,
          ),
        ),
      );

      var logCard = h(
        Card,
        { title: t.logTitle, aside: log.length ? String(log.length) : null, wide: true },
        log.length
          ? h(
              "div",
              { className: "tp-logList" },
              log.map(function (entry) {
                return h(
                  "div",
                  { className: "tp-logRow", key: entry.id },
                  h("span", { className: "tp-logTime" }, formatClock(entry.at)),
                  h("span", { className: "tp-logDot" + (entry.kind === "fail" ? " is-fail" : "") }),
                  h("span", { className: "tp-logText" }, entry.text),
                );
              }),
            )
          : h("p", { className: "tp-hint", style: { marginTop: 0 } }, t.logEmpty),
        log.length
          ? h(
              "div",
              { className: "tp-btnRow" },
              h(
                Button,
                {
                  onClick: function () {
                    setLog([]);
                  },
                },
                t.logClear,
              ),
            )
          : null,
      );

      return h(
        "main",
        { className: rootClass, style: rootThemeStyle },
        h("style", null, STYLE),
        header,
        noticeBar,
        staleBar,
        banner,
        metrics,
        h(
          "div",
          { className: "tp-grid" },
          connectionCard,
          accountCard,
          bridgeCard,
          authCard,
          proxyCard,
          settingsCard,
          blenderCard,
          workspaceCard,
          probeCard,
          logCard,
        ),
        h(
          "footer",
          { className: "tp-foot" },
          h("span", null, t.footer),
          h(
            "span",
            null,
            t.version +
              " " +
              ((data.package && data.package.version) || t.notAvailable) +
              " · " +
              (data.service || t.notAvailable),
          ),
        ),
        updateConfirm
          ? h(
              "div",
              {
                className: "tp-modalOverlay",
                onClick: function () {
                  setUpdateConfirm(false);
                },
              },
              h(
                "section",
                {
                  className: "tp-modal",
                  role: "dialog",
                  "aria-modal": "true",
                  "aria-labelledby": "tp-update-title",
                  "aria-describedby": "tp-update-desc",
                  onClick: function (event) {
                    event.stopPropagation();
                  },
                },
                h("h2", { className: "tp-modalTitle", id: "tp-update-title" }, t.updateConfirmTitle + " v" + updateTarget),
                h(
                  "p",
                  { className: "tp-modalMeta" },
                  t.updateCurrent +
                    " v" +
                    ((data.package && data.package.version) || "") +
                    " → " +
                    t.updateLatest +
                    " v" +
                    updateTarget,
                ),
                h("p", { className: "tp-modalText", id: "tp-update-desc" }, t.updateConfirmBody + updateTarget + t.updateConfirmTail),
                updateInfo.latest && updateInfo.latest.htmlUrl
                  ? h(
                      "a",
                      {
                        className: "tp-modalLink",
                        href: updateInfo.latest.htmlUrl,
                        target: "_blank",
                        rel: "noopener noreferrer",
                      },
                      t.updateRelease,
                    )
                  : null,
                h(
                  "div",
                  { className: "tp-modalActions" },
                  h(
                    Button,
                    {
                      onClick: function () {
                        setUpdateConfirm(false);
                      },
                    },
                    t.updateCancel,
                  ),
                  h(
                    Button,
                    {
                      variant: "primary",
                      autoFocus: true,
                      onClick: confirmUpdate,
                      icon: h(Glyph, { name: "refresh", size: 14 }),
                    },
                    t.updateConfirm,
                  ),
                ),
              ),
            )
          : null,
      );
    }

    /* ── styles ─────────────────────────────────────────────────────────── */

    var STYLE = [
      ".tp-root{height:100%;overflow:auto;box-sizing:border-box;padding:22px 30px 64px;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base)}",
      ".tp-head{display:flex;gap:18px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin-bottom:16px}",
      ".tp-headMain{min-width:280px;flex:1}",
      ".tp-titleRow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
      ".tp-titleIcon{width:38px;height:38px;flex:none;border-radius:11px;display:grid;place-items:center;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-brand-primary)}",
      ".tp-h1{font-size:20px;line-height:1.2;font-weight:600;margin:0;letter-spacing:-.01em}",
      ".tp-version{font-size:11px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:1px 7px;font-variant-numeric:tabular-nums}",
      ".tp-sub{margin:7px 0 0;font-size:12px;color:var(--dsw-alias-label-secondary)}",
      ".tp-actions{display:flex;gap:8px;flex-wrap:wrap}",
      ".tp-updateAction{display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
      ".tp-updateBadge{display:inline-flex;align-items:center;border:1px solid var(--dsw-alias-brand-primary);border-radius:999px;padding:1px 7px;font-size:10.5px;color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1);white-space:nowrap;font-variant-numeric:tabular-nums}",
      ".tp-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.4;padding:5px 11px;border-radius:8px;cursor:pointer;text-decoration:none;white-space:nowrap}",
      ".tp-btn:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}",
      ".tp-btn:disabled{opacity:.55;cursor:not-allowed}",
      ".tp-btn-primary{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary));border-color:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary));color:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-base))}",
      ".tp-btn-primary:hover{background:var(--dsw-alias-button-primary-hover,var(--dsw-alias-brand-primary));border-color:var(--dsw-alias-button-primary-hover,var(--dsw-alias-brand-primary));filter:none}",
      ".tp-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}",
      ".tp-btnIcon{display:inline-flex;flex:none}",
      ".tp-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:2px 9px;font-size:11px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);white-space:nowrap}",
      ".tp-dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}",
      ".tp-pill.is-ready .tp-dot{background:var(--dsw-alias-state-success-primary)}",
      ".tp-pill.is-auth .tp-dot,.tp-pill.is-pending .tp-dot{background:var(--dsw-alias-state-warn-primary)}",
      ".tp-pill.is-error .tp-dot,.tp-pill.is-offline .tp-dot{background:var(--dsw-alias-state-error-primary)}",
      ".tp-pill.is-connecting .tp-dot{background:var(--dsw-alias-brand-primary)}",
      ".tp-notice{border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-brand-primary);border-radius:8px;padding:8px 11px;margin-bottom:12px;font-size:12px;background:var(--dsw-alias-bg-layer-1);overflow-wrap:anywhere}",
      ".tp-notice.is-success{border-left-color:var(--dsw-alias-state-success-primary)}",
      ".tp-notice.is-error{border-left-color:var(--dsw-alias-state-error-primary)}",
      ".tp-notice.is-warn{border-left-color:var(--dsw-alias-state-warn-primary)}",
      ".tp-banner{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1);border-radius:12px;padding:13px 15px;margin-bottom:12px}",
      ".tp-banner.is-ready{border-left-color:var(--dsw-alias-state-success-primary)}",
      ".tp-banner.is-auth,.tp-banner.is-pending{border-left-color:var(--dsw-alias-state-warn-primary)}",
      ".tp-banner.is-error,.tp-banner.is-offline{border-left-color:var(--dsw-alias-state-error-primary)}",
      ".tp-bannerIcon{color:var(--dsw-alias-label-secondary);margin-top:1px;flex:none}",
      ".tp-banner.is-ready .tp-bannerIcon{color:var(--dsw-alias-state-success-primary)}",
      ".tp-banner.is-auth .tp-bannerIcon,.tp-banner.is-pending .tp-bannerIcon{color:var(--dsw-alias-state-warn-primary)}",
      ".tp-banner.is-error .tp-bannerIcon,.tp-banner.is-offline .tp-bannerIcon{color:var(--dsw-alias-state-error-primary)}",
      ".tp-bannerBody{flex:1;min-width:0}",
      ".tp-bannerTitle{font-size:13px;font-weight:600;margin:0 0 3px}",
      ".tp-bannerText{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.6;overflow-wrap:anywhere}",
      ".tp-bannerActions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;flex:none}",
      ".tp-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".tp-metric{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:12px 14px;min-width:0}",
      ".tp-metricLabel{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--dsw-alias-label-secondary)}",
      ".tp-metricValue{margin-top:5px;font-size:15px;font-weight:600;display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
      ".tp-metricHint{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".tp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}",
      ".tp-span2{grid-column:span 2}",
      ".tp-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:14px 16px;min-width:0}",
      ".tp-cardHead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}",
      ".tp-cardTitle{font-size:11.5px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--dsw-alias-label-secondary);margin:0}",
      ".tp-cardAside{font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}",
      ".tp-kvList{margin:0;display:grid;gap:6px}",
      ".tp-kv{display:grid;grid-template-columns:96px minmax(0,1fr);gap:10px;align-items:baseline}",
      ".tp-kv dt{margin:0;font-size:11.5px;color:var(--dsw-alias-label-secondary)}",
      ".tp-kv dd{margin:0;min-width:0;font-size:12px;overflow-wrap:anywhere}",
      ".tp-mono{font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11.5px}",
      ".tp-stateChip{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap}",
      ".tp-stateChip::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}",
      ".tp-stateChip.is-ready::before{background:var(--dsw-alias-state-success-primary)}",
      ".tp-stateChip.is-auth::before,.tp-stateChip.is-pending::before{background:var(--dsw-alias-state-warn-primary)}",
      ".tp-stateChip.is-error::before{background:var(--dsw-alias-state-error-primary)}",
      ".tp-badge{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:1px 6px;font-size:10.5px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);white-space:nowrap}",
      ".tp-badge.is-ready{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-border-l2)}",
      ".tp-badge.is-error{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-border-l2)}",
      ".tp-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}",
      ".tp-chip{display:inline-flex;align-items:center;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:1px 6px;font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}",
      ".tp-toolChips{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px;max-height:260px;overflow:auto}",
      ".tp-toolChip{display:inline-flex;align-items:center;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:2px 7px;font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11px;color:var(--dsw-alias-label-primary)}",
      ".tp-btnRow{display:flex;gap:7px;flex-wrap:wrap;margin-top:11px}",
      ".tp-field{display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap}",
      ".tp-fieldLabel{display:flex;flex-direction:column;gap:5px;font-size:11.5px;color:var(--dsw-alias-label-secondary);min-width:0;flex:1}",
      ".tp-blenderHead{display:flex;gap:12px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;margin-bottom:10px}",
      ".tp-select{width:100%;min-width:180px;max-width:100%;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:inherit;font:inherit;font-size:12px;border-radius:8px;padding:6px 9px;outline:none}",
      ".tp-select:focus{border-color:var(--dsw-alias-brand-primary)}",
      ".tp-workspaceFiles{display:grid;gap:0;margin-top:10px;max-height:260px;overflow:auto;border-top:1px solid var(--dsw-alias-border-l1)}",
      ".tp-workspaceFile{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:5px 2px;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:11.5px}",
      ".tp-workspaceFileName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace;font-size:11px}",
      ".tp-workspaceMeta{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:10.5px}",
      ".tp-settingsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}",
      ".tp-settingsBlock{min-width:0}",
      ".tp-themeChoices{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}",
      ".tp-themeChoice{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;border-radius:8px;padding:5px 9px;cursor:pointer}",
      ".tp-themeChoice:hover{border-color:var(--dsw-alias-border-l2)}",
      ".tp-themeChoice.is-active{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}",
      ".tp-themeChoice:disabled{opacity:.55;cursor:not-allowed}",
      ".tp-themeSwatch{width:12px;height:12px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2);flex:none}",
      ".tp-themeSwatch.is-pink{background:#f7b6cf}",
      ".tp-themeSwatch.is-white{background:#ffffff}",
      ".tp-themeSwatch.is-black{background:#111318}",
      ".tp-themeSwatch.is-system{background:linear-gradient(135deg,#ffffff 0 50%,#111318 50% 100%)}",
      ".tp-manualBlender{margin-top:14px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l1)}",
      ".tp-pathRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}",
      ".tp-input{flex:1;min-width:180px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:inherit;font:inherit;font-size:12px;border-radius:8px;padding:6px 10px;outline:none}",
      ".tp-input:focus{border-color:var(--dsw-alias-brand-primary)}",
      ".tp-hint{margin:8px 0 0;font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.6}",
      ".tp-muted{font-size:11.5px;color:var(--dsw-alias-label-secondary)}",
      ".tp-errorText{color:var(--dsw-alias-state-error-primary);font-size:11.5px;overflow-wrap:anywhere}",
      ".tp-probeHead{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px}",
      ".tp-empty{border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;padding:14px}",
      ".tp-logList{display:grid;gap:0;margin-top:2px}",
      ".tp-logRow{display:grid;grid-template-columns:62px 8px minmax(0,1fr);gap:8px;align-items:baseline;padding:5px 2px;border-bottom:1px dashed var(--dsw-alias-border-l1);font-size:11.5px}",
      ".tp-logTime{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}",
      ".tp-logDot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary);margin-top:4px}",
      ".tp-logDot.is-fail{background:var(--dsw-alias-state-error-primary)}",
      ".tp-logText{overflow-wrap:anywhere}",
      ".tp-foot{margin-top:16px;font-size:11px;color:var(--dsw-alias-label-secondary);display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between}",
      ".tp-modalOverlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 68%,transparent)}",
      ".tp-modal{width:min(440px,100%);box-sizing:border-box;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:20px 22px;color:var(--dsw-alias-label-primary)}",
      ".tp-modalTitle{font-size:16px;font-weight:600;margin:0 0 8px}",
      ".tp-modalMeta{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin:0 0 8px;font-variant-numeric:tabular-nums}",
      ".tp-modalText{font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin:0 0 10px}",
      ".tp-modalLink{display:inline-block;font-size:12px;color:var(--dsw-alias-brand-primary);text-decoration:none;margin-bottom:14px}",
      ".tp-modalActions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}",
      ".tp-theme-pink{color-scheme:light;--dsw-alias-bg-base:#fff5f8;--dsw-alias-bg-layer-1:#fffafd;--dsw-alias-bg-layer-2:#ffeaf2;--dsw-alias-bg-overlay:#fffafd;--dsw-alias-border-l1:#f0c7d7;--dsw-alias-border-l2:#dda6bd;--dsw-alias-brand-primary:#b31557;--dsw-alias-label-primary:#38121f;--dsw-alias-label-secondary:#7d4558;--dsw-alias-label-tertiary:#9a6878;--dsw-alias-state-success-primary:#1f7a4d;--dsw-alias-state-error-primary:#b3122e;--dsw-alias-state-warn-primary:#9a6300;--dsw-alias-state-idle-primary:#7d4558;--dsw-alias-button-primary-fill:#b31557;--dsw-alias-button-primary-hover:#97104a;--dsw-alias-label-primary-foreground:#ffffff}",
      ".tp-theme-white{color-scheme:light;--dsw-alias-bg-base:#ffffff;--dsw-alias-bg-layer-1:#ffffff;--dsw-alias-bg-layer-2:#f3f5f8;--dsw-alias-bg-overlay:#ffffff;--dsw-alias-border-l1:#e2e5ea;--dsw-alias-border-l2:#cbd1da;--dsw-alias-brand-primary:#111318;--dsw-alias-label-primary:#111318;--dsw-alias-label-secondary:#59606b;--dsw-alias-label-tertiary:#7b838f;--dsw-alias-state-success-primary:#1f7a4d;--dsw-alias-state-error-primary:#b3122e;--dsw-alias-state-warn-primary:#946200;--dsw-alias-state-idle-primary:#7b838f;--dsw-alias-button-primary-fill:#111318;--dsw-alias-button-primary-hover:#2b3038;--dsw-alias-label-primary-foreground:#ffffff}",
      ".tp-theme-black{color-scheme:dark;--dsw-alias-bg-base:#08090c;--dsw-alias-bg-layer-1:#101218;--dsw-alias-bg-layer-2:#171a21;--dsw-alias-bg-overlay:#12151b;--dsw-alias-border-l1:#292e38;--dsw-alias-border-l2:#3b4250;--dsw-alias-brand-primary:#f5f6f8;--dsw-alias-label-primary:#f5f6f8;--dsw-alias-label-secondary:#a6adb9;--dsw-alias-label-tertiary:#7e8694;--dsw-alias-state-success-primary:#5dd39e;--dsw-alias-state-error-primary:#ff7474;--dsw-alias-state-warn-primary:#ffbf5c;--dsw-alias-state-idle-primary:#a6adb9;--dsw-alias-button-primary-fill:#f5f6f8;--dsw-alias-button-primary-hover:#dfe3e9;--dsw-alias-label-primary-foreground:#08090c}",
      ".tp-loading{display:flex;align-items:center;gap:9px;padding:30px 4px;color:var(--dsw-alias-label-secondary);font-size:12.5px}",
      ".tp-spinner{width:16px;height:16px;border-radius:50%;border:2px solid var(--dsw-alias-border-l1);border-top-color:var(--dsw-alias-brand-primary);animation:tpSpin .8s linear infinite}",
      "@keyframes tpSpin{to{transform:rotate(360deg)}}",
      ".tp-errorState{border:1px solid var(--dsw-alias-border-l1);border-left:3px solid var(--dsw-alias-state-error-primary);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:18px}",
      ".tp-errorTitle{font-size:14px;font-weight:600;margin:0 0 6px}",
      "@media (max-width:900px){.tp-grid{grid-template-columns:1fr}.tp-span2{grid-column:auto}.tp-metrics{grid-template-columns:1fr}.tp-settingsGrid{grid-template-columns:1fr}.tp-root{padding:16px 16px 48px}}",
      "@media (max-width:560px){.tp-kv{grid-template-columns:82px minmax(0,1fr)}.tp-banner{flex-wrap:wrap}.tp-bannerActions{width:100%}}",
    ].join("");

    return {
      inject: ["slots"],
      apply: function (ctx) {
        var DashboardView = function (props) {
          return h(Dashboard, Object.assign({}, props, { ctx: ctx }));
        };
        var label = function () {
          return (MESSAGES[detectLang(ctx)] || MESSAGES.zh).tab;
        };
        ctx.slots.inject("sidebar.panellist", function () {
          return ctx.slots.register(
            { name: "sidebar.panellist", id: "tripo-mcp", order: 30, label: label },
            SidebarIcon,
          );
        });
        ctx.slots.inject("main", function () {
          return ctx.slots.register({ name: "main", key: "tripo-mcp" }, DashboardView);
        });
      },
    };
  },
});
