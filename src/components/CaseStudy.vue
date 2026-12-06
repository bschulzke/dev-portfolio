<script setup lang="ts">
import { computed } from 'vue'

import { usePageMeta } from '@/composables/usePageMeta'
import { filled, filledItems } from '@/data/todo'
import type { Project } from '@/data/types'

import BlockRenderer from './BlockRenderer.vue'
import InlineText from './InlineText.vue'
import SourceLink from './SourceLink.vue'

const props = defineProps<{ project: Project }>()

usePageMeta(() => ({
  title: `${props.project.name} — Ben Schulzke`,
  description: props.project.summary,
}))

// Placeholders resolve to undefined here, so the template never sees them.
const role = computed(() => filled(props.project.role))
const statusLine = computed(() => {
  const status = props.project.status
  if (!status) return undefined
  const asOf = filled(status.asOf)
  return asOf ? `${status.text} (last confirmed ${asOf}).` : `${status.text}.`
})
const media = computed(() => filled(props.project.media))
const deepDive = computed(() => filled(props.project.deepDive))
const deepDiveBody = computed(() => filled(deepDive.value?.body) ?? [])
const howIBuiltIt = computed(() => filled(props.project.howIBuiltIt))
const aiWasWrong = computed(() => filled(howIBuiltIt.value?.aiWasWrong))
const weaknesses = computed(() => filled(props.project.weaknesses) ?? [])
const links = computed(() => filledItems(props.project.links))
// A live site is linked at the top too, not only under Links at the end.
const liveSite = computed(() => {
  const link = links.value.find((l) => l.label === 'Live site')
  return link && { label: link.label, href: link.href, host: new URL(link.href).host }
})
</script>

<template>
  <article class="case-study">
    <header class="case-study__header">
      <p class="eyebrow">{{ project.name }}</p>
      <h1>{{ project.headline }}</h1>
      <p class="lede">{{ project.summary }}</p>
      <p v-if="project.motivation">{{ project.motivation }}</p>
      <p v-if="statusLine">{{ statusLine }}</p>
      <p v-if="liveSite">
        {{ liveSite.label }}: <a :href="liveSite.href">{{ liveSite.host }}</a>
      </p>
    </header>

    <section v-if="project.howItWorks?.length" aria-labelledby="how-it-works-title">
      <h2 id="how-it-works-title">How it works</h2>
      <ul>
        <li v-for="item in project.howItWorks" :key="item"><InlineText :text="item" /></li>
      </ul>
    </section>

    <section aria-labelledby="stack-title">
      <h2 id="stack-title">Stack and role</h2>
      <ul class="inline-list tag-list">
        <li v-for="item in project.stack" :key="item">{{ item }}</li>
      </ul>
      <p v-if="role">{{ role }}</p>
    </section>

    <figure v-if="media">
      <template v-if="media.kind === 'image'">
        <img
          :src="media.src"
          :alt="media.description"
          :width="media.width"
          :height="media.height"
        />
        <figcaption v-if="media.caption"><InlineText :text="media.caption" /></figcaption>
      </template>
      <template v-else-if="media.kind === 'video'">
        <video :src="media.src" controls preload="metadata"></video>
        <figcaption>{{ media.description }}</figcaption>
      </template>
      <template v-else>
        <iframe
          class="case-study__embed"
          :src="media.src"
          :title="media.description"
          sandbox="allow-scripts"
          loading="lazy"
        ></iframe>
        <figcaption v-if="media.fullScreenHref">
          <a :href="media.fullScreenHref">Open full screen</a>
        </figcaption>
      </template>
    </figure>

    <figure v-for="diagram in project.diagrams ?? []" :key="diagram.src" class="diagram">
      <img :src="diagram.src" :alt="diagram.alt" :width="diagram.width" :height="diagram.height" />
      <figcaption><InlineText :text="diagram.description" /></figcaption>
    </figure>

    <section v-if="deepDive" aria-labelledby="deep-dive-title">
      <h2 id="deep-dive-title">{{ deepDive.title }}</h2>
      <p><InlineText :text="deepDive.summary" /></p>
      <BlockRenderer :blocks="deepDiveBody" />
    </section>

    <section v-if="project.facts.length || project.stories.length" aria-labelledby="details-title">
      <h2 id="details-title">Details</h2>
      <ul v-if="project.facts.length">
        <li v-for="fact in project.facts" :key="fact"><InlineText :text="fact" /></li>
      </ul>
      <template v-for="story in project.stories" :key="story.title">
        <h3>{{ story.title }}</h3>
        <p><InlineText :text="story.summary" /></p>
        <p v-if="story.source"><SourceLink :source="story.source" /></p>
        <BlockRenderer v-if="story.excerpts" :blocks="story.excerpts" />
      </template>
    </section>

    <section v-if="project.features.length" aria-labelledby="features-title">
      <h2 id="features-title">Features</h2>
      <template v-for="feature in project.features" :key="feature.title">
        <h3>{{ feature.title }}</h3>
        <p><InlineText :text="feature.summary" /></p>
        <p v-if="feature.source"><SourceLink :source="feature.source" /></p>
        <BlockRenderer v-if="feature.excerpts" :blocks="feature.excerpts" />
      </template>
    </section>

    <section v-if="howIBuiltIt" aria-labelledby="how-title">
      <h2 id="how-title">How I built it</h2>
      <dl>
        <dt>Delegated</dt>
        <dd><InlineText :text="howIBuiltIt.delegated" /></dd>
        <dt>Decided</dt>
        <dd><InlineText :text="howIBuiltIt.decided" /></dd>
        <dt>Verified</dt>
        <dd><InlineText :text="howIBuiltIt.verified" /></dd>
        <template v-if="aiWasWrong">
          <dt>Where the AI was wrong</dt>
          <dd><InlineText :text="aiWasWrong" /></dd>
        </template>
      </dl>
    </section>

    <section v-if="weaknesses.length" aria-labelledby="weaknesses-title">
      <h2 id="weaknesses-title">Weaknesses and what I’d do differently</h2>
      <ul>
        <li v-for="weakness in weaknesses" :key="weakness"><InlineText :text="weakness" /></li>
      </ul>
    </section>

    <section v-if="links.length" aria-labelledby="links-title">
      <h2 id="links-title">Links</h2>
      <ul class="inline-list">
        <li v-for="link in links" :key="link.href">
          <a :href="link.href">{{ link.label }}</a>
        </li>
      </ul>
      <p v-if="project.factsAsOf" class="facts-as-of">
        Code facts on this page were checked against commit
        <a :href="`https://github.com/${project.factsAsOf.repo}/tree/${project.factsAsOf.sha}`"
          ><code>{{ project.factsAsOf.sha.slice(0, 7) }}</code></a
        >
        ({{ project.factsAsOf.checked }}).
      </p>
    </section>
  </article>
</template>
