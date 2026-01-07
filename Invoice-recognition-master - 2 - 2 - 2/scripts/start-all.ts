#!/usr/bin/env node
/**
 * 启动所有服务的脚本
 */

import { spawn, ChildProcess } from 'child_process'
import { createRequire } from 'module'
import dotenv from 'dotenv'
import net from 'net'

// 加载环境变量
dotenv.config()

const require = createRequire(import.meta.url)
const packageJson = require('../package.json')

// 从环境变量获取端口
const AUTH_PORT = process.env.AUTH_PORT || 5003
const MAIN_PORT = process.env.MAIN_PORT || 8080

console.log('🚀 启动发票识别系统')
console.log('='.repeat(50))
console.log(`📦 版本: ${packageJson.version}`)
console.log('📋 将启动以下服务:')
console.log(`   • 认证服务: http://localhost:${AUTH_PORT}`)
console.log(`   • 发票处理服务: http://localhost:${MAIN_PORT}`)
console.log('='.repeat(50))

// 检查端口是否被占用
async function checkPort(port: number | string): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer()
    
    server.listen(Number(port), () => {
      server.once('close', () => resolve(true))
      server.close()
    })
    
    server.on('error', () => resolve(false))
  })
}

// 启动服务
function startService(name: string, command: string, args: string[], options: any = {}): ChildProcess {
  console.log(`🚀 启动${name}...`)
  
  const process = spawn(command, args, {
    stdio: 'inherit',
    shell: true,
    ...options
  })
  
  process.on('error', (error: Error) => {
    console.error(`❌ ${name}启动失败:`, error.message)
  })
  
  process.on('exit', (code: number | null) => {
    if (code !== 0) {
      console.error(`❌ ${name}异常退出，退出码: ${code}`)
    }
  })
  
  return process
}

// 优雅关闭
function gracefulShutdown(processes: ChildProcess[]): void {
  console.log('\n🛑 正在关闭所有服务...')
  
  processes.forEach(proc => {
    if (proc && !proc.killed) {
      proc.kill('SIGTERM')
    }
  })
  
  setTimeout(() => {
    processes.forEach(proc => {
      if (proc && !proc.killed) {
        proc.kill('SIGKILL')
      }
    })
    process.exit(0)
  }, 5000)
}

async function main(): Promise<void> {
  // 检查端口可用性
  const authPortAvailable = await checkPort(AUTH_PORT)
  const mainPortAvailable = await checkPort(MAIN_PORT)
  
  if (!authPortAvailable) {
    console.error(`❌ 端口 ${AUTH_PORT} 已被占用，请关闭占用该端口的程序`)
    process.exit(1)
  }
  
  if (!mainPortAvailable) {
    console.error(`❌ 端口 ${MAIN_PORT} 已被占用，请关闭占用该端口的程序`)
    process.exit(1)
  }
  
  console.log('✅ 端口检查通过')
  
  // 启动服务
  const processes: ChildProcess[] = []
  
  try {
    // 启动认证服务
    const authProcess = startService(
      '认证服务',
      'npm',
      ['run', 'auth:dev']
    )
    processes.push(authProcess)
    
    // 等待认证服务启动
    console.log('⏳ 等待认证服务启动...')
    await new Promise(resolve => setTimeout(resolve, 3000))
    
    // 启动主应用服务
    const mainProcess = startService(
      '主应用服务',
      'npm',
      ['run', 'dev']
    )
    processes.push(mainProcess)
    
    // 等待主应用启动
    console.log('⏳ 等待主应用服务启动...')
    await new Promise(resolve => setTimeout(resolve, 3000))
    
    console.log('\n' + '='.repeat(50))
    console.log('✅ 所有服务启动完成!')
    console.log(`🌐 请访问: http://localhost:${MAIN_PORT}`)
    console.log(`🔑 登录页面: http://localhost:${MAIN_PORT}/login`)
    console.log(`📡 认证API: http://localhost:${AUTH_PORT}`)
    console.log(`🏥 健康检查: http://localhost:${MAIN_PORT}/health`)
    console.log('\n按 Ctrl+C 停止所有服务...')
    console.log('='.repeat(50))
    
    // 监听退出信号
    process.on('SIGINT', () => gracefulShutdown(processes))
    process.on('SIGTERM', () => gracefulShutdown(processes))
    
    // 保持进程运行
    await new Promise<void>(() => {})
    
  } catch (error: any) {
    console.error('❌ 启动服务时出错:', error.message)
    gracefulShutdown(processes)
    process.exit(1)
  }
}

main()