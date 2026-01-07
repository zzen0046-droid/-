#!/usr/bin/env tsx

/**
 * OAuth 数据库迁移脚本
 * 为现有用户添加 OAuth 相关字段
 */

import { PrismaClient } from '@prisma/client'
import { logger } from '../src/config/logger.js'

const prisma = new PrismaClient()

async function migrateOAuthFields() {
  try {
    logger.info('开始 OAuth 字段迁移...')
    
    // 检查是否需要迁移
    const userCount = await prisma.user.count()
    logger.info(`发现 ${userCount} 个用户需要检查`)
    
    if (userCount === 0) {
      logger.info('没有用户需要迁移')
      return
    }
    
    // 为现有用户设置默认的 provider 字段
    const updateResult = await prisma.user.updateMany({
      where: {
        provider: null
      },
      data: {
        provider: 'email' // 现有用户默认为邮箱登录
      }
    })
    
    logger.info(`已更新 ${updateResult.count} 个用户的 provider 字段`)
    
    // 验证迁移结果
    const emailUsers = await prisma.user.count({
      where: { provider: 'email' }
    })
    
    const oauthUsers = await prisma.user.count({
      where: { 
        provider: {
          in: ['google', 'apple']
        }
      }
    })
    
    logger.info('迁移完成统计:')
    logger.info(`- 邮箱登录用户: ${emailUsers}`)
    logger.info(`- OAuth 登录用户: ${oauthUsers}`)
    logger.info(`- 总用户数: ${emailUsers + oauthUsers}`)
    
    logger.info('✅ OAuth 字段迁移完成')
    
  } catch (error) {
    logger.error('❌ OAuth 字段迁移失败:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateOAuthFields()
    .then(() => {
      console.log('迁移完成')
      process.exit(0)
    })
    .catch((error) => {
      console.error('迁移失败:', error)
      process.exit(1)
    })
}

export { migrateOAuthFields }