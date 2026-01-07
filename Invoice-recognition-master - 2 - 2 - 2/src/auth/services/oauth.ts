import { OAuth2Client } from 'google-auth-library'
import appleSignin from 'apple-signin-auth'
import type { PrismaClient } from '@prisma/client'
import { config } from '../../config/index.js'
import { logger } from '../../config/logger.js'

// OAuth用户信息接口
interface OAuthUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
  provider: 'google' | 'apple';
}

// JWT生成函数类型
type JWTGenerator = (payload: any) => string;

// Google OAuth客户端
const googleClient = new OAuth2Client(
  config.oauth.google.clientId,
  config.oauth.google.clientSecret
)

/**
 * 验证Google ID Token
 * @param idToken - Google ID Token
 * @returns 用户信息
 */
export async function verifyGoogleToken(idToken: string): Promise<OAuthUser> {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.oauth.google.clientId
    })
    
    const payload = ticket.getPayload()
    if (!payload) {
      throw new Error('无效的Google token payload')
    }
    
    return {
      id: payload.sub!,
      email: payload.email!,
      name: payload.name || '用户',
      picture: payload.picture,
      emailVerified: payload.email_verified || false,
      provider: 'google'
    }
  } catch (error: any) {
    logger.error('Google token验证失败:', error)
    throw new Error('无效的Google token')
  }
}

/**
 * 验证Apple ID Token
 * @param idToken - Apple ID Token
 * @param userInfo - 可选的用户信息（Apple登录时可能提供）
 * @returns 用户信息
 */
export async function verifyAppleToken(
  idToken: string, 
  userInfo?: { name?: { firstName?: string; lastName?: string } }
): Promise<OAuthUser> {
  try {
    const appleIdTokenClaims = await appleSignin.verifyIdToken(idToken, {
      audience: config.oauth.apple.clientId,
      ignoreExpiration: false
    })
    
    // 构建用户名称
    let userName = '用户'
    if (userInfo?.name) {
      const { firstName, lastName } = userInfo.name
      userName = [firstName, lastName].filter(Boolean).join(' ') || '用户'
    }
    
    return {
      id: appleIdTokenClaims.sub,
      email: appleIdTokenClaims.email,
      name: userName,
      emailVerified: appleIdTokenClaims.email_verified === 'true',
      provider: 'apple'
    }
  } catch (error: any) {
    logger.error('Apple token验证失败:', error)
    throw new Error('无效的Apple token')
  }
}

/**
 * 处理OAuth登录
 * @param oauthUser - OAuth用户信息
 * @param prisma - Prisma客户端
 * @param generateJWT - JWT生成函数
 * @returns 用户信息和token
 */
export async function handleOAuthLogin(
  oauthUser: OAuthUser, 
  prisma: PrismaClient, 
  generateJWT: JWTGenerator
) {
  try {
    // 查找或创建用户
    let user = await prisma.user.findUnique({
      where: { email: oauthUser.email }
    })
    
    if (!user) {
      // 创建新用户
      user = await prisma.user.create({
        data: {
          email: oauthUser.email,
          name: oauthUser.name,
          isActive: true,
          // OAuth用户不需要密码
          password: null,
          // 保存OAuth相关信息
          googleId: oauthUser.provider === 'google' ? oauthUser.id : null,
          appleId: oauthUser.provider === 'apple' ? oauthUser.id : null,
          avatar: oauthUser.picture,
          provider: oauthUser.provider
        }
      })
      
      logger.info('OAuth新用户注册:', { 
        email: user.email, 
        provider: oauthUser.provider,
        userId: user.id
      })
    } else {
      // 更新用户信息
      const updateData: any = {
        name: oauthUser.name || user.name,
        isActive: true,
        provider: oauthUser.provider
      }
      
      // 更新对应的OAuth ID
      if (oauthUser.provider === 'google') {
        updateData.googleId = oauthUser.id
      } else if (oauthUser.provider === 'apple') {
        updateData.appleId = oauthUser.id
      }
      
      // 更新头像（如果有）
      if (oauthUser.picture) {
        updateData.avatar = oauthUser.picture
      }
      
      user = await prisma.user.update({
        where: { id: user.id },
        data: updateData
      })
      
      logger.info('OAuth用户登录:', { 
        email: user.email, 
        provider: oauthUser.provider,
        userId: user.id
      })
    }
    
    // 生成JWT token
    const token = generateJWT({
      userId: user.id,
      email: user.email,
      name: user.name,
      provider: oauthUser.provider
    })
    
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        isActive: user.isActive,
        avatar: user.avatar,
        provider: user.provider
      },
      token,
      provider: oauthUser.provider
    }
    
  } catch (error: any) {
    logger.error('OAuth登录处理失败:', error)
    throw new Error('登录处理失败')
  }
}