#!/usr/bin/env tsx

/**
 * 前端TypeScript构建脚本
 */

import { execSync } from 'child_process'
import { existsSync, mkdirSync } from 'fs'
import { logger } from '../src/config/logger.js'

async function buildFrontend() {
  try {
    logger.info('🔨 开始构建前端TypeScript...')
    
    // 确保输出目录存在
    const outputDir = 'public/js'
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true })
      logger.info(`📁 创建输出目录: ${outputDir}`)
    }
    
    // 编译TypeScript
    const tscCommand = `npx tsc src/frontend/auth.ts --outDir public/js --target ES2020 --module ES2020 --moduleResolution node --strict --esModuleInterop --skipLibCheck`
    
    logger.info('⚙️ 执行TypeScript编译...')
    execSync(tscCommand, { stdio: 'inherit' })
    
    logger.info('✅ 前端TypeScript构建完成')
    logger.info(`📄 输出文件: ${outputDir}/auth.js`)
    
  } catch (error: any) {
    logger.error('❌ 前端构建失败:', error.message)
    process.exit(1)
  }
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  buildFrontend()
    .then(() => {
      console.log('构建完成')
      process.exit(0)
    })
    .catch((error) => {
      console.error('构建失败:', error)
      process.exit(1)
    })
}

export { buildFrontend }