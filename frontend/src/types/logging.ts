/**
 * Logging system types and interfaces
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  CRITICAL = 4
}

export interface LogEntry {
  id: string
  timestamp: Date
  level: LogLevel
  message: string
  context?: string // Component/module context
  details?: any // Additional structured data
  stack?: string // For errors
  duration?: number // For performance logging
}

export interface LogFilter {
  levels: LogLevel[]
  context?: string
  searchTerm?: string
  startDate?: Date
  endDate?: Date
}

export interface LoggerConfig {
  maxEntries: number
  persistLogs: boolean
  consoleOutput: boolean
  minLevel: LogLevel
}

export interface LogMetrics {
  totalLogs: number
  errorCount: number
  warningCount: number
  infoCount: number
  debugCount: number
  criticalCount: number
  averageLogsPerHour: number
}

export type LogSortField = 'timestamp' | 'level' | 'context' | 'message'
export type LogSortDirection = 'asc' | 'desc'

export interface LogSort {
  field: LogSortField
  direction: LogSortDirection
}

// Color scheme for log levels
export const LOG_COLORS = {
  [LogLevel.DEBUG]: {
    text: '#6b7280',
    bg: '#f9fafb',
    border: '#e5e7eb',
    badge: '#374151'
  },
  [LogLevel.INFO]: {
    text: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    badge: '#1d4ed8'
  },
  [LogLevel.WARN]: {
    text: '#d97706',
    bg: '#fffbeb',
    border: '#fed7aa',
    badge: '#b45309'
  },
  [LogLevel.ERROR]: {
    text: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    badge: '#b91c1c'
  },
  [LogLevel.CRITICAL]: {
    text: '#991b1b',
    bg: '#fef2f2',
    border: '#f87171',
    badge: '#7f1d1d'
  }
} as const

// Level names for display
export const LOG_LEVEL_NAMES = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.ERROR]: 'ERROR',
  [LogLevel.CRITICAL]: 'CRITICAL'
} as const

// Level icons
export const LOG_LEVEL_ICONS = {
  [LogLevel.DEBUG]: '🐛',
  [LogLevel.INFO]: 'ℹ️',
  [LogLevel.WARN]: '⚠️',
  [LogLevel.ERROR]: '❌',
  [LogLevel.CRITICAL]: '🚨'
} as const
