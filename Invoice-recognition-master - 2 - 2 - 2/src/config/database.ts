import { PrismaClient } from '@prisma/client'
import { logger } from './logger.js'

// 创建Prisma客户端实例
const prisma = new PrismaClient({
  log: [
    {
      emit: 'event',
      level: 'error',
    },
    {
      emit: 'event',
      level: 'warn',
    },
  ],
})

// 监听数据库事件
prisma.$on('error', (e) => {
  logger.error('数据库错误:', e)
})

prisma.$on('warn', (e) => {
  logger.warn('数据库警告:', e)
})

// 数据库连接测试
export async function testDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$connect()
    logger.info('✅ 数据库连接成功')
    return true
  } catch (error) {
    logger.error('❌ 数据库连接失败:', error)
    return false
  }
}

// 优雅关闭数据库连接
export async function closeDatabaseConnection(): Promise<void> {
  try {
    await prisma.$disconnect()
    logger.info('数据库连接已关闭')
  } catch (error) {
    logger.error('关闭数据库连接时出错:', error)
  }
}

export { prisma }
export default prisma