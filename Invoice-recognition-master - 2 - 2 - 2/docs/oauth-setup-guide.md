# OAuth 登录配置指南

本指南将帮助你配置 Google 和 Apple 登录功能。

## 🔧 环境变量配置

首先，复制 `.env.example` 到 `.env` 并配置以下变量：

```bash
# Google OAuth 配置
GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Apple OAuth 配置  
APPLE_CLIENT_ID="your.apple.service.id"
APPLE_TEAM_ID="your-apple-team-id"
APPLE_KEY_ID="your-apple-key-id"
APPLE_PRIVATE_KEY_PATH="./keys/apple-private-key.p8"
```

## 📱 Google 登录配置

### 1. 创建 Google Cloud 项目

1. 访问 [Google Cloud Console](https://console.cloud.google.com/)
2. 创建新项目或选择现有项目
3. 启用 Google+ API 和 Google Identity API

### 2. 配置 OAuth 2.0 凭据

1. 进入 **APIs & Services** > **Credentials**
2. 点击 **Create Credentials** > **OAuth 2.0 Client IDs**
3. 选择应用类型为 **Web application**
4. 配置授权来源：
   ```
   http://localhost:5003
   http://localhost:5002
   https://yourdomain.com  # 生产环境域名
   ```
5. 配置重定向 URI：
   ```
   http://localhost:5003/auth/oauth/google
   http://localhost:5002/auth/callback
   https://yourdomain.com/auth/oauth/google  # 生产环境
   ```

### 3. 获取凭据

- **Client ID**: 复制到 `GOOGLE_CLIENT_ID`
- **Client Secret**: 复制到 `GOOGLE_CLIENT_SECRET`

### 4. 更新前端配置

编辑 `templates/complete-auth.html`，将 `YOUR_GOOGLE_CLIENT_ID` 替换为实际的 Client ID：

```javascript
const OAUTH_CONFIG = {
    googleClientId: 'your-actual-google-client-id.apps.googleusercontent.com',
    // ...
};
```

## 🍎 Apple 登录配置

### 1. 配置 Apple Developer 账号

1. 登录 [Apple Developer Console](https://developer.apple.com/account/)
2. 确保你有付费的开发者账号

### 2. 创建 App ID

1. 进入 **Certificates, Identifiers & Profiles**
2. 选择 **Identifiers** > **App IDs**
3. 创建新的 App ID，启用 **Sign In with Apple** 功能

### 3. 创建 Services ID

1. 选择 **Identifiers** > **Services IDs**
2. 创建新的 Services ID（这将是你的 `APPLE_CLIENT_ID`）
3. 配置 **Sign In with Apple**：
   - **Primary App ID**: 选择步骤2创建的 App ID
   - **Web Domain**: `yourdomain.com`
   - **Return URLs**: 
     ```
     http://localhost:5003/auth/oauth/apple
     https://yourdomain.com/auth/oauth/apple
     ```

### 4. 创建私钥

1. 选择 **Keys**
2. 创建新密钥，启用 **Sign In with Apple**
3. 下载 `.p8` 文件，保存到 `keys/apple-private-key.p8`
4. 记录 **Key ID**（用于 `APPLE_KEY_ID`）

### 5. 获取 Team ID

1. 在 Apple Developer 主页右上角可以看到 **Team ID**
2. 复制到 `APPLE_TEAM_ID`

### 6. 更新前端配置

编辑 `templates/complete-auth.html`，将 `YOUR_APPLE_CLIENT_ID` 替换为实际的 Services ID：

```javascript
const OAUTH_CONFIG = {
    appleClientId: 'your.apple.service.id',
    // ...
};
```

## 🗄️ 数据库迁移

运行以下命令更新数据库结构：

```bash
# 生成 Prisma 客户端
npm run db:generate

# 推送数据库变更
npm run db:push

# 或者创建迁移（推荐用于生产环境）
npm run db:migrate
```

## 🚀 启动服务

```bash
# 启动所有服务
npm run start:all

# 或分别启动
npm run auth:dev    # 认证服务 (端口 5003)
npm run dev         # 主服务 (端口 5002)
```

## 🧪 测试登录

1. 访问 `http://localhost:5003`
2. 点击 Google 或 Apple 登录按钮
3. 完成第三方认证
4. 成功后会跳转到主应用

## 🔍 故障排除

### Google 登录问题

1. **错误: "Invalid client"**
   - 检查 `GOOGLE_CLIENT_ID` 是否正确
   - 确认域名在 Google Console 中已授权

2. **错误: "Redirect URI mismatch"**
   - 检查重定向 URI 配置
   - 确保协议（http/https）匹配

### Apple 登录问题

1. **错误: "Invalid client"**
   - 检查 `APPLE_CLIENT_ID` 是否为 Services ID
   - 确认 Services ID 已启用 Sign In with Apple

2. **错误: "Invalid key"**
   - 检查私钥文件路径和格式
   - 确认 Key ID 和 Team ID 正确

### 通用问题

1. **前端 SDK 加载失败**
   - 检查网络连接
   - 确认防火墙没有阻止 CDN 资源

2. **数据库连接错误**
   - 检查 `DATABASE_URL` 配置
   - 确认数据库服务正在运行

## 📝 生产环境注意事项

1. **HTTPS 要求**: Apple 登录在生产环境必须使用 HTTPS
2. **域名验证**: 确保所有配置的域名都已验证
3. **密钥安全**: 不要将私钥提交到版本控制系统
4. **环境变量**: 使用安全的方式管理生产环境变量

## 🔗 相关链接

- [Google Identity 文档](https://developers.google.com/identity)
- [Apple Sign In 文档](https://developer.apple.com/sign-in-with-apple/)
- [Prisma 文档](https://www.prisma.io/docs/)