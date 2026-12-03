import { ViteSSG } from 'vite-ssg'

import App from './App.vue'
import { routes } from './router'
import './styles/base.css'
// Tokens load after the page styles, so they can add a few rules of their own.
import './styles/tokens.css'

// vite-ssg prerenders every route at build time and hydrates on the client.
export const createApp = ViteSSG(App, {
  routes,
  base: import.meta.env.BASE_URL,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash }
    return { top: 0 }
  },
})
