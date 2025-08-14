<template>
  <div class="error-boundary">
    <div v-if="hasError" class="card bg-error/20 border-error max-w-md mx-auto">
      <div class="text-center">
        <div class="text-4xl mb-4">⚠️</div>
        <h3 class="text-xl font-bold text-error mb-2">Oops! Something went wrong</h3>
        <p class="text-bee-brown/80 mb-4">
          {{ errorMessage || 'An unexpected error occurred. Please try again.' }}
        </p>
        
        <div class="flex justify-center space-x-4">
          <button
            @click="retry"
            class="btn-primary"
            :disabled="retrying"
          >
            <span v-if="retrying" class="mr-2">⏳</span>
            {{ retrying ? 'Retrying...' : 'Try Again' }}
          </button>
          
          <button
            @click="goHome"
            class="btn-secondary"
          >
            🏠 Go Home
          </button>
        </div>
        
        <!-- Show detailed error in development -->
        <details v-if="isDevelopment && errorDetails" class="mt-4 text-left">
          <summary class="cursor-pointer text-sm text-bee-brown/60 hover:text-bee-brown">
            Technical Details
          </summary>
          <pre class="mt-2 p-2 bg-bee-brown/10 rounded text-xs overflow-auto">{{ errorDetails }}</pre>
        </details>
      </div>
    </div>
    
    <slot v-else />
  </div>
</template>

<script setup lang="ts">
import { ref, onErrorCaptured, computed } from 'vue'
import { useRouter } from 'vue-router'

interface Props {
  fallbackMessage?: string
  showRetry?: boolean
  onRetry?: () => Promise<void> | void
}

const props = withDefaults(defineProps<Props>(), {
  fallbackMessage: 'Something went wrong. Please try again.',
  showRetry: true,
  onRetry: undefined
})

const emit = defineEmits<{
  error: [error: Error]
  retry: []
}>()

const router = useRouter()

const hasError = ref(false)
const errorMessage = ref('')
const errorDetails = ref('')
const retrying = ref(false)

const isDevelopment = computed(() => {
  return import.meta.env.DEV
})

// Handle Vue errors
onErrorCaptured((error: Error, instance, info) => {
  console.error('Error caught by boundary:', error, info)
  
  hasError.value = true
  errorMessage.value = error.message || props.fallbackMessage
  errorDetails.value = `${error.stack}\n\nComponent Info: ${info}`
  
  emit('error', error)
  return false // Prevent error from propagating
})

// Handle promise rejections and other errors
const handleError = (error: Error | string) => {
  console.error('Handled error:', error)
  
  hasError.value = true
  errorMessage.value = typeof error === 'string' ? error : error.message || props.fallbackMessage
  errorDetails.value = typeof error === 'string' ? error : error.stack || ''
  
  emit('error', typeof error === 'string' ? new Error(error) : error)
}

const retry = async () => {
  retrying.value = true
  
  try {
    if (props.onRetry) {
      await props.onRetry()
    }
    
    // Reset error state
    hasError.value = false
    errorMessage.value = ''
    errorDetails.value = ''
    
    emit('retry')
  } catch (error) {
    console.error('Retry failed:', error)
    // Keep error state if retry fails
  } finally {
    retrying.value = false
  }
}

const goHome = () => {
  hasError.value = false
  router.push('/')
}

// Expose methods for parent components
defineExpose({
  handleError,
  retry,
  clearError: () => {
    hasError.value = false
    errorMessage.value = ''
    errorDetails.value = ''
  }
})
</script>

<style scoped>
.error-boundary {
  min-height: inherit;
}
</style>
