import { todo } from './todo.ts'
import type { Site } from './types.ts'

const positioning = 'Full-stack engineer building reliable web apps and LLM-powered systems.'

export const site: Site = {
  name: 'Ben Schulzke',
  positioning,
  intro: todo('Ben: two-sentence intro for the home page'),
  baseUrl: 'https://dev.benschulzke.com',
  email: 'dev@benschulzke.com',
  github: 'https://github.com/bschulzke',
  linkedin: 'https://www.linkedin.com/in/bschulzke',
  actingSite: { label: 'Also: acting →', href: 'https://benschulzke.com' },
  nav: [
    { label: 'Projects', to: '/projects' },
    { label: 'About', to: '/about' },
    { label: 'Resume', to: '/resume' },
    { label: 'Contact', to: '/contact' },
  ],
  pages: {
    home: {
      title: 'Ben Schulzke — Full-stack engineer',
      description: positioning,
    },
    projects: {
      title: 'Projects — Ben Schulzke',
      description:
        'Case studies: a real-time shared game timer, a long-running LLM agent service on a fixed budget, an acting portfolio site, and a Connect 4 game AI.',
    },
    about: {
      title: 'About — Ben Schulzke',
      description:
        'About Ben Schulzke, a full-stack engineer with a B.S. in Computer Science from BYU (2024).',
    },
    resume: {
      title: 'Resume — Ben Schulzke',
      description: `Resume of Ben Schulzke. ${positioning}`,
    },
    bbot: {
      title: 'How B-Bot works — Ben Schulzke',
      description:
        "How B-Bot, the AI assistant on this site, answers only from the site's own content and is protected against abuse and runaway cost.",
    },
    contact: {
      title: 'Contact — Ben Schulzke',
      description: 'How to contact Ben Schulzke.',
    },
    notFound: {
      title: 'Page not found — Ben Schulzke',
      description: 'This page does not exist.',
    },
  },
}
