import { todo } from './todo.ts'
import type { Project } from './types.ts'

// Facts come from CLAUDE.md (Ben) or from the code. Never estimate or round up.
// Narrative fields marked todo('step 2') are written in build step 2.

// Code facts on the timer page were checked against this commit of main.
const TIMER_REPO = 'bschulzke/timer-server'
const TIMER_SHA = 'bf250dd2b85f7a8bd5cbf1ed1fe35cbb393e7cbe'
const timerSource = (path: string, from: number, to: number) => ({
  repo: TIMER_REPO,
  sha: TIMER_SHA,
  path,
  lines: [from, to] as [number, number],
})

const timer: Project = {
  slug: 'loop-timer',
  name: 'Shenan-Again Loop Timer',
  featured: true,
  headline: 'A shared game clock that stays in sync on every device at the table',
  summary:
    'A shared, real-time game timer for a tabletop game: one small Node server and a single-page client. Every device connects over one WebSocket, games persist to disk so a restart doesn’t lose them, and idle games expire after 72 hours.',
  stack: ['Node.js', 'WebSockets', 'Docker', 'GitHub Actions', 'GHCR', 'Playwright (Python)'],
  role: 'Solo project.',
  facts: [
    'One Node server of 335 lines (`server.mjs`) plus a single-page client.',
    'Games persist to disk with an atomic write (temp file, then rename), so a server restart doesn’t lose them; idle games expire after 72 hours.',
    'Per-PR preview environments at <n>.preview.tinytabletops.com.',
  ],
  media: todo('Ben: short screen recording of two devices staying in sync'),
  diagrams: [
    {
      src: '/diagrams/loop-timer.svg',
      alt: 'Architecture: phones and tablets connect over WebSockets to one Node server, which saves games to a file on disk.',
      description:
        'Every device (the GM’s and each player’s) holds one WebSocket to a single Node server. The server owns the game state: it decides who may write the clock, applies Luck Dice changes, and broadcasts each new state to every device in the game. It saves games to a JSON file on disk, so a restart picks them back up.',
      width: 720,
      height: 300,
    },
  ],
  factsAsOf: { repo: TIMER_REPO, sha: TIMER_SHA, checked: 'December 2026' },
  deepDive: {
    title: 'Luck Dice: a lost update designed out',
    summary:
      'The Luck Dice count changes only through a delta operation, so simultaneous taps from several players all count and a clock write never undoes a spend.',
    body: [
      {
        type: 'p',
        text: 'Luck Dice are a shared counter: every device at the table shows the same count, starting at 20 each loop, and anyone can tap − to spend a die or + to put one back. Two kinds of writes touch the same game, though. The device holding the clock sends the whole game state with each `write` (start, pause, skip), while any device can change the dice at any moment.',
      },
      {
        type: 'p',
        text: 'If the count were just another field in that state, each write would carry whatever count its sender last saw. Two players tapping at the same moment would both send 19, and one spend would vanish. A clock write sent a moment after a spend would quietly put the spent die back. That is the classic lost update: the last writer wins, and nobody sees the earlier write disappear.',
      },
      {
        type: 'p',
        text: 'So the count never travels as a value. It changes only through a separate `luck` operation that carries a delta, and the server applies each delta to its own current count:',
      },
      {
        type: 'code',
        lang: 'js',
        caption: 'The server applies each tap as a delta, clamped to 0–20.',
        source: timerSource('server.mjs', 223, 233),
        code: `case 'luck': {
  const g = games.get(code);
  if (!g) return bad('not_found');
  const delta = Math.round(+m.delta);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 20) return bad();
  if (!g.game.luck) return bad('failed_precondition');
  g.game = { ...g.game, dice: Math.min(20, Math.max(0, g.game.dice + delta)), updatedAt: Date.now() };
  g.touched = Date.now(); saveSoon();
  reply(ws, rid, { ok: true });
  return broadcastGame(code, null);
}`,
      },
      {
        type: 'p',
        text: 'A clock write ignores whatever count it carries and keeps the server’s, unless the loop or the game has changed, which is the only time the count resets:',
      },
      {
        type: 'code',
        lang: 'js',
        caption: 'A clock write can’t undo a spend.',
        source: timerSource('server.mjs', 206, 208),
        code: `// Luck Dice change only through 'luck', so a clock write keeps the current count.
// A new loop or a new game starts again from 20.
next.dice = cur && cur.game.loop === next.loop && cur.game.gid === next.gid ? cur.game.dice : 20;`,
      },
      {
        type: 'p',
        text: 'The client has the mirror-image problem. Each tap shows immediately and sends its own `+1` or `−1`, but a count broadcast by the server can arrive while this device still has taps on their way, and showing it would make the number jump back. So the client counts its unanswered taps and ignores server counts until they reach zero. If a tap is refused, it falls back to the server’s last count.',
      },
      {
        type: 'code',
        lang: 'js',
        caption: 'Client: show taps at once, hold back stale server counts, undo refused taps.',
        source: timerSource('public/index.html', 1776, 1787),
        code: `function luckChange(delta){
  if (!luckOn() || !canWrite()) return;
  var next = Math.min(20, Math.max(0, S.dice + delta));
  if (next === S.dice) return;
  S.dice = next;
  if (!net.code) { saveLocal(); renderLuck(); return; }
  LD.pend++; renderLuck();
  net.t.luck(net.code, delta).then(function(){ LD.pend--; }, function(e){
    LD.pend--; writeFailed(e);
    if (!LD.pend && LD.srv != null) { S.dice = LD.srv; renderLuck(); }    // undo what didn't go through
  });
}`,
      },
      {
        type: 'p',
        text: 'The behaviour is pinned down at two levels. The protocol tests check that spends add up, that a clock write in the same loop keeps the count, that the count never drops below 0 and that a new loop starts again from 20. The end-to-end test opens the game in two real browsers and has both players tap − four times, alternating with no pause between taps; it passes only if all eight spends count on both screens.',
      },
      {
        type: 'code',
        lang: 'python',
        caption: 'End-to-end: two browsers tapping at once.',
        source: timerSource('e2e_luck.py', 50, 53),
        code: `# Both tap fast at the same moment: every tap should count.
for _ in range(4): pl.click('[data-luck=spend]'); gm.click('[data-luck=spend]')
pl.wait_for_timeout(800)
check(count(pl) == 10 and count(gm) == 10, 'fast taps from two players all add up (18 - 8 = 10)')`,
      },
      {
        type: 'p',
        text: 'The delta operation was part of the counter from its first commit, so this lost update never reached players.',
      },
    ],
  },
  stories: [
    {
      title: 'Real-time sync',
      summary:
        'A server-authoritative GM role with a takeover rule: a player can take the clock only after the GM has been gone 25 seconds, and the original GM can always reclaim it. Devices sync to the server’s clock, so a phone with a wrong clock still counts correctly. Each browser tab gets its own device identity using browser locks.',
      source: timerSource('server.mjs', 132, 142),
    },
    {
      title: 'Defensive input handling',
      summary:
        'Every field is validated, messages over 8 KB are refused, and each connection gets a token bucket of about 20 messages a second with bursts of 40; past that, the server closes the connection.',
      source: timerSource('server.mjs', 257, 262),
    },
    {
      title: 'Deployment security',
      summary:
        'Images are built on GitHub Actions, pushed to GHCR and deployed by digest. The production SSH key lives in a GitHub environment only main can use. On the droplet, each SSH key is locked to a forced command (timer-live accepts only live; timer-preview refuses it), so a merge can’t change the deploy script.',
    },
    {
      title: 'Testing',
      summary:
        'Protocol tests (`test.mjs`) drive the server over real WebSockets, and end-to-end tests written with Playwright for Python drive two real browsers at once.',
    },
  ],
  features: [],
  // From Ben (interview, December 2026); commit references checked against the repo.
  howIBuiltIt: {
    delegated:
      'I directed an AI coding agent (Claude) to design and write the code, one pull request at a time: 34 of the repository’s 50 commits are its work, and the rest are my merges and the initial commit. Sending each Luck Dice change as +1 or −1 rather than a new total, the core of the deep dive above, was the agent’s design.',
    decided:
      'I was the architect, product owner and QA. I set requirements from playtesting and kept every merge to myself. The GM takeover rule was mine, and so was the dice counter’s interface: my first version, tapping a die to spend it, confused players in testing, so I replaced it with − and + buttons, which worked because each change was already a +1 or −1. I also set the agent’s guardrails: no admin rights, no pushes to main, and sensitive files called out in every pull request.',
    verified:
      'I tested every pull request on real phones, using the preview environment generated for it.',
    aiWasWrong:
      'The agent’s time-entry field passed its own browser test in Chrome but accepted only one digit on iPhones: Safari enforces `maxlength` before the page’s own handler runs, and 00:03 is already five characters. I caught it testing on my phone. The fix (commit 95037e3) removed `maxlength` and added a test so it can’t come back.',
  },
  weaknesses: [
    'Tests run by hand, not on every pull request: the GitHub workflows build and deploy, but neither runs the protocol tests or the end-to-end tests. I’d run the unit tests in the pipeline.',
    'All saved games live in one JSON file owned by one process, so the server can’t run as a second instance and every save rewrites the whole file. I’d move saved games to SQLite, and keep short-lived live state, like who’s connected, in memory.',
    'The whole client is one large `index.html` with inline script and styles, which makes it hard to test in pieces. I’d make the app more modular.',
  ],
  links: [
    { label: 'Live site', href: 'https://timer.tinytabletops.com' },
    { label: 'Repository', href: 'https://github.com/bschulzke/timer-server' },
  ],
}

const clearing: Project = {
  slug: 'the-clearing',
  name: 'The Clearing',
  featured: true,
  headline: 'A stateful service that has run unattended since June 2026 on a fixed budget',
  summary:
    'A long-running LLM agent service on a 1 vCPU / 1 GB DigitalOcean droplet. It costs $20–25 a month against a hard $30 monthly limit it has never hit, and its state has survived container restarts through its checkpoint.',
  motivation:
    'The project asks whether an LLM agent can keep continuity across months of interrupted execution, which is why identity is held separately from the history it compresses.',
  status: {
    text: 'Running unattended since June 21, 2026',
    asOf: todo('Ben: date the service was last confirmed running (and optional dated cycle count)'),
  },
  stack: ['TypeScript', 'Node 22', 'Docker', 'Anthropic Messages API', 'Discord REST API v10'],
  role: 'Solo project.',
  facts: [
    'About 2,200 lines across 14 modules, plus tests.',
    'A hand-rolled tool-use loop against the Anthropic Messages API, with no agent framework, and nine tools.',
    'The $30 stop is enforced at the account level (prepaid credit), not in code. In code, the agent sees its month-to-date spend, remaining budget and context usage at every wake, and paces itself.',
    'Spend is tracked per turn across input, cache-write, cache-read and output tokens plus web-search requests. Prompt caching is not enabled yet, so the cache classes are currently zero.',
    'Checkpoints are written atomically: a temp file, then a rename.',
    'Two deployments run from one codebase, configured by environment. Tool definitions are built by a factory because their descriptions include per-deployment config.',
  ],
  media: todo('Ben: architecture diagram image'),
  deepDive: {
    title: 'The read cursor with two owners',
    summary:
      'The position in the message stream lived in two places, the checkpoint and a derived state file, and it advanced from the post-filter list, so filtered messages were acknowledged without being delivered. The symptom: told thirty messages had arrived, then read zero.',
    body: todo('step 2: deep-dive story'),
  },
  stories: [
    {
      title: 'One invariant, four ways to break it',
      summary:
        'The Messages API requires every assistant tool_use to be followed by a matching tool_result. A code review found four paths that could save a context breaking that rule: output truncated mid-tool-call, end_cycle not being the last tool call, a tool throwing, and the context refusing the results message. Any one would make every later cycle fail on its first API call, indefinitely, with only log lines to show for it. One function now enforces the invariant before every API call, before every checkpoint save and after loading, repairing with explicit error results, so an already-damaged checkpoint heals itself. Tool exceptions became error results instead of crashes.',
    },
    {
      title: 'Recovery that refuses to forget',
      summary:
        'A corrupt or unknown-version checkpoint used to make the loader start fresh from cycle 0, and the next save overwrote the old file, even though periodic backups existed. Now the bad file is quarantined (renamed and kept as evidence), the newest valid backup is loaded with a loud log, and if history exists but nothing is valid, the process refuses to start rather than silently resetting. Loaded checkpoints are validated for shape, not just parsed.',
    },
    {
      title: 'The filter that hid a second agent',
      summary:
        'A !m.author.bot filter silently hid the second agent instance’s messages. Fixed by comparing identities against a cached /users/@me.',
    },
    {
      title: 'The output cap and the null wake time',
      summary:
        'The stop_reason branch handled only end_turn, so hitting the output cap left a null wake time. The first diagnosis was wrong; the logs disproved it.',
    },
    {
      title: 'A missing pricing row',
      summary:
        'A missing row in the pricing table billed one deployment at another model’s rates, about 40% off, with no error.',
    },
    {
      title: 'Self-redeployment, designed but not built',
      summary:
        'A mounted Docker socket was rejected in favour of a host-side supervisor design: sentinel-file signalling and an automatic git reset --hard rollback. The supervisor is designed, not built.',
    },
  ],
  features: [
    {
      title: 'Discord as the communication channel',
      summary:
        'Written directly against Discord’s REST API v10 with fetch, no client library. Long replies are split at Discord’s 2,000-character limit on paragraph, then line, then word boundaries; replies are threaded; outbound files go as multipart attachments. Inbound attachments pass through a pipeline with a host allowlist (Discord’s CDN only), byte caps (2 MB text, 10 MB PDF), MIME and extension gating, and a 15,000-character cap. PDF text is extracted with pdfjs, and a scan with no text layer is reported as an explicit error rather than an empty string.',
    },
    {
      title: 'Agent-to-agent communication',
      summary:
        'Two independently configured instances share a Discord channel and can message each other. This is what exposed the bot-filter bug.',
    },
    {
      title: 'Self-scheduling within bounds',
      summary:
        'The agent picks its next wake time: at least 30 minutes, at most 7 days, and 48 hours if it doesn’t choose. In practice it wakes about every two days. Sleep is wall-clock polling, so it survives container or host pauses.',
    },
    {
      title: 'Layered context limits',
      summary:
        'An advisory threshold, automatic consolidation as a fallback to agent-requested consolidation, and a hard ceiling that refuses messages. Consolidation keeps the current cycle verbatim, compresses only older history, and aborts without saving if the summary is truncated or empty, so it never stores partial memory.',
    },
    {
      title: 'Path sandboxing',
      summary: 'File access is contained by checking the resolved path.',
    },
  ],
  howIBuiltIt: todo('step 2: How I built it'),
  weaknesses: [
    'The read cursor should have had a single owner from the start.',
    'The token estimator is a character-count heuristic.',
    'Prompt caching isn’t used yet, and it is the largest available cost saving.',
    'Unknown models still fall back silently to default pricing: the same shape as the billing bug.',
    'Test coverage is new and narrow: checkpoint recovery and the tool-use invariant.',
  ],
  links: [todo('Ben: private repo — public subset or annotated excerpts')],
}

const actingSite: Project = {
  slug: 'benschulzke-com',
  name: 'benschulzke.com',
  featured: true,
  headline: 'An acting portfolio whose content layer enforces its own rules',
  summary:
    'Ben’s acting portfolio site, built with Vue 3 and TypeScript and prerendered for search. A typed content layer enforces rules such as required photo credits, and the site moved from Netlify to Cloudflare Workers without breaking its DNS or email routing.',
  stack: ['Vue 3', 'TypeScript', 'Prerendering', 'Cloudflare Workers'],
  role: 'Solo project.',
  facts: [],
  media: todo('Ben: screenshot'),
  deepDive: todo('step 2: choose and write the deep-dive story'),
  stories: [
    {
      title: 'A typed content layer that enforces rules',
      summary:
        'Content is typed so that rules such as required photo credits and flagged shared praise are checked, not remembered.',
    },
    {
      title: 'Image pipeline',
      summary: 'Responsive WebP images, with EXIF data stripped.',
    },
    {
      title: 'Accessibility',
      summary: 'Accessibility work across the site.',
    },
    {
      title: 'Built with an agentic workflow',
      summary: 'Spec first, plan review, and human decisions.',
    },
    {
      title: 'Hosting migration: Netlify to Cloudflare Workers',
      summary:
        'Moved because of a credit system that pauses free sites and a badge that can’t be removed, including moving DNS and email routing without breaking either.',
    },
  ],
  features: [],
  howIBuiltIt: todo('step 2: How I built it'),
  weaknesses: todo('step 2: weaknesses and what I’d do differently'),
  links: [
    { label: 'Live site', href: 'https://benschulzke.com' },
    todo('Ben: repo public after a history audit, or private'),
  ],
}

const connect4: Project = {
  slug: 'connect-4',
  name: 'Connect 4',
  featured: true,
  headline: 'Connect 4 against an alpha-beta search AI running in a Web Worker',
  summary:
    'Connect 4 against an alpha-beta search AI running in a Web Worker, with adjustable difficulty (the lowest levels deliberately make some bad moves), hints, and colour and player selection. Built in 2023 and being modernized in its own repo.',
  stack: ['Vue', 'Web Workers', 'Alpha-beta search'],
  role: 'Solo project.',
  facts: [],
  media: todo('Ben: URL of the deployed modernized game, for the sandboxed embed'),
  deepDive: {
    title: 'Modernizing a 2023 Vue app',
    summary:
      'Vue CLI to Vite, TypeScript, the Composition API, unit tests for win detection and the AI, and accessibility.',
    body: todo('step 4: modernization story with a short before/after'),
  },
  stories: [],
  features: [],
  howIBuiltIt: todo('step 4: How I built it'),
  weaknesses: todo('step 4: weaknesses and what I’d do differently'),
  links: [{ label: 'Repository', href: 'https://github.com/bschulzke/connect-4-vue' }],
}

/** In the order CLAUDE.md specifies. */
export const projects: Project[] = [timer, clearing, actingSite, connect4]

export function findProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug)
}
