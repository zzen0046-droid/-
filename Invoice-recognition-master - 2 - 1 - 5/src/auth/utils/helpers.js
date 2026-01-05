import crypto from 'crypto'

// 生成6位数字验证码
export function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

// 生成随机字符串
export function generateRandomString(length = 32) {
  return crypto.randomBytes(length).toString('hex')
}

// 验证邮箱格式
export function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// 验证验证码格式
export function isValidVerificationCode(code) {
  return /^\d{6}$/.test(code)
}

// 生成安全的随机密码
export function generateSecurePassword(length = 16) {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
  let password = ''
  
  for (let i = 0; i < length; i++) {
    const randomIndex = crypto.randomInt(0, charset.length)
    password += charset[randomIndex]
  }
  
  return password
}

// 哈希密码
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex')
  return `${salt}:${hash}`
}

// 验证密码
export function verifyPassword(password, hashedPassword) {
  const [salt, hash] = hashedPassword.split(':')
  const verifyHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex')
  return hash === verifyHash
}

// 生成UUID
export function generateUUID() {
  return crypto.randomUUID()
}

// 验证JWT payload
export function validateJWTPayload(payload) {
  const required = ['sub', 'email', 'iat']
  return required.every(field => payload.hasOwnProperty(field))
}

// 格式化用户信息（移除敏感数据）
export function sanitizeUser(user) {
  const { settings, ...safeUser } = user
  
  if (settings) {
    const { smtpPassword, aiApiKey, ...safeSettings } = settings
    safeUser.settings = safeSettings
  }
  
  return safeUser
}

// 验证SMTP配置
export function validateSmtpConfig(config) {
  const required = ['host', 'port', 'user', 'password']
  return required.every(field => config[field])
}

// 生成邮件主题
export function generateEmailSubject(type, extra = '') {
  const subjects = {
    verification: '验证码',
    welcome: '欢迎使用',
    notification: '系统通知',
    warning: '安全警告',
    error: '错误报告'
  }
  
  const subject = subjects[type] || '系统消息'
  return extra ? `${subject} - ${extra}` : subject
}

// 格式化时间
export function formatDateTime(date) {
  return new Date(date).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

// 计算时间差（分钟）
export function getMinutesDiff(date1, date2) {
  return Math.floor((date2 - date1) / (1000 * 60))
}

// 验证文件扩展名
export function isAllowedFileExtension(filename, allowedExtensions) {
  const ext = filename.split('.').pop().toLowerCase()
  return allowedExtensions.includes(ext)
}

// 生成文件名
export function generateFileName(originalName, prefix = '') {
  const timestamp = Date.now()
  const random = Math.random().toString(36).substring(2, 8)
  const ext = originalName.split('.').pop()
  
  return `${prefix}${timestamp}_${random}.${ext}`
}

// 验证文件大小
export function isValidFileSize(size, maxSize) {
  return size <= maxSize
}

// 清理文件名（移除特殊字符）
export function sanitizeFileName(filename) {
  return filename.replace(/[^a-zA-Z0-9._-]/g, '_')
}

// 生成API响应
export function createApiResponse(success, data = null, message = '', errors = null) {
  const response = {
    success,
    timestamp: new Date().toISOString()
  }
  
  if (message) response.message = message
  if (data) response.data = data
  if (errors) response.errors = errors
  
  return response
}

// 验证请求参数
export function validateRequiredFields(data, requiredFields) {
  const missing = requiredFields.filter(field => !data[field])
  
  if (missing.length > 0) {
    throw new Error(`缺少必需字段: ${missing.join(', ')}`)
  }
  
  return true
}

// 限制字符串长度
export function truncateString(str, maxLength) {
  if (str.length <= maxLength) return str
  return str.substring(0, maxLength - 3) + '...'
}

// 生成错误ID（用于错误追踪）
export function generateErrorId() {
  return `ERR_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`
}