# 发票识别系统

基于 Node.js + Fastify 的智能发票识别系统，支持用户认证、OCR 识别和 AI 分析。

## ✨ 功能特点

- 🔐 **完整认证系统** - 邮箱验证码登录、密码登录、忘记密码重置
- 📄 **多格式支持** - JPG、PNG、PDF 等多种发票格式
- 🤖 **智能识别** - OCR + DeepSeek AI 智能分析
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
   - 主应用：http://localhost:5002
   - 登录页面：http://localhost:5002/login
   - 认证API：http://localhost:5003
   - 健康检查：http://localhost:5002/health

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

# AI API (当前使用 DeepSeek)
AI_API_KEY="your-ai-api-key"
AI_API_URL="https://newapi.runnto.com/v1/chat/completions"
AI_MODEL="deepseek-chat"

# 邮件服务 (QQ邮箱示例)
SMTP_HOST="smtp.qq.com"
SMTP_PORT=587
SMTP_USER="your-email@qq.com"
SMTP_PASS="your-qq-auth-code"

# 服务端口
AUTH_PORT=5003
MAIN_PORT=5002

# 文件配置
UPLOAD_DIR="uploads"
OUTPUT_DIR="output"
TEMP_DIR="temp"
LOG_DIR="logs"
MAX_FILE_SIZE=16777216  # 16MB
ALLOWED_EXTENSIONS="pdf,png,jpg,jpeg,webp"

# OCR配置
ENABLE_OCR=true
OCR_LANGUAGE="ch"
```

## 🔧 可用脚本

```bash
npm run dev          # 开发模式启动主应用
npm run start        # 生产模式启动主应用
npm run auth:dev     # 开发模式启动认证服务
npm run auth:start   # 生产模式启动认证服务
npm run start:all    # 启动所有服务（推荐）
npm run setup        # 项目初始化设置
npm run health       # 系统健康检查
npm run monitor      # 启动系统监控
npm run db:generate  # 生成Prisma客户端
npm run db:push      # 推送数据库模式
npm run db:migrate   # 数据库迁移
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
- **文件处理**: Sharp, PDF2Pic, PDF-Parse
- **AI 分析**: DeepSeek API
- **前端**: Bootstrap 5, Handlebars
- **日志**: Winston
- **进程管理**: Nodemon (开发), PM2 (生产推荐)

## 🔍 故障排除

### 常见问题

1. **端口被占用**
   ```bash
   # Windows 检查端口占用
   netstat -ano | findstr :5002
   netstat -ano | findstr :5003
   
   # 杀死占用端口的进程
   taskkill /PID <进程ID> /F
   ```

2. **数据库连接失败**
   - 确保PostgreSQL服务正在运行
   - 检查DATABASE_URL配置是否正确
   - 运行 `npm run db:push` 初始化数据库

3. **AI API调用失败**
   - 检查AI_API_KEY是否有效
   - 确认AI_API_URL地址正确
   - 查看logs/error.log获取详细错误信息

4. **邮件发送失败**
   - 确认SMTP配置正确
   - 检查邮箱授权码（不是登录密码）
   - 确保邮箱开启了SMTP服务

### 日志查看

```bash
# 查看所有日志
type logs\combined.log

# 查看错误日志  
type logs\error.log

# 查看API日志
type logs\api.log

# 实时监控日志（需要安装tail工具）
tail -f logs\combined.log
```

### 性能监控

```bash
# 运行健康检查
npm run health

# 启动系统监控
npm run monitor

# 检查监控状态
npm run monitor:check
```

## 🚀 部署指南

### 生产环境部署

1. **环境准备**
   ```bash
   # 安装PM2进程管理器
   npm install -g pm2
   
   # 设置生产环境变量
   NODE_ENV=production
   ```

2. **数据库初始化**
   ```bash
   npm run db:generate
   npm run db:push
   ```

3. **启动服务**
   ```bash
   # 使用PM2启动
   pm2 start ecosystem.config.js
   
   # 或者直接启动
   npm run start:all
   ```

4. **监控和日志**
   ```bash
   # 查看PM2状态
   pm2 status
   
   # 查看日志
   pm2 logs
   
   # 重启服务
   pm2 restart all
   ```

### Docker部署（可选）

```dockerfile
# 创建Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5002 5003
CMD ["npm", "run", "start:all"]
```

## 📚 API文档

### 主要接口

- **认证相关**: http://localhost:5003/docs
- **文件上传**: `POST /api/upload`
- **发票处理**: `POST /api/process`
- **历史记录**: `GET /api/history`
- **健康检查**: `GET /health`

### 接口示例

```javascript
// 上传发票文件
const formData = new FormData();
formData.append('files', fileInput.files[0]);

fetch('/api/upload', {
  method: 'POST',
  body: formData
})
.then(response => response.json())
.then(data => console.log(data));
```

## 🔧 开发指南

### 添加新功能

1. 在 `src/routes/` 中添加路由
2. 在 `src/services/` 中实现业务逻辑
3. 更新数据库模式（如需要）
4. 添加相应的测试

### 代码规范

- 使用 ESLint 进行代码检查
- 遵循 JavaScript Standard Style
- 添加适当的注释和文档

## 📝 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
