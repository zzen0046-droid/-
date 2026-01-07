import nodemailer from 'nodemailer'
import { config } from '../../config/index.js'
import { logger } from '../../config/logger.js'

// 类型定义
interface SMTPConfig {
  host: string;
  port: number;
  user: string;
  pass?: string;
  password?: string;
  fromName?: string;
}

interface MailInfo {
  messageId: string;
  [key: string]: any;
}

// 创建默认的邮件传输器
function createTransporter(smtpConfig: SMTPConfig | null = null): nodemailer.Transporter {
  const emailConfig = smtpConfig || config.smtp
  
  return nodemailer.createTransport({
    host: emailConfig.host,
    port: emailConfig.port,
    secure: emailConfig.port === 465, // true for 465, false for other ports
    auth: {
      user: emailConfig.user,
      pass: emailConfig.pass
    },
    tls: {
      rejectUnauthorized: false // 允许自签名证书
    }
  })
}

// 发送验证码邮件
export async function sendVerificationEmail(email: string, code: string, customSmtp: SMTPConfig | null = null): Promise<MailInfo> {
  try {
    const transporter = createTransporter(customSmtp)
    const fromName = customSmtp?.fromName || config.smtp.fromName
    const fromEmail = customSmtp?.user || config.smtp.user
    
    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: email,
      subject: '发票识别系统 - 验证码',
      html: generateVerificationEmailHtml(code),
      text: generateVerificationEmailText(code)
    }
    
    const info = await transporter.sendMail(mailOptions)
    
    logger.info('验证码邮件发送成功', {
      email,
      messageId: info.messageId,
      smtp: customSmtp ? '用户SMTP' : '系统SMTP'
    })
    
    return info
    
  } catch (error: any) {
    logger.error('发送验证码邮件失败:', {
      email,
      error: error.message,
      smtp: customSmtp ? '用户SMTP' : '系统SMTP'
    })
    
    throw new Error(`邮件发送失败: ${error.message}`)
  }
}

// 发送密码重置邮件
export async function sendPasswordResetEmail(email: string, resetToken: string, customSmtp: SMTPConfig | null = null): Promise<MailInfo> {
  try {
    const transporter = createTransporter(customSmtp)
    const fromName = customSmtp?.fromName || config.smtp.fromName
    const fromEmail = customSmtp?.user || config.smtp.user
    
    const resetUrl = `http://localhost:${config.server.authPort}/reset-password?token=${resetToken}`
    
    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: email,
      subject: '发票识别系统 - 密码重置',
      html: generatePasswordResetEmailHtml(resetUrl),
      text: generatePasswordResetEmailText(resetUrl)
    }
    
    const info = await transporter.sendMail(mailOptions)
    
    logger.info('密码重置邮件发送成功', {
      email,
      messageId: info.messageId,
      smtp: customSmtp ? '用户SMTP' : '系统SMTP'
    })
    
    return info
    
  } catch (error: any) {
    logger.error('发送密码重置邮件失败:', {
      email,
      error: error.message,
      smtp: customSmtp ? '用户SMTP' : '系统SMTP'
    })
    
    throw new Error(`密码重置邮件发送失败: ${error.message}`)
  }
}

// 生成验证码邮件HTML模板
function generateVerificationEmailHtml(code: string): string {
  return `
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>验证码</title>
        <style>
            body {
                font-family: 'Microsoft YaHei', Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f5f5f5;
            }
            .container {
                background-color: white;
                border-radius: 10px;
                padding: 30px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
                text-align: center;
                margin-bottom: 30px;
            }
            .logo {
                font-size: 24px;
                font-weight: bold;
                color: #667eea;
                margin-bottom: 10px;
            }
            .code-container {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 20px;
                border-radius: 8px;
                text-align: center;
                margin: 20px 0;
            }
            .code {
                font-size: 32px;
                font-weight: bold;
                letter-spacing: 5px;
                margin: 10px 0;
            }
            .info {
                background-color: #e7f3ff;
                border: 1px solid #b8daff;
                border-radius: 5px;
                padding: 15px;
                margin: 20px 0;
            }
            .footer {
                text-align: center;
                margin-top: 30px;
                color: #666;
                font-size: 14px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">📄 发票识别系统</div>
                <p>你的验证码已生成</p>
            </div>
            
            <div class="code-container">
                <p>你的验证码是：</p>
                <div class="code">${code}</div>
                <p>请在5分钟内使用</p>
            </div>
            
            <div class="info">
                <p><strong>📋 使用说明：</strong></p>
                <ul>
                    <li>此验证码用于登录发票识别系统</li>
                    <li>验证码有效期为5分钟</li>
                    <li>请勿将验证码告诉他人</li>
                    <li>如果你没有请求此验证码，请忽略此邮件</li>
                </ul>
            </div>
            
            <div class="footer">
                <p>此邮件由系统自动发送，请勿回复</p>
                <p>© ${new Date().getFullYear()} 发票识别系统</p>
            </div>
        </div>
    </body>
    </html>
  `
}

// 生成验证码邮件纯文本版本
function generateVerificationEmailText(code: string): string {
  return `
发票识别系统 - 验证码

你好！

你的验证码是：${code}

请在5分钟内使用此验证码登录系统。

使用说明：
- 此验证码用于登录发票识别系统
- 验证码有效期为5分钟
- 请勿将验证码告诉他人
- 如果你没有请求此验证码，请忽略此邮件

此邮件由系统自动发送，请勿回复。

© ${new Date().getFullYear()} 发票识别系统
  `
}

// 生成密码重置邮件HTML模板
function generatePasswordResetEmailHtml(resetUrl: string): string {
  return `
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>密码重置</title>
        <style>
            body {
                font-family: 'Microsoft YaHei', Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f5f5f5;
            }
            .container {
                background-color: white;
                border-radius: 10px;
                padding: 30px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
                text-align: center;
                margin-bottom: 30px;
            }
            .logo {
                font-size: 24px;
                font-weight: bold;
                color: #667eea;
                margin-bottom: 10px;
            }
            .reset-container {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 20px;
                border-radius: 8px;
                text-align: center;
                margin: 20px 0;
            }
            .info {
                background-color: #fff3cd;
                border: 1px solid #ffeaa7;
                border-radius: 5px;
                padding: 15px;
                margin: 20px 0;
            }
            .warning {
                background-color: #f8d7da;
                border: 1px solid #f5c6cb;
                border-radius: 5px;
                padding: 15px;
                margin: 20px 0;
            }
            .footer {
                text-align: center;
                margin-top: 30px;
                color: #666;
                font-size: 14px;
            }
            .url-fallback {
                word-break: break-all;
                background-color: #f8f9fa;
                padding: 10px;
                border-radius: 5px;
                margin: 10px 0;
                font-family: monospace;
                font-size: 12px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">🔐 发票识别系统</div>
                <h2>密码重置请求</h2>
            </div>
            
            <p>你好！</p>
            <p>我们收到了你的密码重置请求。点击下面的按钮来重置你的密码：</p>
            
            <div class="reset-container">
                <p>点击下面的按钮来重置你的密码：</p>
                <div style="text-align: center; margin: 20px 0;">
                    <a href="${resetUrl}" style="background-color: white; color: #667eea; text-decoration: none; font-weight: bold; padding: 15px 30px; border-radius: 8px; display: inline-block; border: 2px solid white; font-size: 16px;">🔐 重置密码</a>
                </div>
                <p>此链接30分钟内有效</p>
            </div>
            
            <div class="info">
                <p><strong>⚠️ 重要提醒：</strong></p>
                <ul>
                    <li>此重置链接仅可使用一次</li>
                    <li>链接有效期为30分钟</li>
                    <li>如果按钮无法点击，请复制下面的链接到浏览器地址栏</li>
                </ul>
                <div class="url-fallback">${resetUrl}</div>
            </div>
            
            <div class="warning">
                <p><strong>🛡️ 安全提醒：</strong></p>
                <p>如果你没有请求重置密码，请忽略此邮件。你的账户仍然安全，无需采取任何行动。</p>
            </div>
            
            <div class="footer">
                <p>此邮件由系统自动发送，请勿回复</p>
                <p>© ${new Date().getFullYear()} 发票识别系统</p>
            </div>
        </div>
    </body>
    </html>
  `
}

// 生成密码重置邮件纯文本版本
function generatePasswordResetEmailText(resetUrl: string): string {
  return `
发票识别系统 - 密码重置

你好！

我们收到了你的密码重置请求。

请在30分钟内点击以下链接重置你的密码：
${resetUrl}

重要提醒：
- 此重置链接仅可使用一次
- 链接有效期为30分钟
- 如果你没有请求重置密码，请忽略此邮件

安全提醒：
如果你没有请求重置密码，请忽略此邮件。你的账户仍然安全，无需采取任何行动。

此邮件由系统自动发送，请勿回复。

© ${new Date().getFullYear()} 发票识别系统
  `
}

// 测试邮件配置
export async function testEmailConfig(smtpConfig: SMTPConfig | null = null): Promise<boolean> {
  try {
    const transporter = createTransporter(smtpConfig)
    
    // 验证SMTP连接
    await transporter.verify()
    
    logger.info('邮件配置测试成功', {
      smtp: smtpConfig ? '用户SMTP' : '系统SMTP'
    })
    
    return true
    
  } catch (error: any) {
    logger.error('邮件配置测试失败:', {
      error: error.message,
      smtp: smtpConfig ? '用户SMTP' : '系统SMTP'
    })
    
    return false
  }
}

// 发送系统通知邮件
export async function sendSystemNotification(email: string, subject: string, content: string, customSmtp: SMTPConfig | null = null): Promise<MailInfo> {
  try {
    const transporter = createTransporter(customSmtp)
    const fromName = customSmtp?.fromName || config.smtp.fromName
    const fromEmail = customSmtp?.user || config.smtp.user
    
    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: email,
      subject: `发票识别系统 - ${subject}`,
      html: generateSystemNotificationHtml(subject, content),
      text: content
    }
    
    const info = await transporter.sendMail(mailOptions)
    
    logger.info('系统通知邮件发送成功', {
      email,
      subject,
      messageId: info.messageId
    })
    
    return info
    
  } catch (error: any) {
    logger.error('发送系统通知邮件失败:', {
      email,
      subject,
      error: error.message
    })
    
    throw new Error(`系统通知邮件发送失败: ${error.message}`)
  }
}

// 生成系统通知邮件HTML模板
function generateSystemNotificationHtml(subject: string, content: string): string {
  return `
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
        <style>
            body {
                font-family: 'Microsoft YaHei', Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f5f5f5;
            }
            .container {
                background-color: white;
                border-radius: 10px;
                padding: 30px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
                text-align: center;
                margin-bottom: 30px;
                border-bottom: 2px solid #667eea;
                padding-bottom: 20px;
            }
            .logo {
                font-size: 24px;
                font-weight: bold;
                color: #667eea;
                margin-bottom: 10px;
            }
            .content {
                margin: 20px 0;
                white-space: pre-line;
            }
            .footer {
                text-align: center;
                margin-top: 30px;
                color: #666;
                font-size: 14px;
                border-top: 1px solid #eee;
                padding-top: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">📄 发票识别系统</div>
                <h2>${subject}</h2>
            </div>
            
            <div class="content">
                ${content}
            </div>
            
            <div class="footer">
                <p>此邮件由系统自动发送，请勿回复</p>
                <p>© ${new Date().getFullYear()} 发票识别系统</p>
            </div>
        </div>
    </body>
    </html>
  `
}