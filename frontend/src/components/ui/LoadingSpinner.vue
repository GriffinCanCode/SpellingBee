<template>
  <div class="flex items-center justify-center" :class="containerClass">
    <div class="relative">
      <!-- Spinner -->
      <div
        class="animate-spin rounded-full border-4 border-solid border-bee-orange/30 border-t-bee-orange"
        :class="sizeClass"
      ></div>
      
      <!-- Bee icon in center -->
      <div
        class="absolute inset-0 flex items-center justify-center text-bee-orange"
        :class="iconSizeClass"
      >
        🐝
      </div>
    </div>
    
    <!-- Loading message -->
    <div v-if="message" class="ml-4 text-bee-brown font-medium">
      {{ message }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  size?: 'small' | 'medium' | 'large'
  message?: string
  inline?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  size: 'medium',
  message: '',
  inline: false
})

const sizeClass = computed(() => {
  switch (props.size) {
    case 'small':
      return 'w-6 h-6'
    case 'large':
      return 'w-16 h-16'
    default:
      return 'w-10 h-10'
  }
})

const iconSizeClass = computed(() => {
  switch (props.size) {
    case 'small':
      return 'text-xs'
    case 'large':
      return 'text-2xl'
    default:
      return 'text-lg'
  }
})

const containerClass = computed(() => {
  return props.inline ? '' : 'py-8'
})
</script>

<style scoped>
/* Component-specific styles */
</style>
