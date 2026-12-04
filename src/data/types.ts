import type { Pending } from './todo.ts'

export interface Link {
  label: string
  href: string
}

export interface PageMeta {
  /** Full document title, e.g. "About — Ben Schulzke". */
  title: string
  description: string
}

export type PageKey = 'home' | 'projects' | 'about' | 'resume' | 'contact' | 'notFound'

export interface NavItem {
  label: string
  to: string
}

export interface Site {
  name: string
  /** Hero line and default meta description. */
  positioning: string
  /** Two-sentence intro on the home page. */
  intro: Pending<string>
  /** Home page link to /projects, shown when some project isn't featured there. */
  allProjectsLabel: string
  /** Canonical origin, no trailing slash. */
  baseUrl: string
  email: Pending<string>
  github: Pending<string>
  linkedin: Pending<string>
  actingSite: Link
  nav: NavItem[]
  pages: Record<PageKey, PageMeta>
}

export interface Education {
  school: string
  degree: string
  year: number
  /** Extra lines shown on the resume page only, e.g. GPA. */
  notes?: string[]
}

export interface About {
  bio: Pending<string[]>
  /** Shown after the bio: one main link, then smaller secondary links. */
  nextSteps: {
    primary: Link
    secondary: Link[]
  }
  education: Education
  /** One line on acting as a differentiator (presenting, communication). */
  acting: Pending<string>
}

export interface Experience {
  title: string
  organization: string
  location?: string
  start: string
  end: string
  highlights: string[]
}

export interface Resume {
  currentTitle: Pending<string>
  experience: Pending<Experience[]>
  education: Education[]
  skills: Pending<string[]>
  /** Path of the downloadable PDF under public/, e.g. "/ben-schulzke-resume.pdf". */
  pdfPath: Pending<string>
}

/** A pinned location in a public GitHub repository. Renders as a permalink. */
export interface SourceRef {
  /** "owner/name", e.g. "bschulzke/timer-server". */
  repo: string
  /** Full 40-character commit SHA, so the link never drifts. */
  sha: string
  path: string
  /** Inclusive line range, e.g. [223, 233]. */
  lines?: [number, number]
  /** A private repository: label the source but never link to it. */
  private?: boolean
}

/**
 * Rich content for deep dives. Text supports inline `code` written with
 * backticks and nothing else, so content never becomes raw HTML.
 */
export type Block =
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[] }
  | {
      type: 'code'
      lang: string
      code: string
      caption: string
      source?: SourceRef
      /**
       * Source line numbers edited in the excerpt (e.g. to remove a private name).
       * check:sources skips them; the caption says the excerpt was edited.
       */
      redacted?: number[]
    }
  | { type: 'figure'; src: string; alt: string; caption: string; width: number; height: number }
  | {
      /**
       * A short screen recording under public/videos/: muted, with controls,
       * looping while on screen (see LoopingVideo.vue). The caption says what
       * it shows, so the page reads fully without playing it.
       */
      type: 'video'
      src: string
      /** A still from the clip, shown before it plays (preload="metadata" alone shows a blank box in some browsers). */
      poster: string
      caption: string
      width: number
      height: number
    }

export interface Story {
  title: string
  summary: string
  source?: SourceRef
  /** Annotated code excerpts shown under the summary. */
  excerpts?: Block[]
}

export interface DeepDive extends Story {
  /** The full story (written in build step 2). */
  body: Pending<Block[]>
}

export interface Diagram {
  /** Path under public/, e.g. "/diagrams/loop-timer.svg". */
  src: string
  alt: string
  /** Longer text description, so the page reads fully without the image. */
  description: string
  width: number
  height: number
}

/** The commit that code facts on a page were checked against. */
export interface FactsAsOf {
  repo: string
  sha: string
  /** e.g. "December 2026". */
  checked: string
}

export interface HowIBuiltIt {
  delegated: string
  decided: string
  verified: string
  /** One place where an AI suggestion was wrong, and how it was caught. */
  aiWasWrong: Pending<string>
}

export interface Media {
  kind: 'image' | 'video' | 'embed'
  src: string
  /** Alt text for images, caption for video, accessible title for embeds. */
  description: string
  /** For embeds: a keyboard-accessible link to open the app full screen. */
  fullScreenHref?: string
  /** Shown under images, e.g. the date a screenshot was taken and photo credits. */
  caption?: string
  /** Intrinsic size, so the page doesn't shift while images load. */
  width?: number
  height?: number
}

export interface ProjectStatus {
  /** Phrased relative to a fixed date so it never goes stale, e.g. "since June 2026". */
  text: string
  /** When Ben last confirmed the status, e.g. "December 2026". */
  asOf: Pending<string>
}

export interface Project {
  slug: string
  name: string
  featured: boolean
  /**
   * False keeps a draft off the site entirely: no card, page, sitemap entry or
   * B-Bot knowledge. Data checks still cover it.
   */
  published: boolean
  /** Names the system property, not the category. */
  headline: string
  /** Two or three sentences. Also the page's meta description. */
  summary: string
  /** Optional single sentence on why the project exists. */
  motivation?: string
  /** Optional short list under the summary, for a page that must explain itself up top. */
  howItWorks?: string[]
  status?: ProjectStatus
  stack: string[]
  role: Pending<string>
  /** Key facts and numbers, each from Ben or from the code. */
  facts: string[]
  /** Omitted when the page has no screenshot, video or embed (diagrams carry the visual). */
  media?: Pending<Media>
  diagrams?: Diagram[]
  factsAsOf?: FactsAsOf
  deepDive: Pending<DeepDive>
  stories: Story[]
  features: Story[]
  howIBuiltIt: Pending<HowIBuiltIt>
  weaknesses: Pending<string[]>
  links: Pending<Link>[]
}

export interface BBot {
  /** 'live' shows the chat launcher and the B-Bot project page; 'planned' hides both. */
  status: 'planned' | 'live'
  /** Always-visible label next to the chat. */
  label: string
  /** How B-Bot answers; shown at the top of its project page. */
  grounding: string[]
  privacy: string
  /** Per-conversation caps, shared by the chat UI and the Worker. */
  limits: {
    maxQuestionChars: number
    maxTurns: number
    /** Longest history (questions and replies) one request may carry, in characters. */
    maxHistoryChars: number
  }
  /** Cloudflare Turnstile site key (public by design; the secret is a Worker secret). */
  turnstileSiteKey: Pending<string>
}
