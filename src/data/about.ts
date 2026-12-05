import { site } from './site.ts'
import { filled } from './todo.ts'
import type { About, Link } from './types.ts'

const email = filled(site.email)

export const about: About = {
  // From Ben, December 2026. Keep in step with the resume (Beast Code, Gadzoom).
  bio: [
    'I’ve always been drawn to systems of rules. As a kid I designed magic systems and tabletop RPGs, and when my brother handed me a Kotlin game library in college, my first program was a four-dimensional puzzle game. I still design games; the timer project on this site was built for one of mine.',
    'I’m a full-stack engineer at Beast Code, a defense technology company. I work on Beast Core, a browser-based platform that helps teams keep track of complex real-world systems from design through sustainment. I started in a legacy codebase at Gadzoom while still in school, and getting up to speed in unfamiliar code became my strength: three months into my job at Beast Code, I was moved to a second team because of it.',
    'I build most of my code through AI agents now. I own the design, the definition of done, and the proof that it works, and I don’t trust a change, mine or an agent’s, until I’ve seen it run where it matters.',
    'I live in Carson City, Nevada, with my wife and our two cats.',
  ],
  nextSteps: {
    primary: { label: 'See how this plays out: The Clearing →', href: '/projects/the-clearing' },
    secondary: [
      { label: 'Resume', href: '/resume' },
      ...(email ? [{ label: 'Email', href: `mailto:${email}` } satisfies Link] : []),
    ],
  },
  education: {
    school: 'Brigham Young University (BYU)',
    degree: 'B.S. Computer Science, emphasis in software engineering',
    year: 2024,
    notes: ['GPA 3.84'],
  },
  acting:
    'Outside of software, I act, mostly Shakespeare. Learning roles taught me to memorize structure rather than sequence, which is also how I get up to speed in a new codebase.',
}
