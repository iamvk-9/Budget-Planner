// src/main.js
import { createApp } from 'vue'
import './style.css' // standard vite css
import App from './App.vue'
import router from './router' // Import router

createApp(App)
  .use(router) // Use router
  .mount('#app')