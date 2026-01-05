# 发票识别系统

基于 Node.js + Fastify 的智能发票识别系统，支持用户认证、OCR 识别和 AI 分析。

## ✨ 功能特点

- 🔐 **完整认证系统** - 邮箱验证码登录、密码登录、忘记密码重置
- 📄 **多格式支持** - JPG、PNG、PDF 等多种发票格式
- 🤖 **智能识别** - OCR + GPT-4o 智能分析
- 📊 **Excel 导出** - 生成标准报销明细表
- 📱 **响应式设计** - 支持桌面和移动设备

## 🚀 快速开始

### 环境要求
- Node.js >= 16.0.0
- PostgreSQL >= 12.0
- npm >= 8.0.0

### 安装步骤

1. **克隆项目**
   ```bash
   git clone <repository-url>
   cd invoice-recognition-system
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **配置环境变量**
   ```bash
   cp .env.example .env
   # 编辑 .env 文件，配置数据库和 API 密钥
   ```

4. **初始化数据库**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

5. **启动服务**
   ```bash
   # 开发模式
   npm run dev
   
   # 或者启动所有服务
   npm run start:all
   ```

6. **访问应用**
   - 登录页面：http://localhost:5003
   - 主应用：http://localhost:5002

## 📁 项目结构

```
src/
├── app.js                 # 主应用入口
├── auth/                  # 认证服务
│   ├── server.js         # 认证服务器
│   ├── routes/           # 认证路由
│   └── services/         # 认证服务
├── config/               # 配置管理
├── middleware/           # 中间件
├── routes/               # 主应用路由
└── services/             # 核心服务
    ├── invoice-processor.js  # 发票处理
    ├── ai-service.js        # AI 分析
    └── ocr-service.js       # OCR 识别
```

## ⚙️ 环境配置

创建 `.env` 文件并配置以下变量：

```env
# 数据库
DATABASE_URL="postgresql://username:password@localhost:5432/invoice_db"

# JWT 认证
JWT_SECRET="your-jwt-secret"
JWT_EXPIRES_IN="24h"

# AI API
AI_API_KEY="your-ai-api-key"
AI_API_URL="https://api.openai.com/v1/chat/completions"
AI_MODEL="gpt-4o"

# 邮件服务
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"

# 服务端口
AUTH_PORT=5003
MAIN_PORT=5002
```

## 🔧 可用脚本

```bash
npm run dev          # 开发模式启动主应用
npm run start        # 生产模式启动主应用
npm run auth:dev     # 开发模式启动认证服务
npm run start:all    # 启动所有服务
npm run setup        # 项目初始化设置
npm run health       # 系统健康检查
npm run db:studio    # 打开数据库管理界面
```

## 📖 使用流程

1. **注册/登录** - 使用邮箱验证码或密码登录
2. **上传发票** - 支持拖拽上传多个文件
3. **智能识别** - 系统自动 OCR 识别和 AI 分析
4. **数据审核** - 查看和修改识别结果
5. **导出报表** - 生成 Excel 报销明细表

## 🛠️ 技术栈

- **后端**: Fastify, Prisma, PostgreSQL
- **认证**: JWT, 邮箱验证码
- **文件处理**: Sharp, PDF2Pic
- **AI 分析**: GPT-4o API
- **前端**: Bootstrap 5, Handlebars

## 📝 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
