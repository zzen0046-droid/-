import crypto from 'crypto'
import bcrypt from 'bcryptjs'

// 生成6位数字验证码
export function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

// 生成随机字符串
export function generateRandomString(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex')
}

// 验证邮箱格式
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// 验证验证码格式
export function isValidVerificationCode(code: string): boolean {
  return /^\d{6}$/.test(code)
}

// 生成安全的随机密码
export function generateSecurePassword(length: number = 16): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
  let password = ''
  
  for (let i = 0; i < length; i++) {
    const randomIndex = crypto.randomInt(0, charset.length)
    password += charset[randomIndex]
  }
  
  return password
}

// 哈希密码
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12
  return bcrypt.hash(password, saltRounds)
}

// 验证密码
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

// 验证密码强度
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  errors: string[];
  score: number;
} {
  const errors: string[] = []
  let score = 0
  
  if (password.length < 8) {
    errors.push('密码长度至少8位')
  } else {
    score += 1
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('密码必须包含小写字母')
  } else {
    score += 1
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('密码必须包含大写字母')
  } else {
    score += 1
  }
  
  if (!/\d/.test(password)) {
    errors.push('密码必须包含数字')
  } else {
    score += 1
  }
  
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('密码必须包含特殊字符')
  } else {
    score += 1
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    score
  }
}

// 生成JWT载荷
export function createJWTPayload(user: any): {
  id: string;
  email: string;
  name?: string;
  role?: string;
} {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role
  }
}

// 清理用户数据（移除敏感信息）
export function sanitizeUser(user: any): {
  id: string;
  email: string;
  name?: string;
  role?: string;
  isActive: boolean;
  createdAt: Date;
  lastLoginAt?: Date;
} {
  const { password, verificationCode, verificationCodeExpiresAt, ...sanitized } = user
  return sanitized
}

// 格式化错误消息
export function formatErrorMessage(error: any): string {
  if (typeof error === 'string') {
    return error
  }
  
  if (error.message) {
    return error.message
  }
  
  return '未知错误'
}

// 生成用户显示名称
export function generateDisplayName(email: string, name?: string): string {
  if (name && name.trim()) {
    return name.trim()
  }
  
  // 从邮箱提取用户名
  const username = email.split('@')[0]
  return username.charAt(0).toUpperCase() + username.slice(1)
}