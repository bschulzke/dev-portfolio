import { todo } from './todo.ts'
import type { About } from './types.ts'

export const about: About = {
  bio: todo('Ben: short bio'),
  education: {
    school: 'Brigham Young University (BYU)',
    degree: 'B.S. Computer Science, emphasis in software engineering',
    year: 2024,
    notes: ['GPA 3.84'],
  },
  acting: todo('Ben: one line on acting as a differentiator (presenting, communication)'),
}
