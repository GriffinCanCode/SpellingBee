<template>
  <transition name="status-fade">
    <div
      v-show="showStatus"
      class="fixed top-4 right-4 z-50 px-4 py-2 rounded-lg shadow-lg"
      :class="statusClasses"
    >
      <div class="flex items-center space-x-2">
        <div class="flex-shrink-0">
          <div v-if="isConnecting" class="animate-spin">⏳</div>
          <div v-else-if="isConnected" class="text-success">✅</div>
          <div v-else class="text-error">❌</div>
        </div>
        
        <div class="text-sm font-medium">
          <div v-if="isConnecting">Connecting to server...</div>
          <div v-else-if="isConnected">Backend connected</div>
          <div v-else>Backend disconnected</div>
        </div>
        
        <button
          v-if="!isConnected && !isConnecting"
          @click="testConnection"
          class="ml-2 text-xs underline hover:no-underline"
        >
          Retry
        </button>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { apiClient } from '@/services/apiClient'

const isConnected = ref(false)
const isConnecting = ref(false)
const showStatus = ref(false)
let connectionInterval: number | null = null

const statusClasses = computed(() => {
  if (isConnecting.value) {
    return 'bg-honey/90 text-bee-brown border border-bee-orange/30'
  } else if (isConnected.value) {
    return 'bg-success/90 text-white border border-success'
  } else {
    return 'bg-error/90 text-white border border-error'
  }
})

const testConnection = async () => {
  isConnecting.value = true
  showStatus.value = true
  
  try {
    const connected = await apiClient.healthCheck()
    isConnected.value = connected
    
    // Auto-hide success status after 3 seconds
    if (connected) {
      setTimeout(() => {
        if (isConnected.value) {
          showStatus.value = false
        }
      }, 3000)
    }
  } catch (error) {
    console.error('Connection test failed:', error)
    isConnected.value = false
  } finally {
    isConnecting.value = false
  }
}

const startConnectionMonitoring = () => {
  // Initial connection test
  testConnection()
  
  // Set up periodic connection checks
  connectionInterval = window.setInterval(async () => {
    const wasConnected = isConnected.value
    const connected = await apiClient.healthCheck()
    
    if (wasConnected !== connected) {
      isConnected.value = connected
      showStatus.value = true
      
      // Auto-hide if reconnected
      if (connected) {
        setTimeout(() => {
          if (isConnected.value) {
            showStatus.value = false
          }
        }, 3000)
      }
    }
  }, 30000) // Check every 30 seconds
}

const stopConnectionMonitoring = () => {
  if (connectionInterval) {
    clearInterval(connectionInterval)
    connectionInterval = null
  }
}

onMounted(() => {
  startConnectionMonitoring()
})

onUnmounted(() => {
  stopConnectionMonitoring()
})

// Expose status for parent components
defineExpose({
  isConnected,
  isConnecting,
  testConnection
})
</script>

<style scoped>
.status-fade-enter-active,
.status-fade-leave-active {
  transition: all 0.3s ease;
}

.status-fade-enter-from,
.status-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
