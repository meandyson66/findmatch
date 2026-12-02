# 寻伴 FindMatch · 附近交友

[![Release](https://img.shields.io/github/v/release/meandyson66/findmatch?label=下载APK&sort=semver)](https://github.com/meandyson66/findmatch/releases/latest)
[![Pages](https://img.shields.io/badge/网页演示-GitHub%20Pages-3EB575)](https://meandyson66.github.io/findmatch/)

真实相亲 / 附近交友 **纯前端演示**（React 18 + Vite + Tailwind + 安卓 WebView）。数据存于本机 `localStorage`，无后端。

## 在 GitHub 上找到并下载

| 方式 | 说明 |
|------|------|
| **搜索** | 打开 [GitHub](https://github.com) 搜索 **`findmatch`** 或 **`meandyson66 findmatch`** / **`寻伴`** |
| **直达仓库** | https://github.com/meandyson66/findmatch |
| **下载安卓 APK** | https://github.com/meandyson66/findmatch/releases/latest →  assets 里 **`app-release.apk`** |
| **应用内** | 「我的」→ **检查更新** |

更多说明见 [DOWNLOAD.md](./DOWNLOAD.md)。

## 在线预览（无需安装）

**https://meandyson66.github.io/findmatch/**

## 安卓

- 包名：`com.meandyson.findmatch`
- 最新 APK：[Releases](https://github.com/meandyson66/findmatch/releases/latest)
- CI 构件：[Actions → Build Android APK](https://github.com/meandyson66/findmatch/actions/workflows/android-apk.yml)（`findmatch-apk`）

### 本机构建

```bash
npm install
npm run sync:android
cd android
gradle :app:assembleRelease
```

## 本地开发

```bash
npm install
npm run dev
```

| 命令 | 说明 |
|------|------|
| `npm run build:pages` | GitHub Pages（`base: /findmatch/`） |
| `npm run build:android` | 相对路径，写入安卓 assets |
| `npm run sync:android` | 构建并同步到 `android/app/src/main/assets` |

## 功能概要

- 首页焦点展示、交流广场、精选推荐、会员橱窗、红娘牵线
- 实名后发言、会员充值分级特权
- **检查更新**：安卓拉取线上 `version.json`（[Pages](https://meandyson66.github.io/findmatch/version.json)）

### 发布新版本

1. 修改 **`app-version.json`**（`versionCode` 递增，更新 `apkUrl` / 说明）
2. `npm run pages:bundle` 并 push `main`（更新 Pages 与搜索用的 `version.json`）
3. `npm run sync:android` 打 APK，发 [GitHub Release](https://github.com/meandyson66/findmatch/releases/new)

---

与 [countdown-clock](https://github.com/meandyson66/countdown-clock) 为**独立仓库**。
## 账号注册服务

使用 Node.js 24，执行 `npm run build:registration` 和 `npm run start:registration`。
客户端在 http://127.0.0.1:4180/，首次使用管理台请到 http://127.0.0.1:4180/?admin=1 设置管理员账号。
用独立的浏览器配置文件或无痕窗口注册普通账号，避免与管理员使用同一会话。
数据库默认位于 `server-data/findmatch.sqlite`，包含真实账号数据，需保管和备份。

对外部署时，在 Node 服务前配置 HTTPS 反向代理，将 `FINDMATCH_ORIGIN` 设为外部 HTTPS 源。
将 `FINDMATCH_DB` 指向持久化存储，并通过服务端环境变量 `FINDMATCH_ADMIN_EMAIL` 和
`FINDMATCH_ADMIN_PASSWORD` 初始化管理员。服务默认绑定环回地址，代理需能访问同一主机上的端口。
新用户填写昵称、中国大陆手机号和密码即可注册，暂时无需短信验证码。已有邮箱账号和管理员继续支持邮箱登录。客户端资料、消息、照片和视频尚未接入共享数据库。

构建联网安卓版时，将 `FINDMATCH_APP_ORIGIN` 设置为同一个公开 HTTPS 源，然后执行现有 Android 构建流程。
例如 `gradle :app:assembleRelease -PfindmatchAppOrigin=https://example.com`。
未配置地址的安装包仍用于本地演示。
