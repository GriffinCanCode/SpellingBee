import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'

import App from './App.vue'
import './style.css'
import { logger } from './services/logger'

// Import components for routing
import SpellingGame from './views/SpellingGame.vue'
import Home from './views/Home.vue'

const routes = [
  { path: '/', name: 'Home', component: Home },
  { path: '/game', name: 'Game', component: SpellingGame },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

const pinia = createPinia()
const app = createApp(App)

app.use(pinia)
app.use(router)

// Initialize logging
logger.info('🐝 Spelling Bee application starting', 'App', {
  environment: import.meta.env.MODE,
  version: '1.0.0',
  timestamp: new Date().toISOString()
})

// Global error handler
app.config.errorHandler = (error, instance, info) => {
  const errorMessage = error instanceof Error ? error.message : String(error)
  const errorStack = error instanceof Error ? error.stack : undefined
  
  logger.critical('Unhandled Vue error', 'App', {
    error: errorMessage,
    stack: errorStack,
    component: instance?.$options.name || 'Unknown',
    info
  })
  console.error('Vue error:', error)
}

// Global warning handler
app.config.warnHandler = (msg, instance, trace) => {
  logger.warn('Vue warning', 'App', {
    message: msg,
    component: instance?.$options.name || 'Unknown',
    trace
  })
}

app.mount('#app')

logger.info('🚀 Spelling Bee application mounted', 'App')
