import type { RouteRecordRaw } from 'vue-router'

import AboutView from '@/views/AboutView.vue'
import BBotView from '@/views/BBotView.vue'
import CaseStudyView from '@/views/CaseStudyView.vue'
import ContactView from '@/views/ContactView.vue'
import HomeView from '@/views/HomeView.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import ProjectsView from '@/views/ProjectsView.vue'
import ResumeView from '@/views/ResumeView.vue'

import { notFoundPath } from './paths.ts'

// vite-ssg creates the router (with web history on the client and memory
// history while prerendering), so this module exports only the route records.
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/projects', name: 'projects', component: ProjectsView },
  { path: '/projects/:slug', name: 'project', component: CaseStudyView, props: true },
  { path: '/about', name: 'about', component: AboutView },
  { path: '/resume', name: 'resume', component: ResumeView },
  { path: '/b-bot', name: 'bbot', component: BBotView },
  { path: '/contact', name: 'contact', component: ContactView },
  { path: notFoundPath, name: 'not-found-page', component: NotFoundView },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView },
]
