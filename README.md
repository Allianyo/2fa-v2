# 2FA Authenticator

[English](./README_EN.md)

端到端加密的 2FA 认证器，基于 Next.js 构建，支持 Cloudflare Workers 和 Docker 两种部署方式。

## 功能特性

- **TOTP 生成**：兼容 Google Authenticator、Authy 等标准 TOTP 协议
- **端到端加密**：AES-256-GCM 加密，PBKDF2（600,000 次迭代）派生密钥，服务端只存密文
- **零注册**：无需邮箱/手机号，用主密码即可创建账户
- **跨设备同步**：一处添加，处处可用；多设备改动自动检测并合并冲突
- **离线优先**：首次登录后支持完全离线访问，PWA 可安装到桌面/主屏幕
- **二维码扫描**：支持摄像头扫描、图片上传、剪贴板粘贴识别
- **导入导出**：JSON 格式备份，方便数据迁移
- **条目备注**：可为每个 2FA 条目添加可选备注

## 技术栈

- **前端**：Next.js 16 / React 19 / TypeScript / Tailwind CSS 4 / shadcn/ui
- **Cloudflare 部署**：OpenNext (`@opennextjs/cloudflare`) + KV 存储
- **Docker 部署**：Next.js Standalone + better-sqlite3
- **加密**：Web Crypto API（PBKDF2 + AES-GCM），全部在浏览器本地完成

## 架构

**Cloudflare Workers 部署**：
```
浏览器 <--HTTPS--> OpenNext (Cloudflare Worker) <--KV API--> Cloudflare KV
```

**Docker 部署**：
```
浏览器 <--HTTP/HTTPS--> Next.js Standalone <--better-sqlite3--> SQLite
```

## 部署教程

### 方式一：Docker 部署（推荐）

前置条件：安装 [Docker](https://docs.docker.com/get-docker/)

#### 使用 Docker Run

```bash
docker run -d \
  --name 2fa-auth \
  -p 3000:3000 \
  -v 2fa-data:/app/data \
  l981244680/2fa:latest

# 访问 http://localhost:3000
```

#### 使用 Docker Compose

```yaml
services:
  2fa:
    image: l981244680/2fa:latest
    container_name: 2fa-authenticator
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

```bash
docker compose up -d
```

#### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3000` | HTTP 服务端口 |
| `DB_PATH` | `/app/data/2fa.db` | SQLite 数据库路径 |

Docker 镜像支持 `linux/amd64` 和 `linux/arm64` 双架构。

### 方式二：Cloudflare Workers 部署

#### 前置条件

- [Node.js](https://nodejs.org/) 20+
- [Cloudflare 账户](https://dash.cloudflare.com/sign-up)

#### 步骤 1：安装依赖

```bash
git clone <repo-url> 2fa && cd 2fa
npm ci
```

#### 步骤 2：登录 Cloudflare

```bash
npx wrangler login
```

#### 步骤 3：配置 KV（可选）

默认情况下，首次部署时 Wrangler 会自动创建 KV 命名空间。如需手动指定，编辑 `wrangler.jsonc`：

```jsonc
{
  "kv_namespaces": [
    {
      "binding": "DATA_KV",
      "id": "你的 KV ID"
    }
  ]
}
```

#### 步骤 4：本地预览

```bash
npm run cf:preview
```

#### 步骤 5：部署

```bash
npm run cf:deploy
```

### GitHub Actions 自动部署

本仓库包含两个自动化工作流：

- **Cloudflare Worker**（`.github/workflows/deploy-worker.yml`）：push 到 `main` 时自动部署。需设置 Secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。
- **Docker 镜像**（`.github/workflows/docker-publish.yml`）：推送 `v*` 标签时构建并发布多架构镜像到 Docker Hub。需设置 Secrets：`DOCKERHUB_USERNAME`、`DOCKERHUB_TOKEN`。

## 使用说明

### 创建账户

1. 访问部署后的 URL，在登录页切换到「创建账户」标签
2. 设置主密码（至少 8 个字符，包含字母和数字）
3. 确认密码后点击「创建账户」

### 登录

1. 输入主密码
2. 点击「解锁」

### 添加 2FA 密钥

点击「+」按钮，支持三种方式：

- **手动输入**：输入名称和 Base32 格式密钥
- **扫描二维码**：启动摄像头扫描
- **上传图片**：选择/拖拽/粘贴二维码截图

### 使用验证码

- 点击验证码可复制到剪贴板
- 引线式倒计时显示剩余有效时间（30 秒周期）

### 导入导出

- **导出**：登录后点击「导出」按钮，下载 JSON 备份文件
- **导入**：点击「导入」按钮，选择 JSON 文件；同名且密钥相同的条目自动跳过

## 注意事项

1. **密码不可找回**：忘记密码将无法恢复数据，请牢记主密码
2. **密码即账户**：相同密码 = 相同账户，不同设备用相同密码登录即可同步
3. **离线模式**：首次需联网登录，之后可离线使用
4. **冲突处理**：离线期间的修改在联网后自动同步，如有冲突会提示选择版本

## 项目结构

```
2fa/
├── app/
│   ├── api/              # API 路由（数据同步、健康检查）
│   ├── layout.tsx         # 根布局
│   ├── manifest.ts        # PWA manifest
│   └── page.tsx           # 主页面
├── components/            # React 组件
│   ├── ui/                # shadcn/ui 基础组件
│   ├── landing-screen.tsx  # 产品介绍页
│   ├── unlock-screen.tsx   # 登录/注册页
│   ├── vault.tsx           # 密钥库主界面
│   └── ...
├── hooks/                 # 自定义 Hooks
├── lib/                   # 工具库
│   ├── crypto.ts           # 加密/解密（Web Crypto API）
│   ├── totp.ts             # TOTP 算法
│   ├── storage/            # 存储抽象（KV / SQLite）
│   └── ...
├── public/
│   └── sw.js              # Service Worker（离线缓存）
├── wrangler.jsonc         # Cloudflare Workers 配置
├── open-next.config.ts    # OpenNext 配置
├── next.config.ts         # Next.js 配置
├── Dockerfile             # Docker 多阶段构建
└── docker-compose.yml     # Docker Compose 配置
```

## License

MIT
