#!/usr/bin/env node
/**
 * 系统监控脚本
 */

import axios from 'axios'
import fs from 'fs'
import path from 'path'
import { performance } from 'perf_hooks'

// 类型定义
interface MonitorConfig {
  interval: number;
  services: ServiceConfig[];
  thresholds: {
    responseTime: number;
    errorRate: number;
  };
}

interface ServiceConfig {
  name: string;
  url: string;
  timeout: number;
}

interface ServiceStatus {
  name: string;
  status: 'online' | 'offline' | 'slow';
  responseTime: number;
  error?: string;
  timestamp: number;
}

interface MonitorStats {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  uptime: number;
}

class SystemMonitor {
  private config: MonitorConfig
  private stats: Map<string, MonitorStats> = new Map()
  private startTime: number = Date.now()
  private isRunning: boolean = false

  constructor() {
    this.config = {
      interval: 30000, // 30秒检查一次
      services: [
        { name: '认证服务', url: 'http://localhost:5003/health', timeout: 5000 },
        { name: '主应用服务', url: 'http://localhost:5002/health', timeout: 5000 }
      ],
      thresholds: {
        responseTime: 2000, // 2秒
        errorRate: 0.1 // 10%
      }
    }

    // 初始化统计数据
    this.config.services.forEach(service => {
      this.stats.set(service.name, {
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        averageResponseTime: 0,
        uptime: 0
      })
    })
  }

  async checkService(service: ServiceConfig): Promise<ServiceStatus> {
    const startTime = performance.now()
    
    try {
      const response = await axios.get(service.url, { 
        timeout: service.timeout,
        validateStatus: (status) => status < 500 // 只有5xx才算失败
      })
      
      const responseTime = performance.now() - startTime
      
      // 更新统计
      const stats = this.stats.get(service.name)!
      stats.totalRequests++
      stats.successfulRequests++
      stats.averageResponseTime = (stats.averageResponseTime * (stats.totalRequests - 1) + responseTime) / stats.totalRequests
      
      const status: ServiceStatus['status'] = responseTime > this.config.thresholds.responseTime ? 'slow' : 'online'
      
      return {
        name: service.name,
        status,
        responseTime: Math.round(responseTime),
        timestamp: Date.now()
      }
      
    } catch (error: any) {
      const responseTime = performance.now() - startTime
      
      // 更新统计
      const stats = this.stats.get(service.name)!
      stats.totalRequests++
      stats.failedRequests++
      
      return {
        name: service.name,
        status: 'offline',
        responseTime: Math.round(responseTime),
        error: error.message,
        timestamp: Date.now()
      }
    }
  }

  async checkAllServices(): Promise<ServiceStatus[]> {
    const promises = this.config.services.map(service => this.checkService(service))
    return Promise.all(promises)
  }

  calculateUptime(serviceName: string): number {
    const stats = this.stats.get(serviceName)!
    if (stats.totalRequests === 0) return 0
    return (stats.successfulRequests / stats.totalRequests) * 100
  }

  logStatus(statuses: ServiceStatus[]): void {
    const timestamp = new Date().toLocaleString('zh-CN')
    console.log(`\n[${timestamp}] 服务状态检查`)
    console.log('='.repeat(60))
    
    statuses.forEach(status => {
      const uptime = this.calculateUptime(status.name)
      const stats = this.stats.get(status.name)!
      
      let statusIcon = '✅'
      if (status.status === 'offline') statusIcon = '❌'
      else if (status.status === 'slow') statusIcon = '⚠️'
      
      console.log(`${statusIcon} ${status.name}:`)
      console.log(`   状态: ${status.status}`)
      console.log(`   响应时间: ${status.responseTime}ms`)
      console.log(`   可用性: ${uptime.toFixed(2)}%`)
      console.log(`   请求统计: ${stats.successfulRequests}/${stats.totalRequests}`)
      
      if (status.error) {
        console.log(`   错误: ${status.error}`)
      }
      
      console.log()
    })
  }

  async saveReport(): Promise<void> {
    const report = {
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
      services: Array.from(this.stats.entries()).map(([name, stats]) => ({
        name,
        ...stats,
        uptime: this.calculateUptime(name)
      }))
    }
    
    const reportPath = path.join(process.cwd(), 'monitor-report.json')
    
    try {
      await fs.promises.writeFile(reportPath, JSON.stringify(report, null, 2))
      console.log(`📊 监控报告已保存到: ${reportPath}`)
    } catch (error: any) {
      console.error(`保存报告失败: ${error.message}`)
    }
  }

  async sendAlert(status: ServiceStatus): Promise<void> {
    // 这里可以集成邮件、短信、Webhook等告警方式
    console.log(`🚨 告警: ${status.name} 服务异常`)
    console.log(`   状态: ${status.status}`)
    console.log(`   响应时间: ${status.responseTime}ms`)
    if (status.error) {
      console.log(`   错误: ${status.error}`)
    }
  }

  async checkAlerts(statuses: ServiceStatus[]): Promise<void> {
    for (const status of statuses) {
      const stats = this.stats.get(status.name)!
      const errorRate = stats.totalRequests > 0 ? stats.failedRequests / stats.totalRequests : 0
      
      // 检查是否需要告警
      if (status.status === 'offline' || 
          errorRate > this.config.thresholds.errorRate ||
          status.responseTime > this.config.thresholds.responseTime * 2) {
        await this.sendAlert(status)
      }
    }
  }

  printSummary(): void {
    const runTime = Date.now() - this.startTime
    const runTimeMinutes = Math.round(runTime / 60000)
    
    console.log('\n' + '='.repeat(60))
    console.log('📊 监控摘要')
    console.log('='.repeat(60))
    console.log(`⏱️ 运行时间: ${runTimeMinutes} 分钟`)
    
    this.config.services.forEach(service => {
      const stats = this.stats.get(service.name)!
      const uptime = this.calculateUptime(service.name)
      const errorRate = stats.totalRequests > 0 ? (stats.failedRequests / stats.totalRequests) * 100 : 0
      
      console.log(`\n📡 ${service.name}:`)
      console.log(`   总请求数: ${stats.totalRequests}`)
      console.log(`   成功率: ${uptime.toFixed(2)}%`)
      console.log(`   错误率: ${errorRate.toFixed(2)}%`)
      console.log(`   平均响应时间: ${Math.round(stats.averageResponseTime)}ms`)
    })
  }

  async start(): Promise<void> {
    console.log('🔍 启动系统监控...')
    console.log(`📋 监控间隔: ${this.config.interval / 1000}秒`)
    console.log(`📡 监控服务: ${this.config.services.map(s => s.name).join(', ')}`)
    console.log('按 Ctrl+C 停止监控...\n')
    
    this.isRunning = true
    
    while (this.isRunning) {
      try {
        const statuses = await this.checkAllServices()
        this.logStatus(statuses)
        await this.checkAlerts(statuses)
        
        // 每10次检查保存一次报告
        const totalChecks = Array.from(this.stats.values())[0]?.totalRequests || 0
        if (totalChecks > 0 && totalChecks % 10 === 0) {
          await this.saveReport()
        }
        
      } catch (error: any) {
        console.error('监控检查失败:', error.message)
      }
      
      // 等待下次检查
      await new Promise(resolve => setTimeout(resolve, this.config.interval))
    }
  }

  stop(): void {
    console.log('\n🛑 停止监控...')
    this.isRunning = false
    this.printSummary()
    this.saveReport()
  }
}

// 创建监控实例
const monitor = new SystemMonitor()

// 处理退出信号
process.on('SIGINT', () => {
  monitor.stop()
  process.exit(0)
})

process.on('SIGTERM', () => {
  monitor.stop()
  process.exit(0)
})

// 启动监控
monitor.start().catch((error: Error) => {
  console.error('❌ 监控启动失败:', error.message)
  process.exit(1)
})