<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import { resume } from '@/data/resume'
import { site } from '@/data/site'
import { filled } from '@/data/todo'

usePageMeta(site.pages.resume)

const currentTitle = filled(resume.currentTitle)
const experience = filled(resume.experience) ?? []
const skills = filled(resume.skills) ?? []
const pdfPath = filled(resume.pdfPath)
</script>

<template>
  <h1>Resume</h1>
  <p class="lede">
    {{ site.name }}<template v-if="currentTitle"> — {{ currentTitle }}</template>
  </p>
  <p>{{ site.positioning }}</p>
  <p v-if="pdfPath"><a :href="pdfPath" download>Download the resume (PDF)</a></p>

  <section v-if="experience.length" aria-labelledby="experience-title">
    <h2 id="experience-title">Experience</h2>
    <article v-for="job in experience" :key="`${job.organization}-${job.start}`">
      <h3>{{ job.title }}, {{ job.organization }}</h3>
      <p>
        {{ job.start }} – {{ job.end
        }}<template v-if="job.location"> · {{ job.location }}</template>
      </p>
      <ul>
        <li v-for="item in job.highlights" :key="item">{{ item }}</li>
      </ul>
    </article>
  </section>

  <section aria-labelledby="education-title">
    <h2 id="education-title">Education</h2>
    <template v-for="edu in resume.education" :key="edu.degree">
      <p>{{ edu.degree }}, {{ edu.school }}, {{ edu.year }}</p>
      <ul v-if="edu.notes?.length">
        <li v-for="note in edu.notes" :key="note">{{ note }}</li>
      </ul>
    </template>
  </section>

  <section v-if="skills.length" aria-labelledby="skills-title">
    <h2 id="skills-title">Skills</h2>
    <ul class="inline-list">
      <li v-for="skill in skills" :key="skill">{{ skill }}</li>
    </ul>
  </section>
</template>
