import type { Site } from './types.ts'

const positioning = 'Full-stack engineer building reliable web apps and LLM-powered systems.'

export const site: Site = {
  name: 'Ben Schulzke',
  positioning,
  intro:
    'I’m a full-stack engineer at Beast Code, working on a browser-based platform for tracking complex real-world systems. I build most of my code through AI agents now; I own the design, the definition of done, and the proof that it works, and the projects below show what that looks like in practice.',
  allProjectsLabel: 'All projects →',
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
        'Case studies: a real-time shared game timer, a long-running LLM agent service on a fixed budget, an acting portfolio site, a 2023 Connect 4 game moved to Vite and TypeScript behind tests that pinned its behaviour, and B-Bot, this site’s AI assistant.',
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
