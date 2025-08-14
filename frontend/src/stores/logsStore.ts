/**
 * Pinia store for managing application logs
 */
import { defineStore } from 'pinia'
import { ref, computed, nextTick } from 'vue'
import {
  type LogEntry,
  LogLevel,
  type LogFilter,
  type LogSort,
  type LogSortField,
  type LogSortDirection,
  type LogMetrics,
  LOG_LEVEL_NAMES
} from '@/types/logging'
import { logger } from '@/services/logger'

export const useLogsStore = defineStore('logs', () => {
  // State
  const logs = ref<LogEntry[]>([])
  const maxEntries = ref(1000)
  const filter = ref<LogFilter>({
    levels: Object.values(LogLevel).filter(v => typeof v === 'number') as LogLevel[],
    searchTerm: '',
    context: undefined,
    startDate: undefined,
    endDate: undefined
  })
  const sort = ref<LogSort>({
    field: 'timestamp',
    direction: 'desc'
  })
  const isVisible = ref(false)
  const autoScroll = ref(true)
  const selectedLogId = ref<string | null>(null)

  // Computed
  const filteredLogs = computed(() => {
    let filtered = logs.value

    // Filter by levels
    filtered = filtered.filter(log => filter.value.levels.includes(log.level))

    // Filter by search term
    if (filter.value.searchTerm) {
      const searchLower = filter.value.searchTerm.toLowerCase()
      filtered = filtered.filter(log =>
        log.message.toLowerCase().includes(searchLower) ||
        log.context?.toLowerCase().includes(searchLower) ||
        JSON.stringify(log.details || {}).toLowerCase().includes(searchLower)
      )
    }

    // Filter by context
    if (filter.value.context) {
      filtered = filtered.filter(log => log.context === filter.value.context)
    }

    // Filter by date range
    if (filter.value.startDate) {
      filtered = filtered.filter(log => log.timestamp >= filter.value.startDate!)
    }
    if (filter.value.endDate) {
      filtered = filtered.filter(log => log.timestamp <= filter.value.endDate!)
    }

    // Sort logs
    filtered.sort((a, b) => {
      const { field, direction } = sort.value
      let comparison = 0

      switch (field) {
        case 'timestamp':
          comparison = a.timestamp.getTime() - b.timestamp.getTime()
          break
        case 'level':
          comparison = a.level - b.level
          break
        case 'context':
          comparison = (a.context || '').localeCompare(b.context || '')
          break
        case 'message':
          comparison = a.message.localeCompare(b.message)
          break
      }

      return direction === 'asc' ? comparison : -comparison
    })

    return filtered
  })

  const logMetrics = computed((): LogMetrics => {
    const now = Date.now()
    const hourAgo = now - (60 * 60 * 1000)
    const recentLogs = logs.value.filter(log => log.timestamp.getTime() >= hourAgo)

    const counts = logs.value.reduce((acc, log) => {
      switch (log.level) {
        case LogLevel.DEBUG:
          acc.debugCount++
          break
        case LogLevel.INFO:
          acc.infoCount++
          break
        case LogLevel.WARN:
          acc.warningCount++
          break
        case LogLevel.ERROR:
          acc.errorCount++
          break
        case LogLevel.CRITICAL:
          acc.criticalCount++
          break
      }
      return acc
    }, {
      debugCount: 0,
      infoCount: 0,
      warningCount: 0,
      errorCount: 0,
      criticalCount: 0
    })

    return {
      totalLogs: logs.value.length,
      ...counts,
      averageLogsPerHour: recentLogs.length
    }
  })

  const uniqueContexts = computed(() => {
    const contexts = new Set<string>()
    logs.value.forEach(log => {
      if (log.context) {
        contexts.add(log.context)
      }
    })
    return Array.from(contexts).sort()
  })

  const selectedLog = computed(() => {
    return selectedLogId.value ? logs.value.find(log => log.id === selectedLogId.value) : null
  })

  const hasErrors = computed(() => {
    return logs.value.some(log => log.level >= LogLevel.ERROR)
  })

  const recentErrorCount = computed(() => {
    const oneMinuteAgo = Date.now() - (60 * 1000)
    return logs.value.filter(log => 
      log.level >= LogLevel.ERROR && 
      log.timestamp.getTime() >= oneMinuteAgo
    ).length
  })

  // Actions
  const addLog = (entry: LogEntry) => {
    // Handle special clear signal
    if (entry.id === 'CLEAR') {
      clearLogs()
      return
    }

    logs.value.push(entry)

    // Maintain max entries limit
    if (logs.value.length > maxEntries.value) {
      logs.value.splice(0, logs.value.length - maxEntries.value)
    }

    // Auto-scroll to bottom if enabled
    if (autoScroll.value && isVisible.value) {
      nextTick(() => {
        scrollToBottom()
      })
    }

    // Persist logs if enabled
    persistLogs()
  }

  const clearLogs = () => {
    logs.value = []
    selectedLogId.value = null
    persistLogs()
  }

  const removeLog = (id: string) => {
    const index = logs.value.findIndex(log => log.id === id)
    if (index > -1) {
      logs.value.splice(index, 1)
      if (selectedLogId.value === id) {
        selectedLogId.value = null
      }
      persistLogs()
    }
  }

  const setFilter = (newFilter: Partial<LogFilter>) => {
    filter.value = { ...filter.value, ...newFilter }
  }

  const resetFilter = () => {
    filter.value = {
      levels: Object.values(LogLevel).filter(v => typeof v === 'number') as LogLevel[],
      searchTerm: '',
      context: undefined,
      startDate: undefined,
      endDate: undefined
    }
  }

  const setSort = (field: LogSortField, direction?: LogSortDirection) => {
    if (sort.value.field === field && !direction) {
      // Toggle direction if same field
      sort.value.direction = sort.value.direction === 'asc' ? 'desc' : 'asc'
    } else {
      sort.value = {
        field,
        direction: direction || 'desc'
      }
    }
  }

  const toggleVisibility = () => {
    isVisible.value = !isVisible.value
    if (isVisible.value && autoScroll.value) {
      nextTick(() => scrollToBottom())
    }
  }

  const setVisibility = (visible: boolean) => {
    isVisible.value = visible
    if (visible && autoScroll.value) {
      nextTick(() => scrollToBottom())
    }
  }

  const toggleAutoScroll = () => {
    autoScroll.value = !autoScroll.value
  }

  const selectLog = (id: string | null) => {
    selectedLogId.value = id
  }

  const setMaxEntries = (max: number) => {
    maxEntries.value = Math.max(10, Math.min(5000, max))
    
    // Trim logs if necessary
    if (logs.value.length > maxEntries.value) {
      const excess = logs.value.length - maxEntries.value
      logs.value.splice(0, excess)
      persistLogs()
    }
  }

  // Utility functions
  const scrollToBottom = () => {
    const logContainer = document.querySelector('.logs-container')
    if (logContainer) {
      logContainer.scrollTop = logContainer.scrollHeight
    }
  }

  const exportLogs = (format: 'json' | 'csv' | 'txt' = 'json') => {
    const logsToExport = filteredLogs.value

    let content = ''
    let mimeType = ''
    let extension = ''

    switch (format) {
      case 'json':
        content = JSON.stringify(logsToExport, null, 2)
        mimeType = 'application/json'
        extension = 'json'
        break
      case 'csv':
        const headers = ['Timestamp', 'Level', 'Context', 'Message', 'Details']
        const rows = logsToExport.map(log => [
          log.timestamp.toISOString(),
          LOG_LEVEL_NAMES[log.level],
          log.context || '',
          log.message,
          JSON.stringify(log.details || {})
        ])
        content = [headers, ...rows].map(row => 
          row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
        ).join('\n')
        mimeType = 'text/csv'
        extension = 'csv'
        break
      case 'txt':
        content = logsToExport.map(log => 
          `${log.timestamp.toISOString()} [${LOG_LEVEL_NAMES[log.level]}]${log.context ? ' [' + log.context + ']' : ''}: ${log.message}${log.details ? '\n  Details: ' + JSON.stringify(log.details, null, 2) : ''}`
        ).join('\n\n')
        mimeType = 'text/plain'
        extension = 'txt'
        break
    }

    // Create download
    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `spelling-bee-logs-${new Date().toISOString().split('T')[0]}.${extension}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // Persistence
  const persistLogs = () => {
    if (logger.getConfig().persistLogs) {
      try {
        const logsData = {
          logs: logs.value.slice(-maxEntries.value), // Only save recent logs
          timestamp: Date.now()
        }
        localStorage.setItem('spellingBeeLogs', JSON.stringify(logsData))
      } catch (error) {
        console.warn('Failed to persist logs:', error)
      }
    }
  }

  const loadPersistedLogs = () => {
    if (logger.getConfig().persistLogs) {
      try {
        const saved = localStorage.getItem('spellingBeeLogs')
        if (saved) {
          const data = JSON.parse(saved)
          const savedLogs = data.logs || []
          
          // Convert timestamp strings back to Date objects
          const restoredLogs = savedLogs.map((log: any) => ({
            ...log,
            timestamp: new Date(log.timestamp)
          }))
          
          logs.value = restoredLogs
        }
      } catch (error) {
        console.warn('Failed to load persisted logs:', error)
      }
    }
  }

  // Initialize store
  const initialize = () => {
    // Load persisted logs
    loadPersistedLogs()

    // Subscribe to logger
    logger.subscribe(addLog)

    // Log store initialization
    logger.info('Logs store initialized', 'LogsStore', {
      persistedLogsCount: logs.value.length,
      maxEntries: maxEntries.value
    })
  }

  // Auto-initialize
  initialize()

  return {
    // State
    logs,
    maxEntries,
    filter,
    sort,
    isVisible,
    autoScroll,
    selectedLogId,

    // Computed
    filteredLogs,
    logMetrics,
    uniqueContexts,
    selectedLog,
    hasErrors,
    recentErrorCount,

    // Actions
    addLog,
    clearLogs,
    removeLog,
    setFilter,
    resetFilter,
    setSort,
    toggleVisibility,
    setVisibility,
    toggleAutoScroll,
    selectLog,
    setMaxEntries,
    exportLogs,
    scrollToBottom,
    initialize
  }
})
