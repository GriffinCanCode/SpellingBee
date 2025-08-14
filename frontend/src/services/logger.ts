/**
 * Core logging service for the Spelling Bee application
 */
import { 
  LogLevel, 
  type LogEntry, 
  type LoggerConfig, 
  LOG_COLORS, 
  LOG_LEVEL_NAMES 
} from '@/types/logging'

class Logger {
  private config: LoggerConfig
  private static instance: Logger
  private subscribers: Array<(entry: LogEntry) => void> = []

  constructor(config?: Partial<LoggerConfig>) {
    this.config = {
      maxEntries: 1000,
      persistLogs: true,
      consoleOutput: true,
      minLevel: LogLevel.DEBUG,
      ...config
    }
  }

  static getInstance(config?: Partial<LoggerConfig>): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger(config)
    }
    return Logger.instance
  }

  /**
   * Subscribe to log entries
   */
  subscribe(callback: (entry: LogEntry) => void): () => void {
    this.subscribers.push(callback)
    
    // Return unsubscribe function
    return () => {
      const index = this.subscribers.indexOf(callback)
      if (index > -1) {
        this.subscribers.splice(index, 1)
      }
    }
  }

  /**
   * Create a log entry
   */
  private createLogEntry(
    level: LogLevel,
    message: string,
    context?: string,
    details?: any,
    stack?: string,
    duration?: number
  ): LogEntry {
    return {
      id: this.generateId(),
      timestamp: new Date(),
      level,
      message,
      context,
      details,
      stack,
      duration
    }
  }

  /**
   * Generate unique ID for log entry
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Log a message with specified level
   */
  private log(
    level: LogLevel,
    message: string,
    context?: string,
    details?: any,
    duration?: number
  ): LogEntry {
    // Check if level meets minimum threshold
    if (level < this.config.minLevel) {
      return this.createLogEntry(level, message, context, details, undefined, duration)
    }

    const stack = level >= LogLevel.ERROR ? new Error().stack : undefined
    const entry = this.createLogEntry(level, message, context, details, stack, duration)

    // Output to console if enabled
    if (this.config.consoleOutput) {
      this.consoleOutput(entry)
    }

    // Notify subscribers
    this.subscribers.forEach(callback => callback(entry))

    return entry
  }

  /**
   * Output to browser console with styling
   */
  private consoleOutput(entry: LogEntry): void {
    const colors = LOG_COLORS[entry.level]
    const levelName = LOG_LEVEL_NAMES[entry.level]
    const timestamp = entry.timestamp.toISOString()
    const contextStr = entry.context ? ` [${entry.context}]` : ''
    
    const style = `
      color: ${colors.text};
      background-color: ${colors.bg};
      padding: 2px 6px;
      border-radius: 3px;
      font-weight: bold;
    `

    const messageStyle = `color: ${colors.text};`
    
    // Choose appropriate console method
    const consoleMethod = this.getConsoleMethod(entry.level)
    
    if (entry.details) {
      consoleMethod(
        `%c${levelName}%c ${timestamp}${contextStr}: ${entry.message}`,
        style,
        messageStyle,
        entry.details
      )
    } else {
      consoleMethod(
        `%c${levelName}%c ${timestamp}${contextStr}: ${entry.message}`,
        style,
        messageStyle
      )
    }

    // Show stack trace for errors
    if (entry.stack && entry.level >= LogLevel.ERROR) {
      console.groupCollapsed('Stack trace:')
      console.log(entry.stack)
      console.groupEnd()
    }

    // Show duration for performance logs
    if (entry.duration !== undefined) {
      console.log(`⏱️ Duration: ${entry.duration}ms`)
    }
  }

  /**
   * Get appropriate console method for log level
   */
  private getConsoleMethod(level: LogLevel): typeof console.log {
    switch (level) {
      case LogLevel.DEBUG:
        return console.debug
      case LogLevel.INFO:
        return console.info
      case LogLevel.WARN:
        return console.warn
      case LogLevel.ERROR:
      case LogLevel.CRITICAL:
        return console.error
      default:
        return console.log
    }
  }

  // Public logging methods

  /**
   * Log debug message
   */
  debug(message: string, context?: string, details?: any): LogEntry {
    return this.log(LogLevel.DEBUG, message, context, details)
  }

  /**
   * Log info message
   */
  info(message: string, context?: string, details?: any): LogEntry {
    return this.log(LogLevel.INFO, message, context, details)
  }

  /**
   * Log warning message
   */
  warn(message: string, context?: string, details?: any): LogEntry {
    return this.log(LogLevel.WARN, message, context, details)
  }

  /**
   * Log error message
   */
  error(message: string, context?: string, details?: any): LogEntry {
    return this.log(LogLevel.ERROR, message, context, details)
  }

  /**
   * Log critical error message
   */
  critical(message: string, context?: string, details?: any): LogEntry {
    return this.log(LogLevel.CRITICAL, message, context, details)
  }

  /**
   * Log with explicit level
   */
  logWithLevel(level: LogLevel, message: string, context?: string, details?: any): LogEntry {
    return this.log(level, message, context, details)
  }

  /**
   * Performance logging - start timer
   */
  startTimer(label: string, context?: string): () => void {
    const startTime = performance.now()
    this.debug(`⏱️ Timer started: ${label}`, context)

    return () => {
      const duration = Math.round(performance.now() - startTime)
      this.info(`⏱️ Timer finished: ${label}`, context, { duration })
    }
  }

  /**
   * Log API request
   */
  apiRequest(method: string, url: string, context?: string): LogEntry {
    return this.info(`🚀 API Request: ${method.toUpperCase()} ${url}`, context, {
      type: 'api_request',
      method,
      url
    })
  }

  /**
   * Log API response
   */
  apiResponse(status: number, url: string, duration?: number, context?: string): LogEntry {
    const level = status >= 400 ? LogLevel.ERROR : LogLevel.INFO
    const emoji = status >= 400 ? '❌' : '✅'
    return this.log(level, `${emoji} API Response: ${status} ${url}`, context, {
      type: 'api_response',
      status,
      url,
      duration
    }, duration)
  }

  /**
   * Log user action
   */
  userAction(action: string, context?: string, details?: any): LogEntry {
    return this.info(`👤 User Action: ${action}`, context, {
      type: 'user_action',
      action,
      ...details
    })
  }

  /**
   * Log component lifecycle
   */
  componentLifecycle(component: string, event: 'mounted' | 'unmounted' | 'updated', context?: string): LogEntry {
    return this.debug(`🔧 Component ${event}: ${component}`, context, {
      type: 'component_lifecycle',
      component,
      event
    })
  }

  /**
   * Update logger configuration
   */
  updateConfig(newConfig: Partial<LoggerConfig>): void {
    this.config = { ...this.config, ...newConfig }
  }

  /**
   * Get current configuration
   */
  getConfig(): LoggerConfig {
    return { ...this.config }
  }

  /**
   * Clear all log entries (if using memory storage)
   */
  clear(): void {
    // This will be handled by the store
    this.subscribers.forEach(callback => {
      // Send a special clear signal
      callback({
        id: 'CLEAR',
        timestamp: new Date(),
        level: LogLevel.INFO,
        message: 'Logs cleared'
      })
    })
  }
}

// Create default logger instance
export const logger = Logger.getInstance()

// Export class for custom instances
export { Logger }
