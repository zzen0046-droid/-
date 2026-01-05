#!/usr/bin/env node
/**
 * 项目设置脚本 - 初始化数据库和配置
 */

import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🚀 开始设置发票识别系统...')

// 检查Node.js版本
function checkNodeVersion() {
  const nodeVersion = process.version
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0])
  
  console.log(`📋 Node.js版本: ${nodeVersion}`)
  
  if (majorVersion < 16) {
    console.error('❌ 需要Node.js 16或更高版本')
    process.exit(1)
  }
  
  console.log('✅ Node.js版本检查通过')
}

// 创建必要的目录
function createDirectories() {
  console.log('📁 创建必要目录...')
  
  const dirs = [
    'uploads',
    'output',
    'temp',
    'logs',
    'public'
  ]
  
  dirs.forEach(dir => {
    const dirPath = path.join(rootDir, dir)
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true })
      console.log(`✅ 创建目录: ${dir}/`)
    } else {
      console.log(`✅ 目录已存在: ${dir}/`)
    }
    
    // 创建.gitkeep文件
    const gitkeepPath = path.join(dirPath, '.gitkeep')
    if (!fs.existsSync(gitkeepPath)) {
      fs.writeFileSync(gitkeepPath, '')
    }
  })
}

// 检查环境变量文件
function checkEnvFiles() {
  console.log('⚙️ 检查环境配置文件...')
  
  const envExample = path.join(rootDir, '.env.example')
  const envFile = path.join(rootDir, '.env')
  
  if (!fs.existsSync(envFile)) {
    if (fs.existsSync(envExample)) {
      fs.copyFileSync(envExample, envFile)
      console.log('✅ 创建 .env 文件')
      console.log('⚠️ 请编辑 .env 文件配置数据库连接和API密钥')
    } else {
      console.log('❌ 找不到 .env.example 文件')
    }
  } else {
    console.log('✅ .env 文件已存在')
  }
}

// 安装依赖
function installDependencies() {
  console.log('📦 安装项目依赖...')
  
  try {
    execSync('npm install', { 
      stdio: 'inherit',
      cwd: rootDir 
    })
    console.log('✅ 依赖安装完成')
  } catch (error) {
    console.error('❌ 依赖安装失败:', error.message)
    process.exit(1)
  }
}

// 生成Prisma客户端
function generatePrismaClient() {
  console.log('🗄️ 生成Prisma客户端...')
  
  try {
    execSync('npx prisma generate', { 
      stdio: 'inherit',
      cwd: rootDir 
    })
    console.log('✅ Prisma客户端生成完成')
  } catch (error) {
    console.error('❌ Prisma客户端生成失败:', error.message)
    console.log('💡 请确保已正确配置 DATABASE_URL')
  }
}

// 推送数据库结构
function pushDatabaseSchema() {
  console.log('🗄️ 推送数据库结构...')
  
  try {
    execSync('npx prisma db push', { 
      stdio: 'inherit',
      cwd: rootDir 
    })
    console.log('✅ 数据库结构推送完成')
  } catch (error) {
    console.error('❌ 数据库结构推送失败:', error.message)
    console.log('💡 请检查数据库连接配置')
  }
}

// 主函数
async function main() {
  try {
    checkNodeVersion()
    createDirectories()
    checkEnvFiles()
    installDependencies()
    generatePrismaClient()
    pushDatabaseSchema()
    
    console.log('\n🎉 项目设置完成!')
    console.log('📋 下一步:')
    console.log('   1. 编辑 .env 文件配置数据库和API密钥')
    console.log('   2. 运行 npm run start:all 启动服务')
    console.log('   3. 访问 http://localhost:5002')
    
  } catch (error) {
    console.error('❌ 设置过程中出错:', error.message)
    process.exit(1)
  }
}

main()