import { about } from './about.ts'
import type { Resume } from './types.ts'

// Mirrors public/ben-schulzke-resume.pdf. Keep the two in step when either changes.
export const resume: Resume = {
  currentTitle: 'Software Engineer II',
  experience: [
    {
      title: 'Software Engineer II',
      organization: 'Beast Code',
      start: 'May 2026',
      end: 'Present',
      highlights: [
        'Developed a web application for efficiently filtering large data sets and for viewing, searching, and exporting technical documents.',
        'Supported quickly pivoting from an existing plugin architecture to an extension architecture with a centralized backend server.',
      ],
    },
    {
      title: 'Full-stack Developer',
      organization: 'Chief Architect Software',
      start: 'June 2024',
      end: 'May 2026',
      highlights: [
        'Developed web-based applications with RESTful APIs and strong database schemas in a CI/CD pipeline through self-hosted GitLab.',
        'Migrated legacy code across eight servers to ensure consistency across legacy systems and modern cloud-native services.',
      ],
    },
    {
      title: 'Software Architecture Intern',
      organization: 'Nu Skin',
      location: 'Provo, Utah',
      start: 'May 2023',
      end: 'August 2023',
      highlights: [
        'Modeled 900+ software assets, 363 business capabilities, 4,835 people and 932 organizations to visualize Nu Skin’s cloud ecosystem and enable more informed architectural decisions.',
        'Crafted Gremlin queries to produce metrics from graphs with 10,000+ nodes and edges.',
      ],
    },
    {
      title: 'Full-stack Developer',
      organization: 'Gadzoom',
      location: 'Lehi, Utah',
      start: 'May 2021',
      end: 'May 2023',
      highlights: [
        'Developed 50+ simple and reusable TypeScript web components and 8 distinct views in two months, producing responsive and accessible apps for a distributed service delivering SaaS products.',
        'Implemented and maintained high-quality software solutions used by construction contractors.',
      ],
    },
  ],
  education: [about.education],
  skills: [
    'React',
    'Vue.js',
    'Node.js',
    'MongoDB',
    'SQL',
    'TypeScript',
    'JavaScript',
    'C#',
    'CSS/HTML',
  ],
  pdfPath: '/ben-schulzke-resume.pdf',
}
