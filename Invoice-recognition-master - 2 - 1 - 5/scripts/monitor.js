#!/usr/bin/env node
/**
 * 系统监控脚本 - 持续监控系统状态
 */

import axios from 'axios'
import { spawn } from 'child_process'

class SystemMonitor {
  constructor(interval = 30000) { // 默认30秒检查一次
    this.interval = interval
    this.isRunning = false
    this.services = [
      { name: '认证服务', url: 'http://localhost:5003/health', port: 5003 },
      { name: '主应用服务', url: 'http://localhost:5002/health', port: 5002 }
    ]
  }

  async checkService(service) {
    try {
      const response = await axios.get(service.url, { timeout: 5000 })
      return {
        name: service.name,
        status: 'online',
        responseTime: response.headers['x-response-time'] || 'N/A',
        timestamp: new Date().toLocaleString('zh-CN')
      }
    } catch (error) {
      return {
        name: service.name,
        status: 'offline',
        error: error.message,
        timestamp: new Date().toLocaleString('zh-CN')
      }
    }
  }

  async runHealthCheck() {
    console.log('🔄 运行完整健康检查...')
    return new Promise((resolve) => {
      const healthCheck = spawn('npm', ['run', 'health'], { 
        stdio: 'pipe',
        shell: true 
      })
      
      let output = ''
      healthCheck.stdout.on('data', (data) => {
        output += data.toString()
      })
      
      healthCheck.on('close', (code) => {
        if (code === 0) {
          console.log('✅ 健康检查完成')
        } else {
          console.log('❌ 健康检查失败')
        }
        resolve(code === 0)
      })
    })
  }

  async monitor() {
    console.log(`🔍 开始监控系统状态 (每${this.interval/1000}秒检查一次)`)
    console.log('按 Ctrl+C 停止监控\n')

    while (this.isRunning) {
      const timestamp = new Date().toLocaleString('zh-CN')
      console.log(`[${timestamp}] 检查服务状态...`)

      let allServicesOnline = true

      for (const service of this.services) {
        const result = await this.checkService(service)
        
        if (result.status === 'online') {
          console.log(`  ✅ ${result.name}: 在线`)
        } else {
          console.log(`  ❌ ${result.name}: 离线 - ${result.error}`)
          allServicesOnline = false
        }
      }

      if (allServicesOnline) {
        console.log('  🎉 所有服务运行正常\n')
      } else {
        console.log('  ⚠️ 发现服务异常，建议检查\n')
      }

      // 等待下次检查
      await new Promise(resolve => setTimeout(resolve, this.interval))
    }
  }

  start() {
    this.isRunning = true
    
    // 处理退出信号
    process.on('SIGINT', () => {
      console.log('\n🛑 停止监控...')
      this.stop()
    })

    process.on('SIGTERM', () => {
      console.log('\n🛑 停止监控...')
      this.stop()
    })

    return this.monitor()
  }

  stop() {
    this.isRunning = false
    console.log('👋 监控已停止')
    process.exit(0)
  }

  async quickCheck() {
    console.log('⚡ 快速服务检查...\n')
    
    for (const service of this.services) {
      const result = await this.checkService(service)
      
      if (result.status === 'online') {
        console.log(`✅ ${result.name}: 在线 (${result.timestamp})`)
      } else {
        console.log(`❌ ${result.name}: 离线 - ${result.error} (${result.timestamp})`)
      }
    }
    
    console.log('\n💡 提示: 使用 npm run monitor 开始持续监控')
  }
}

// 命令行参数处理
const args = process.argv.slice(2)
const command = args[0]

const monitor = new SystemMonitor()

switch (command) {
  case 'start':
    monitor.start()
    break
  case 'check':
    monitor.quickCheck()
    break
  case 'health':
    monitor.runHealthCheck()
    break
  default:
    console.log('📊 系统监控工具')
    console.log('\n使用方法:')
    console.log('  node scripts/monitor.js start   - 开始持续监控')
    console.log('  node scripts/monitor.js check   - 快速检查服务状态')
    console.log('  node scripts/monitor.js health  - 运行完整健康检查')
    console.log('\n或使用 npm 脚本:')
    console.log('  npm run monitor        - 开始持续监控')
    console.log('  npm run monitor:check  - 快速检查')
    break
}