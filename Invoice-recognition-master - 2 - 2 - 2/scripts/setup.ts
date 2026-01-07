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
function checkNodeVersion(): void {
  const nodeVersion = process.version
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0])
  
  console.log(`📋 Node.js版本: ${nodeVersion}`)
  
  if (majorVersion < 16) {
    console.error('❌ 需要Node.js 16或更高版本')
    process.exit(1)
  }
  
  console.log('✅ Node.js版本检查通过')
}

// 检查必要的依赖
function checkDependencies(): void {
  console.log('📦 检查依赖...')
  
  try {
    execSync('npm list --depth=0', { cwd: rootDir, stdio: 'pipe' })
    console.log('✅ 依赖检查通过')
  } catch (error) {
    console.log('⚠️  依赖不完整，正在安装...')
    execSync('npm install', { cwd: rootDir, stdio: 'inherit' })
    console.log('✅ 依赖安装完成')
  }
}

// 创建必要的目录
function createDirectories(): void {
  console.log('📁 创建必要目录...')
  
  const directories = [
    'uploads',
    'temp',
    'logs',
    'public/uploads'
  ]
  
  directories.forEach(dir => {
    const fullPath = path.join(rootDir, dir)
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true })
      console.log(`✅ 创建目录: ${dir}`)
    }
  })
}

// 检查环境变量文件
function checkEnvFile(): void {
  console.log('🔧 检查环境配置...')
  
  const envPath = path.join(rootDir, '.env')
  const envExamplePath = path.join(rootDir, '.env.example')
  
  if (!fs.existsSync(envPath)) {
    if (fs.existsSync(envExamplePath)) {
      fs.copyFileSync(envExamplePath, envPath)
      console.log('✅ 已从.env.example创建.env文件')
      console.log('⚠️  请编辑.env文件配置必要的环境变量')
    } else {
      console.log('⚠️  未找到.env.example文件，请手动创建.env文件')
    }
  } else {
    console.log('✅ .env文件已存在')
  }
}

// 初始化数据库
function initDatabase(): void {
  console.log('🗄️  初始化数据库...')
  
  try {
    // 生成Prisma客户端
    execSync('npx prisma generate', { cwd: rootDir, stdio: 'inherit' })
    console.log('✅ Prisma客户端生成完成')
    
    // 推送数据库架构
    execSync('npx prisma db push', { cwd: rootDir, stdio: 'inherit' })
    console.log('✅ 数据库架构推送完成')
    
  } catch (error: any) {
    console.error('❌ 数据库初始化失败:', error.message)
    console.log('💡 请检查数据库连接配置')
  }
}

// 主函数
async function main(): Promise<void> {
  try {
    checkNodeVersion()
    checkDependencies()
    createDirectories()
    checkEnvFile()
    initDatabase()
    
    console.log('\n🎉 设置完成！')
    console.log('📝 接下来的步骤:')
    console.log('   1. 编辑.env文件配置环境变量')
    console.log('   2. 运行 npm run dev 启动开发服务器')
    console.log('   3. 访问 http://localhost:3000 开始使用')
    
  } catch (error: any) {
    console.error('❌ 设置失败:', error.message)
    process.exit(1)
  }
}

// 运行主函数
main()