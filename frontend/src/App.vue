<template>
  <div id="app" class="min-h-screen bg-gradient-to-br from-bee-yellow via-honey to-bee-orange">
    <!-- Connection Status Indicator -->
    <ConnectionStatus />
    
    <!-- Navigation -->
    <nav class="bg-white/20 backdrop-blur-sm border-b border-white/30 px-4 py-3">
      <div class="max-w-6xl mx-auto flex items-center justify-between">
        <router-link
          to="/"
          class="flex items-center space-x-2 text-2xl font-bold text-bee-brown hover:text-bee-orange transition-colors"
        >
          <span class="text-3xl">🐝</span>
          <span>Spelling Bee</span>
        </router-link>
        
        <div class="flex items-center space-x-4">
          <router-link
            to="/"
            class="px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors text-bee-brown font-medium"
            :class="{ 'bg-white/40': $route.name === 'Home' }"
          >
            Home
          </router-link>
          <router-link
            to="/game"
            class="px-4 py-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors text-bee-brown font-medium"
            :class="{ 'bg-white/40': $route.name === 'Game' }"
          >
            Play Game
          </router-link>
        </div>
      </div>
    </nav>

    <!-- Main Content with Error Boundary -->
    <main class="container mx-auto px-4 py-8">
      <ErrorBoundary
        fallback-message="Something went wrong with the application"
        @error="handleGlobalError"
      >
        <router-view />
      </ErrorBoundary>
    </main>

    <!-- Footer -->
    <footer class="mt-auto py-8 text-center text-bee-brown/70">
      <p>&copy; 2024 Spelling Bee - Practice your spelling skills with audio recognition</p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onErrorCaptured } from 'vue'
import { useRouter } from 'vue-router'
import ConnectionStatus from '@/components/ui/ConnectionStatus.vue'
import ErrorBoundary from '@/components/ui/ErrorBoundary.vue'
import { apiClient } from '@/services/apiClient'

const router = useRouter()

const handleGlobalError = (error: Error) => {
  console.error('Global application error:', error)
  
  // You can add global error reporting here
  // e.g., send to analytics service
}

// Global error handler for uncaught errors
onErrorCaptured((error: Error, instance, info) => {
  console.error('Uncaught error:', error, info)
  handleGlobalError(error)
  return false
})

onMounted(async () => {
  console.log('🐝 Spelling Bee app initialized')
  
  // Test initial connection to backend
  try {
    const isConnected = await apiClient.healthCheck()
    if (isConnected) {
      console.log('✅ Backend connection established')
    } else {
      console.warn('⚠️ Backend connection failed')
    }
  } catch (error) {
    console.error('❌ Failed to test backend connection:', error)
  }
})
</script>

<style scoped>
/* Component-specific styles if needed */
</style>
