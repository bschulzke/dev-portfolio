import { bbot } from './bbot.ts'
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
  published: true,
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
      excerpts: [
        {
          type: 'video',
          src: '/videos/loop-timer-sync.mp4',
          poster: '/videos/loop-timer-sync.jpg',
          caption:
            'The GM starts loop 1 on the desktop and the phone’s clock starts with it; both count down together. The GM skips to the reset, and the phone shows ‘Waiting for the GM’ for loop 2.',
          width: 1538,
          height: 940,
        },
      ],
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

// The Clearing's repository is private: excerpts are labelled, never linked.
// check:sources compares them with a local clone (see scripts/check-sources.ts).
const CLEARING_REPO = 'bschulzke/the_clearing'
const CLEARING_SHA = '7c9daae18941552d46681c54df45cdf48fae1095'
// The Discord read-cursor fix. Excerpts showing the bug stay pinned to CLEARING_SHA.
const CLEARING_CURSOR_FIX_SHA = 'e0a0b62570b41d9caa39f972193af3fd363d4541'
const clearingSource = (path: string, from: number, to: number, sha: string = CLEARING_SHA) => ({
  repo: CLEARING_REPO,
  sha,
  path,
  lines: [from, to] as [number, number],
  private: true,
})

const clearing: Project = {
  slug: 'the-clearing',
  name: 'The Clearing',
  featured: false,
  published: true,
  headline: 'A stateful service that runs unattended for months on a fixed budget',
  summary:
    'An LLM agent that wakes on its own schedule, reads its Discord channel, keeps a journal, reads its files and searches the web, then decides when to wake next, anywhere from half an hour to a week later. Two instances, the original and a sibling, run from the same code and share the channel, talking to each other as well as to me. It costs $20–25 a month against a $30 prepaid limit it has never hit, and its state has survived container restarts through its checkpoint.',
  motivation:
    'The project asks whether an LLM agent can stay continuous across months of interrupted runs. Its context fills up, so older cycles are periodically summarized, and repeated summaries drift. The system prompt, which describes who the agent is and how it works, is sent unchanged on every call and never summarized, so there is one thing the drift can’t reach.',
  status: {
    text: 'Running unattended since June 21, 2026',
    asOf: 'December 2, 2026, its 88th cycle',
  },
  stack: ['TypeScript', 'Node 22', 'Docker', 'Anthropic Messages API', 'Discord REST API v10'],
  role: 'Solo project.',
  facts: [
    'About 2,300 lines across 15 modules, plus tests.',
    'A hand-rolled tool-use loop against the Anthropic Messages API, with no agent framework, and nine tools.',
    'The $30 stop is enforced at the account level (prepaid credit), not in code. In code, the agent sees its month-to-date spend, remaining budget and context usage at every wake, and paces itself.',
    'Spend is tracked per turn across input, cache-write, cache-read and output tokens plus web-search requests. Prompt caching is not enabled yet, so the cache classes are currently zero.',
    'Checkpoints are written atomically: a temp file, then a rename.',
    'Both instances run from one codebase, configured by environment. Tool definitions are built by a factory because their descriptions include per-deployment config.',
    'The repository is private, so this page describes the code rather than linking to it.',
  ],
  // No screenshot: the diagram below is the page's visual, with code excerpts in the stories.
  diagrams: [
    {
      src: '/diagrams/the-clearing.svg',
      alt: 'Architecture: one agent process in Docker talks to Discord and to the Anthropic Messages API, and saves its state to a checkpoint on disk.',
      description:
        'One agent process runs in Docker on a 1 vCPU / 1 GB droplet. A scheduler wakes it between 30 minutes and 7 days after it last slept. A hand-rolled tool-use loop talks to the Anthropic Messages API on one side and to Discord’s REST API on the other, where the sibling instance shares the channel. Around the loop sit layered context limits, a guard that keeps every `tool_use` paired with its `tool_result`, cost accounting the agent sees at every wake, and an identity in the system prompt that consolidation never touches. State is saved to a checkpoint on disk with atomic writes and periodic backups.',
      width: 760,
      height: 420,
    },
  ],
  deepDive: {
    title: 'Thirty new messages, then none',
    summary:
      'An instance was told thirty new messages had arrived, then read zero. A failed identity lookup at wake let its own messages count as new, and the read, whose lookup succeeded, filtered them out. The fix gives the read cursor one owner and moves it only past messages that were actually delivered.',
    body: [
      {
        type: 'p',
        text: 'Each instance reads its Discord channel when it wakes. A read cursor, the ID of the last message it has taken in, decides what counts as new: the loop counts the messages after the cursor for the wake prompt, and the tool that reads Discord fetches them.',
      },
      {
        type: 'p',
        text: 'The symptom came from the agent itself. On November 20 the sibling instance reported in the channel that it had been told thirty messages had arrived, and had then read zero. A Discord message ID is a snowflake with a timestamp inside, and decoding the stored cursor showed it at the head of the channel: the only messages after it were the instance’s own.',
      },
      {
        type: 'p',
        text: 'Both code paths, the count at wake and the read, drop the instance’s own messages, and to recognize them each asks Discord who the bot is (`/users/@me`). The answer was cached only when the lookup succeeded. A failed lookup returned `null`, and the filter, comparing every author with `null`, kept everything, so the instance’s own messages were counted as new. Later in the same cycle the read looked the bot up again, succeeded, and filtered them all out.',
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'A failed lookup returns `null` and isn’t cached, so the next call tries again.',
        source: clearingSource('src/discord/bot.ts', 176, 187),
        code: `async function getSelfBotId(): Promise<string | null> {
  if (cachedSelfId) return cachedSelfId;
  if (!config.discord.enabled) return null;

  try {
    const response = await fetch(\`\${API_BASE}/users/@me\`, {
      headers: { 'Authorization': \`Bot \${config.discord.botToken}\` },
    });
    if (!response.ok) {
      console.error(\`[DISCORD] Failed to fetch self identity: \${response.status} \${await response.text()}\`);
      return null;
    }`,
      },
      {
        type: 'code',
        lang: 'ts',
        caption:
          'With `selfId` set to `null`, the first condition is true for every message. The comment is from the later bot-filter fix.',
        source: clearingSource('src/discord/bot.ts', 238, 243),
        code: `return messages
  // Only exclude THIS bot's own messages, not every bot's messages —
  // otherwise two bot-driven agents (e.g. Clearing Claude and a
  // sibling agent) sharing a channel could never see each other.
  .filter(m => m.author.id !== selfId && (m.content.trim() !== '' || (m.attachments?.length ?? 0) > 0))
  .reverse() // Discord returns newest first`,
      },
      {
        type: 'p',
        text: 'The code paths are verified, and the fix’s regression test reproduces the symptom on the code before the fix: three of the instance’s own messages after the cursor and a first lookup that fails, then a wake prompt that claims three new messages and a read that delivers none. That the lookup actually failed on November 20 is an inference: the logs from that day are gone.',
      },
      {
        type: 'code',
        lang: 'ts',
        caption:
          'The regression test. On the code before the fix it fails with “wake prompt claimed 3 new, read_discord delivered 0”.',
        source: clearingSource('test/discord-selfid.test.ts', 37, 55, CLEARING_CURSOR_FIX_SHA),
        code: `// The original symptom: "You have 3 new messages", then read_discord
// says "No new messages". At wake the lookup failed, so the bot's own
// messages were counted; at read time it succeeded and filtered them.
const c0 = post(USER_ID);
post(SELF_ID, 'reply 1');
post(SELF_ID, 'reply 2');
const last = post(SELF_ID, 'reply 3');
await seedCheckpoint(1, c0);
state.selfLookups = ['fail']; // the first lookup fails, later ones succeed

state.script = [read(), end()];
await runSingleCycle();

const claimed = claimedCount(wakePrompt(0));
const [result] = readResults();
assert.equal(
  claimed, result.ids.length,
  \`wake prompt claimed \${claimed} new, read_discord delivered \${result.ids.length}: \${result.content}\`,
);`,
      },
      {
        type: 'p',
        text: 'The cursor had two more defects. First, it had two owners. The loop held the authoritative value in memory and saved it in the checkpoint. But the tool that reads Discord couldn’t see the loop’s variable, so before every cycle the loop also wrote the cursor to a separate state file for the tool to read: a file used to pass a value between two modules of the same process. Because the loop rewrote the file just before every cycle, within one process the tool always read the cursor the count had used, so the two copies didn’t cause this symptom. They were a latent risk, and it showed once, in late October: the original instance’s cursor was `undefined`, `JSON.stringify` dropped the key, and the state file became `{}`. The tool then asked Discord for the newest 50 messages with no cursor at all, instead of everything after the cursor.',
      },
      {
        type: 'code',
        lang: 'ts',
        caption:
          'Before every cycle the loop counted new messages and wrote its cursor to the state file. It advanced its own copy only after the cycle ended.',
        source: clearingSource('src/agent/loop.ts', 149, 155),
        code: `// Check Discord before waking the agent
const { count: discordCount, latestId } = await getNewMessageInfo(lastDiscordMessageId);
await writeDiscordState({ lastMessageId: lastDiscordMessageId });
const result = await runCycle(context, cycleNumber, false, '', discordCount, monthlySpend);

// Advance the Discord pointer so next cycle only shows new messages
lastDiscordMessageId = latestId;`,
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'The tool read the cursor back from that file.',
        source: clearingSource('src/tools/executor.ts', 108, 113),
        redacted: [112],
        code: `const afterId = (await readDiscordState()).lastMessageId;
const messages = await fetchDiscordMessagesSince(afterId, input.limit ?? 50);

if (messages.length === 0) {
  return { output: 'No new messages.', shouldEndCycle: false };
}`,
      },
      {
        type: 'p',
        text: 'Second, the cursor advanced from the wrong list. Messages come back from Discord newest first; they were filtered, reversed into reading order, and the new cursor was taken from the last message of the filtered list. So a dropped message older than the newest survivor ended up behind the cursor: consumed, never delivered.',
      },
      {
        type: 'code',
        lang: 'ts',
        caption:
          'The new cursor was the last message of the filtered list, not the last message Discord returned.',
        source: clearingSource('src/discord/bot.ts', 259, 271),
        code: `/** Check how many new messages exist since afterId */
export async function getNewMessageInfo(afterId?: string): Promise<{
  count: number;
  latestId: string | undefined;
}> {
  const messages = await fetchDiscordMessagesSince(afterId);
  return {
    count: messages.length,
    latestId: messages.length > 0
      ? messages[messages.length - 1].id
      : afterId,
  };
}`,
      },
      {
        type: 'p',
        text: 'For example, with four new messages, oldest first:',
      },
      {
        type: 'list',
        items: [
          'Human, bot, human, bot arrive after the cursor.',
          'The filter drops both bot messages.',
          'The cursor moves to the second human message, the newest one that survived.',
          'The first bot message is now behind the cursor: counted as read, never delivered. The last one is still ahead of it, so it isn’t lost.',
        ],
      },
      {
        type: 'p',
        text: 'What that lost depended on the filter. On the older code it dropped every bot, including the other instance, which is how the sibling instance missed part of a conversation with the original. Since the filter fix described below, it drops only an instance’s own messages, which it never needs, so this defect was largely defused before it was fixed.',
      },
      {
        type: 'p',
        text: 'The fix gives the cursor one owner, and moves it only past messages that were actually delivered:',
      },
      {
        type: 'list',
        items: [
          'The checkpoint is the only persisted copy. At runtime the loop owns one cursor object and passes it to the Discord tools directly. The state file is no longer read; a leftover one is renamed at startup, with a warning if it disagrees with the checkpoint.',
          'The count at wake never moves the cursor. The read advances it when it delivers a page, to the newest message Discord returned, dropped ones included. Messages the agent doesn’t read stay new and are counted again at the next wake.',
          'If the bot’s own ID can’t be determined, or Discord can’t be read, the tool returns an error and the cursor stays where it is. At wake, the prompt says Discord couldn’t be checked instead of giving a count.',
          'The advance reaches disk only with the next checkpoint save, together with the context holding those messages. A crash in between delivers them again on restart rather than losing them: delivery is at-least-once.',
          'Single-cycle mode, used for testing, saved its checkpoint after consolidation with the previous cycle number and cursor. It now saves the current ones.',
        ],
      },
      {
        type: 'code',
        lang: 'ts',
        caption:
          'After the fix, only a successful read moves the cursor, past everything Discord returned in the page.',
        source: clearingSource('src/discord/bot.ts', 319, 329, CLEARING_CURSOR_FIX_SHA),
        code: `export async function readNewMessages(
  cursor: DiscordCursor,
  limit: number = DISCORD_PAGE_SIZE,
): Promise<DiscordPage> {
  const page = await fetchDiscordPage(cursor.value, limit);
  if (page.ok && page.newestRawId !== undefined) {
    cursor.advance(page.newestRawId);
    console.log(\`[DISCORD] Delivered \${page.messages.length} message(s); cursor now \${cursor.value}\`);
  }
  return page;
}`,
      },
    ],
  },
  stories: [
    {
      title: 'One invariant, four ways to break it',
      summary:
        'The Messages API requires every assistant `tool_use` to be followed by a matching `tool_result`. A review by Claude found four paths that could save a context breaking that rule: output cut off at `max_tokens` in the middle of a `tool_use`, tool calls after `end_cycle` being skipped, a tool throwing, and the context refusing the tool-results message. Any one would make every later cycle fail on its first API call, indefinitely, with only log lines to show for it. One function now enforces the invariant before every API call, before every checkpoint save and after loading, repairing with explicit error results, so an already-damaged checkpoint heals itself. Tool exceptions became error results instead of crashes, and each of the four paths has its own named test.',
      excerpts: [
        {
          type: 'p',
          text: 'Each path has its own test in `test/tool-pairing.test.ts`:',
        },
        {
          type: 'list',
          items: [
            '`(a) max_tokens even after the retry: drops the incomplete tool_use, keeps the text, executes nothing`',
            '`(b) end_cycle not last: the remaining tool calls still run and get results`',
            '`(c) executeTool throws: becomes an error tool_result, later tools still run`',
            '`(d) addMessage refuses the tool-results message: results are repaired in`',
          ],
        },
        {
          type: 'code',
          lang: 'ts',
          caption: 'The first lines of every checkpoint save.',
          source: clearingSource('src/context/checkpoint.ts', 34, 35),
          code: `// Never persist a context the API would reject.
context.repairToolPairing('before checkpoint save');`,
        },
        {
          type: 'code',
          lang: 'ts',
          caption:
            'A tool that throws becomes an error result the agent can read, so its `tool_use` is still answered.',
          source: clearingSource('src/agent/cycle.ts', 23, 38),
          code: `async function safeExecuteTool(
  deps: CycleDeps,
  name: string,
  input: Record<string, any>,
): Promise<ToolResult & { isError?: boolean }> {
  try {
    return await deps.executeTool(name, input);
  } catch (err: any) {
    console.error(\`[TOOL] \${name} threw:\`, err);
    return {
      output: \`Tool error: \${name} failed with an exception: \${err?.message ?? String(err)}\`,
      shouldEndCycle: false,
      isError: true,
    };
  }
}`,
        },
      ],
    },
    {
      title: 'Recovery that refuses to forget',
      summary:
        'A corrupt or unknown-version checkpoint used to make the loader start fresh from cycle 0, and the next save overwrote the old file, even though periodic backups existed. Now the bad file is quarantined (renamed and kept as evidence), the newest valid backup is loaded with a loud log, and if history exists but nothing is valid, the process refuses to start rather than silently resetting. Loaded checkpoints are validated for shape, not just parsed.',
      excerpts: [
        {
          type: 'code',
          lang: 'ts',
          caption: 'The loader’s contract, as its doc comment states it.',
          source: clearingSource('src/context/checkpoint.ts', 239, 249),
          code: `/**
 * Load the most recent usable checkpoint.
 *
 * - No checkpoint files at all: returns null (fresh start).
 * - latest.json usable: loads it.
 * - latest.json unreadable or invalid: renames it to latest.corrupt-<timestamp>.json
 *   and loads latest.prev.json, or failing that the newest valid cycle-N.json.
 * - latest.json missing but backups exist: loads the same way.
 * - Checkpoint files exist but none is usable: throws CheckpointUnrecoverableError.
 *   Never falls back to a fresh start when history exists.
 */`,
        },
        {
          type: 'code',
          lang: 'ts',
          caption:
            'When history exists but nothing loads, the process refuses to start and says why.',
          source: clearingSource('src/context/checkpoint.ts', 305, 312),
          code: `const message =
  \`Checkpoint files exist in \${dir} but none can be loaded. Refusing to start, \` +
  \`because a fresh start would overwrite this agent's history. \` +
  \`latest.json: \${latest.reason}. \` +
  (rejected.length > 0 ? \`Backups: \${rejected.join(' | ')}.\` : 'No backups.') +
  \` Files present: \${historyFiles.join(', ')}.\`;
loud([message]);
throw new CheckpointUnrecoverableError(message);`,
        },
      ],
    },
    {
      title: 'The filter that hid a second agent',
      summary:
        'When the sibling instance was first added, a preexisting `!m.author.bot` filter meant to prevent the instance’s own messages from being read as new silently started hiding each instance’s messages from the other. Fixed by comparing identities against a cached `/users/@me`, so an instance now drops only its own messages.',
    },
    {
      title: 'The output cap and the null wake time',
      summary:
        'One cycle ended with no wake time set. The first diagnosis, that the process had been killed, was wrong: the log showed the cycle completing and exiting normally. The real cause was a turn that hit exactly 4,096 output tokens: its `max_tokens` stop reason fell through a branch that handled only `end_turn`. Now a turn cut off inside a tool call is retried once with a higher output limit, as Anthropic’s docs recommend, before the cycle falls back to ending early with its default wake time.',
      excerpts: [
        {
          type: 'code',
          lang: 'ts',
          caption: 'The comment above the fix records the original bug.',
          source: clearingSource('src/agent/cycle.ts', 243, 253),
          code: `// Handle hitting the output token ceiling explicitly. Without this,
// a response cut off mid-generation (e.g. mid tool_use) can leave no
// complete tool call to act on. Previously this fell through to the
// "no tool use" branch's stop_reason check, which only handled
// 'end_turn' — anything else (including 'max_tokens') silently broke
// out of the loop with nextWakeHours left null, so the cycle would
// end without ever scheduling a next wake or leaving a journal trace
// of what happened. We now detect it explicitly, log it clearly,
// preserve whatever content was generated for continuity, and end
// the cycle gracefully with a safe fallback wake time.
if (response.stop_reason === 'max_tokens') {`,
        },
        {
          type: 'code',
          lang: 'ts',
          caption:
            'A tool call cut off by the output limit gets one retry with a higher limit before the cycle gives up on it.',
          source: clearingSource('src/agent/cycle.ts', 220, 241),
          code: `// A tool call cut off by the output limit: send the same request once
// more with a higher limit, as Anthropic's docs recommend, rather than
// ending the cycle. Only when the last block is the tool_use, i.e. the
// cut fell inside the tool call.
const retryLimit = config.anthropic.retryMaxOutputTokens;
if (
  response.stop_reason === 'max_tokens' &&
  response.content[response.content.length - 1]?.type === 'tool_use' &&
  retryLimit > request.max_tokens
) {
  console.warn(
    \`[CYCLE] Turn \${turn + 1} was cut off inside a tool call at \` +
    \`\${request.max_tokens} output tokens. Retrying once with \${retryLimit}.\`
  );
  try {
    const retried = await deps.createMessage({ ...request, max_tokens: retryLimit });
    account(retried, \`Turn \${turn + 1} (retry)\`);
    response = retried;
  } catch (err: any) {
    console.error(\`[CYCLE] Retry with a higher limit failed: \${err.message}. Using the truncated response.\`);
  }
}`,
        },
      ],
    },
    {
      title: 'A missing pricing row',
      summary:
        'A missing row in the pricing table billed one deployment at another model’s rates, about 40% off, with no error.',
      excerpts: [
        {
          type: 'code',
          lang: 'ts',
          caption:
            'A model with no row falls back to Opus pricing without a warning. That fallback is how the bug happened, and it is still there.',
          source: clearingSource('src/agent/cycle.ts', 97, 110),
          code: `const PRICING: Record<string, { input: number; cacheWrite: number; cacheRead: number; output: number }> = {
  'claude-opus-4-6': { input: 5.00, cacheWrite: 6.25, cacheRead: 0.50, output: 25.00 },
  'claude-sonnet-4-6': { input: 3.00, cacheWrite: 3.75, cacheRead: 0.30, output: 15.00 },
  'claude-opus-4-8': { input: 5.00, cacheWrite: 6.25, cacheRead: 0.50, output: 25.00 },
  'claude-sonnet-5': { input: 3.00, cacheWrite: 3.75, cacheRead: 0.30, output: 15.00 },
};

const DEFAULT_PRICING = PRICING['claude-opus-4-6'];

function getPricing(model: string) {
  // Match by prefix since model strings often include date suffixes
  const key = Object.keys(PRICING).find(k => model.startsWith(k));
  return key ? PRICING[key] : DEFAULT_PRICING;
}`,
        },
      ],
    },
    {
      title: 'Self-redeployment, designed but not built',
      summary:
        'A mounted Docker socket was rejected in favor of a host-side supervisor design: sentinel-file signaling and an automatic `git reset --hard` rollback. The supervisor is designed, not built.',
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
        'The original instance and the sibling share a Discord channel and can message each other. This is what exposed the bot-filter bug.',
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
      excerpts: [
        {
          type: 'code',
          lang: 'ts',
          caption:
            'Resolve first, then check containment. Comparing against `root + path.sep` stops a sibling folder such as `./data-old` from passing as `./data`.',
          source: clearingSource('src/tools/executor.ts', 213, 221),
          code: `const ALLOWED_ROOTS = ['./data', './src'].map(p => path.resolve(p));

function resolveWithinAllowedRoots(subPath: string): string | null {
  const resolved = path.resolve(subPath);
  const allowed = ALLOWED_ROOTS.some(root =>
    resolved === root || resolved.startsWith(root + path.sep)
  );
  return allowed ? resolved : null;
}`,
        },
      ],
    },
  ],
  // From Ben (interview, December 2026), paraphrased.
  howIBuiltIt: {
    delegated:
      'The agent contributed to its own development. Shown its source and asked what it would change, it named its context window and file writing. Of the repository’s 29 commits, 27 are under my name, including the two December hardening commits, which were made with a Claude coding session, and the read-cursor fix, made with a Claude Code session; one is Claude’s through a pull request, and one is a merge. The hardening session also did the review that found the four ways to break the tool-use invariant.',
    decided:
      'The design calls were mine: budget as soft guidance the agent sees, with a hard stop only at the account; levers exposed in the system prompt rather than enforced in code; a default wake cadence, with the agent’s own choice as a one-time override; identity kept out of consolidation; advancing the read cursor only when messages are actually delivered, so a crash repeats messages rather than losing them; and, after the cursor bug, rewinding the cursor so the backlog was read rather than written off.',
    verified:
      'I read the logs and the agent’s own reports. For the cursor bug, decoding the stored cursor’s timestamp showed it at the head of the channel, and the fix’s regression test reproduces the symptom and fails on the code before the fix. Each of the four invariant paths has a named test.',
    aiWasWrong:
      'Claude’s first diagnosis of the cursor bug blamed the cursor’s two persisted copies drifting apart, and I accepted it. Its central claim was wrong: the loop rewrote the tool’s copy just before every cycle, so within one process the tool always read the cursor the count had used. The real mechanism needed only one cursor: a failed `/users/@me` lookup at wake, named in the fix’s commit message and reproduced by its regression test. The mistake was caught weeks later, and only because a Claude Code session was told to check the write-up of the bug against the merged code. The code paths and the failing test are verified; that the lookup failed in the incident is inferred, because those logs are gone.',
  },
  weaknesses: [
    'Discord delivery is at-least-once: if the process dies after a read but before the next checkpoint save, the same messages are delivered again on restart, and the agent sees them twice.',
    'The token estimator is a character-count heuristic.',
    'Prompt caching isn’t enabled yet. The cost accounting already reads the cache counters, which stay at zero; turning caching on is likely the cheapest remaining cost saving.',
    'Unknown models still fall back silently to default pricing: the same shape as the billing bug.',
    'Test coverage is new: 53 tests in five test files cover checkpoint recovery, the startup guard, tool pairing and the Discord read cursor, and nothing else.',
  ],
  links: [],
}

// Code facts on the acting-site page were checked against this commit.
const ACTING_REPO = 'bschulzke/theater-profile'
const ACTING_SHA = 'bc4ed4213e8646d2267a56091ff4d3863cf4b6df'
const actingSource = (path: string, from: number, to: number) => ({
  repo: ACTING_REPO,
  sha: ACTING_SHA,
  path,
  lines: [from, to] as [number, number],
})

const actingSite: Project = {
  slug: 'benschulzke-com',
  name: 'benschulzke.com',
  featured: false,
  published: true,
  headline: 'An acting portfolio whose content layer enforces its own rules',
  summary:
    'Ben’s acting portfolio site, built with Vue 3 and TypeScript and prerendered for search. A typed content layer enforces rules such as required photo credits, and the site moved from Netlify to Cloudflare without breaking its DNS or email routing.',
  stack: ['Vue 3', 'TypeScript', 'vite-ssg (prerendering)', 'sharp', 'Cloudflare Workers'],
  role: 'Solo project.',
  facts: [],
  media: {
    kind: 'image',
    src: '/images/benschulzke-com-home.webp',
    description:
      'The benschulzke.com home page: a dark stage photo of Ben as Hamlet beside his name, “Actor · Shakespeare & Classical”, a Spokesman-Review pull quote, and buttons for Productions, Resume and Contact.',
    caption: 'The home page in December 2026. Photo of Ben as Hamlet: Jack Wade.',
    width: 1280,
    height: 800,
  },
  factsAsOf: { repo: ACTING_REPO, sha: ACTING_SHA, checked: 'December 2026' },
  deepDive: {
    title: 'Press quotes that can’t be cut wrong',
    summary:
      'An acting portfolio is mostly other people’s words and photos. The site stores each quote once, verbatim, and cuts every shorter version from that stored text at build time: a cut that doesn’t match fails the build, unverified press never renders, and a photo can’t render without its photographer’s credit.',
    body: [
      {
        type: 'p',
        text: 'Critics’ reviews, a director’s statement and production photos are the most persuasive things on an actor’s site, and the easiest to get wrong. A quote shortened by hand drifts from what the critic wrote. A line praising three actors reads, out of context, as praise for one. A photo goes up without its photographer’s name. Each of these is a small breach of trust with someone the actor will want to work with again.',
      },
      {
        type: 'p',
        text: 'So the press data file opens with its rules, and the code is built so that most of them can’t be broken by accident:',
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'The rules, at the top of the press data file.',
        source: actingSource('src/data/press.ts', 3, 11),
        code: `// RULES
// - Quote text must be copied EXACTLY from the source. Never edit it, except
//   to use typographic apostrophes and quotes (’ “ ”).
// - Shorter versions for other pages go in \`excerpts\`, which are cut from the
//   stored text automatically; never retype a quote to shorten it.
// - If a line praises Ben together with other actors, use about: 'shared' and
//   say who in \`context\` (or quote the whole sentence).
// - Set verified: true only after checking the item against the source.
//   Unverified items do not appear anywhere on the site.`,
      },
      {
        type: 'p',
        text: 'The central idea is that a shorter version of a quote is never typed at all. Each quote is stored once, in full, and an excerpt is only an instruction: which sentences to keep, and optionally a phrase to stop after. A director’s statement used on two pages looks like this:',
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'One stored quote, two excerpts described by position rather than retyped.',
        source: actingSource('src/data/press.ts', 86, 93),
        code: `{
  text: 'After his brilliant performance of a broken and raging Hamlet, Ben switched gears completely to play the clever and cunning Tranio in our Wild West The Tamin’ of the Shrew. He brought so much to the role with wonderful comedic timing and effortless charm. He has great instincts and was up for trying almost anything to get his character just right.',
  about: 'ben',
  excerpts: [
    { placement: 'production', sentences: [2, 3] },
    { placement: 'about', sentences: [1], endAfter: 'clever and cunning Tranio' },
  ],
},`,
      },
      {
        type: 'p',
        text: 'The cut happens in one function, and it refuses to guess. Sentence numbers that are out of range or not consecutive, or a stop phrase that isn’t in the text, throw an error:',
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'Excerpts are cut from the stored text, or not at all.',
        source: actingSource('src/data/press.ts', 109, 128),
        code: `/**
 * Cut an excerpt from a quote's stored text. Throws (failing the build) if the
 * excerpt doesn't match the text, so a cut can never silently go wrong.
 */
export function excerptText(text: string, excerpt: QuoteExcerpt) {
  const all = sentencesOf(text)
  const [first, ...rest] = excerpt.sentences
  const last = rest.length ? rest[rest.length - 1]! : first!
  const consecutive = excerpt.sentences.every((n, i) => n === first! + i)
  if (!first || !consecutive || first < 1 || last > all.length) {
    throw new Error(\`Bad excerpt sentences \${excerpt.sentences} for: \${text.slice(0, 40)}…\`)
  }
  let out = all.slice(first - 1, last).join(' ')
  if (excerpt.endAfter) {
    const at = out.indexOf(excerpt.endAfter)
    if (at < 0) throw new Error(\`Excerpt phrase "\${excerpt.endAfter}" not found in quote\`)
    out = out.slice(0, at + excerpt.endAfter.length) + '…'
  }
  return out
}`,
      },
      {
        type: 'p',
        text: 'Pages cut their excerpts while they are being set up, and every page is prerendered, so that error is thrown during the build. An edit that leaves an excerpt pointing at sentences that no longer exist stops the deploy instead of putting a mangled quote on the site.',
      },
      {
        type: 'p',
        text: 'Two more rules are enforced the same way. Every page reads press through one filtered list, so an item not yet checked against its source cannot appear anywhere:',
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'Unverified press never reaches a page.',
        source: actingSource('src/data/press.ts', 98, 98),
        code: `export const publishedPress = press.filter((p) => p.verified)`,
      },
      {
        type: 'p',
        text: 'And a photo’s credit is a required field, so a photo without one fails the type check; the photo component always prints it. The headshot is assembled only once its credit is filled in.',
      },
      {
        type: 'code',
        lang: 'ts',
        caption: 'A photo can’t exist without a credit.',
        source: actingSource('src/data/types.ts', 10, 11),
        code: `/** Photographer credit. Required: a photo is never shown without one. */
credit: string`,
      },
      {
        type: 'p',
        text: 'Not every rule made it into the types. That shared praise must say who else it covers is documented, but `context` is still an optional field, and whether a quote is truly verbatim can only be checked by a person, which is what the `verified` flag records.',
      },
    ],
  },
  stories: [
    {
      title: 'Image pipeline',
      summary:
        'A script uses sharp to turn each original photo into responsive WebP and JPEG files whose long side is at most 800, 1200 and 2000 pixels, never enlarging a smaller original. It applies the photo’s EXIF orientation first, and the outputs carry no metadata, including any GPS location.',
      source: actingSource('scripts/build-images.mjs', 102, 118),
    },
    {
      title: 'Hosting migration: Netlify to Cloudflare',
      summary:
        'Netlify’s free plan came with a credit system and a badge that can’t be removed, so the site moved to Cloudflare, where its DNS and its hosting live in one place, and its DNS and email routing moved without breaking either. The agent first wrote everything for Cloudflare Pages; since Pages is the legacy option, the site switched the same day to a static-assets Worker for long-term support. Along the way the contact form, which relied on Netlify, became a plain email link, and the site gained an HSTS header and stopped serving its workers.dev address.',
    },
  ],
  features: [],
  // From Ben (interview, December 2026), paraphrased; commit references checked against the repo.
  howIBuiltIt: {
    delegated:
      'An AI coding agent (Claude) wrote most of the code: 23 of the repository’s 29 commits carry its co-author line. I drafted the specs with Claude in a separate planning chat, and the press-quote rules came out of that planning. Where a small change was as quick to make by hand as to prompt, I made it by hand.',
    decided:
      'All the content and every fact correction were mine, as was preparing every photo and video clip. I chose Cloudflare so DNS and hosting would live in one place, and moved from Pages to a Worker once I realized Pages was the legacy option. Design calls too: hero photos on a dark background left an awkward line where the photo’s edge met a background close to, but not quite, its own color, so I had the photos blend into the background at their edges.',
    verified:
      'I checked every quote against its article and confirmed the Inlander award citation. I set up and verified the DNS, tested email routing in both directions, and reviewed screenshots of each page as it was built. For accessibility, I checked the alt text and navigated the whole site using only the keyboard.',
    aiWasWrong:
      'The agent described Shakespeare Coeur d’Alene as a “professional” theater, a claim the site couldn’t back up; I caught it and removed it. In the plan for the Netlify-to-Cloudflare move, it also got a step of the deployment sequence wrong, which I caught and corrected before running it.',
  },
  weaknesses: [
    'I found Netlify’s credit system and badge only after the first deploy. I’d check a host’s free-plan terms before deploying anywhere.',
    'There are no automated tests: the excerpt cutter and the press filters are only exercised by building the site.',
    "Not every content rule is in the types. Shared praise must say who else it covers, but `context` is still optional; making `about: 'shared'` require it would turn that rule into a type error.",
  ],
  links: [
    { label: 'Live site', href: 'https://benschulzke.com' },
    { label: 'Repository', href: 'https://github.com/bschulzke/theater-profile' },
  ],
}

// B-Bot lives in this repository. Its numbers come from src/data/bbot.ts and
// worker/bbot/config.ts; worker/__tests__/bbot-project.spec.ts keeps them in step.
const SITE_REPO = 'bschulzke/dev-portfolio'
const SITE_SHA = 'd361970425f7415e78e2fbfe49dcb5b6a01a4ba5'
const { maxQuestionChars, maxTurns, maxHistoryChars } = bbot.limits

const bbotProject: Project = {
  slug: 'b-bot',
  name: 'B-Bot',
  featured: true,
  // Shown only while B-Bot itself is live on the site.
  published: bbot.status === 'live',
  headline: 'A public AI assistant whose spending stops at a daily budget',
  summary:
    'B-Bot is the chat assistant on this site. It answers visitors’ questions about Ben, in the third person, from the site’s own content. It can be wrong — check the pages or email Ben.',
  howItWorks: bbot.grounding,
  stack: [
    'Vue 3',
    'TypeScript',
    'Cloudflare Workers',
    'Durable Objects (SQLite)',
    'Workers Rate Limiting',
    'Cloudflare Turnstile',
    'Anthropic Messages API',
    'Cloudflare Email Service',
  ],
  role: 'Solo project.',
  facts: [
    'Model: Claude Haiku 5.5 at low effort, with at most 1,024 output tokens per reply and prompt caching on the knowledge document.',
    'Budget: $5 a month, so $0.16 a day, with a second ceiling of 400 requests a day.',
    `Per conversation: questions of up to ${maxQuestionChars} characters, at most ${maxTurns} questions, and at most ${maxHistoryChars.toLocaleString('en-US')} characters of history per request. A session lasts an hour.`,
    `${bbot.privacy} Each week, the questions are emailed to Ben as a digest.`,
  ],
  deepDive: todo('Ben: a deep-dive story (a traced bug or a changed decision), once there is one'),
  stories: [
    {
      title: 'The key stays server-side',
      summary:
        'The browser calls this site’s own `/api/chat` endpoint, never Anthropic. The API key exists only as a Cloudflare Worker secret, and only a request that has passed every check below reaches Anthropic.',
    },
    {
      title: 'Turnstile before a session starts',
      summary:
        'A Cloudflare Turnstile check runs before a chat session starts. The Worker verifies its token, then issues a signed session token that lasts an hour; every question must carry it.',
    },
    {
      title: 'Per-visitor rate limiting',
      summary:
        'The Workers Rate Limiting binding allows 3 new sessions a minute per visitor and 6 questions a minute per session. It is approximate and per location: a speed bump, not a cap.',
    },
    {
      title: 'A daily budget breaker that fails closed',
      summary:
        'One Durable Object keeps the day’s ledger. Before each request it reserves the worst-case cost against the daily budget, then settles it to the real cost once the reply ends. Past the budget, `/api/chat` says B-Bot is done for today without calling Anthropic, and if the ledger can’t be reached, the request is refused.',
    },
    {
      title: 'Per-request caps',
      summary: `Questions of at most ${maxQuestionChars} characters, a low output-token limit, and at most ${maxTurns} questions per conversation. An over-long question or an oversized request is refused before the ledger is asked; the ledger counts each session’s questions.`,
    },
    {
      title: 'A graceful offline mode',
      summary:
        'A missing or invalid API key, an Anthropic outage or rate limit, or an unreachable ledger never shows a raw error. Visitors see “B-Bot is unavailable right now. Email Ben at dev@benschulzke.com.”',
    },
    {
      title: 'A spend limit as the final backstop',
      summary:
        'B-Bot runs in its own Anthropic Console workspace with a hard monthly spend limit of $5, and a notification arrives when the month’s spend reaches $4.',
    },
  ],
  features: [
    {
      title: 'Streamed, accessible chat',
      summary:
        'Replies stream in as server-sent events. Focus moves to the question box when the panel opens and back to the launcher when it closes; a polite live region announces each finished reply once, not chunk by chunk.',
    },
    {
      title: 'Replies rendered as text',
      summary:
        'Replies are never inserted as HTML. Bold, italics and lists are rendered safely, and only `http(s)` URLs and email addresses become links.',
    },
    {
      title: 'A weekly digest',
      summary:
        'A cron trigger emails the past week’s questions to Ben every Monday, from the question log the ledger keeps.',
    },
  ],
  howIBuiltIt: {
    delegated:
      'An AI coding agent (Claude, in Claude Code) wrote the backend, the chat UI and their tests: all four B-Bot commits carry its co-author line. It worked from the spec in this repository’s CLAUDE.md, which lists each protection and the automated checks it must pass before launch.',
    decided:
      'The constraints were mine: requests go to this site’s `/api/chat`, never straight to Anthropic; per-visitor rate limiting; a global daily budget derived from the monthly one; per-request caps; a Claude Console workspace with a hard monthly spend cap as the final backstop, with a notification when the month’s spend reaches $4; and a weekly email digest of the questions visitors ask.',
    verified:
      'Every refusal path has a test that uses a fake Anthropic client and checks that no request reached it: a missing, forged or expired session, rate limiting, an oversized request, the daily budget, an unreachable ledger, the turn limit and a missing API key. The ledger runs against Node’s built-in SQLite in tests, and axe checks every page with the chat launcher shown.',
    aiWasWrong: todo('Ben: one place where an AI suggestion was wrong, and how it was caught'),
  },
  weaknesses: [
    'The daily budget is the monthly cap divided by 30. Unused budget doesn’t carry over, and one heavy day turns B-Bot off for every visitor until the budget resets at midnight UTC.',
    'The ledger is a single Durable Object. That keeps the count exact, but it is a single point of failure: if it can’t be reached, B-Bot refuses every request, by design.',
  ],
  links: [{ label: 'Repository', href: 'https://github.com/bschulzke/dev-portfolio' }],
  factsAsOf: { repo: SITE_REPO, sha: SITE_SHA, checked: 'December 2026' },
}

// Code facts on the Connect 4 page were checked against this commit of master
// (after the AI rebuild). The deep dive quotes the 2023 code and the fix at their
// own commits, and the migration story the last commit before the AI rebuild.
const C4_REPO = 'bschulzke/connect-4-vue'
const C4_SHA = '1f7d910378c359316c301d971321008c46f8a0a6'
// The migrated code, before the AI rebuild.
const C4_MIGRATED_SHA = '57479e361e24863bc4a816a853ef8a530027cd63'
// The characterization tests, written before anything else changed.
const C4_PINNED_SHA = '6a97aebcbe3adb38518c8c8aa4a572b52cf2f26b'
// The scoring fix, made before the migration.
const C4_FIX_SHA = 'cf14eeaf37d9011cbb33629fe4915a67a14d810a'
const c4Source = (sha: string, path: string, from: number, to: number) => ({
  repo: C4_REPO,
  sha,
  path,
  lines: [from, to] as [number, number],
})
const C4_LIVE = 'https://bschulzke.github.io/connect-4-vue/'

const connect4: Project = {
  slug: 'connect-4',
  name: 'Connect 4',
  featured: true,
  published: true,
  headline: 'A 2023 game modernized behind tests that pinned its old behaviour first',
  summary:
    'Connect 4 against an AI that runs in a Web Worker, first built in 2023. The modernization began with tests that pinned how the old code behaved, then moved it to Vite, TypeScript and the Composition API with those tests unchanged, and added accessibility, three themes and a phone layout. With the behaviour pinned, the AI could then be rebuilt safely: six levels, from a novice to perfect play from about the middle of the game.',
  stack: [
    'Vue 3',
    'TypeScript',
    'Vite',
    'Web Workers',
    'Playwright',
    'Node.js test runner',
    'GitHub Actions',
    'GitHub Pages',
  ],
  role: 'Solo project.',
  facts: [
    'Before the migration, 66 characterization tests pinned win detection and the AI’s moves and scores; the migration didn’t change one expected value. 49 now pin the game and the rebuilt AI.',
    '179 unit and characterization tests run with Node’s built-in test runner.',
    'Six difficulty levels, measured by a script that plays them against each other: each scores 65–82% against the one below.',
    '120 Playwright tests run in each of Chromium, Firefox and WebKit on every pull request: keyboard play, screen-reader announcements, an axe scan of every theme in light and dark, touch aiming, the one-screen phone layout and the sandboxed embed.',
    'No requests to other hosts: the fonts are bundled with the game.',
  ],
  media: {
    kind: 'embed',
    src: `${C4_LIVE}?theme=minimal`,
    description: 'Connect 4: the modernized game, playable, in its Minimalist theme',
    fullScreenHref: `${C4_LIVE}?theme=minimal`,
    width: 704,
    height: 760,
  },
  factsAsOf: { repo: C4_REPO, sha: C4_SHA, checked: 'December 2026' },
  deepDive: {
    title: 'The AI never counted its own threats in a column',
    summary:
      'A scoring bug from 2023 turned the board upside down on every other check, so the AI ignored its own vertical threats and counted the opponent’s twice. Claude found it while writing the tests that pinned the old behaviour, before any code was migrated; fixing it made the scoring correct, and a 490-game match showed it didn’t make the AI stronger.',
    source: c4Source(C4_PINNED_SHA, 'public/agent.js', 277, 322),
    body: [
      {
        type: 'p',
        text: 'Before changing anything, the modernization pinned how the 2023 code behaved with characterization tests: win detection, the search depth each difficulty level uses, the AI’s move in fixed positions, and the score its evaluation gives a position. Claude wrote those tests, and while writing them it found a bug in the evaluation that had been there since 2023.',
      },
      {
        type: 'p',
        text: 'The evaluation scored a position by counting threat patterns, such as three in a row with a space after them, along rows, columns and diagonals. To check both diagonal directions, `countThreats` flipped the board:',
      },
      {
        type: 'code',
        lang: 'js',
        caption:
          '2023: `[...board]` copies the outer array, but `row.reverse()` reverses each column in place.',
        source: c4Source(C4_PINNED_SHA, 'public/agent.js', 294, 297),
        code: `function checkDiagonal(b) {
    let count = 0;
    for (let op of [null, (board) => [...board].map(row => row.reverse())]) {
        let opBoard = op ? op([...b]) : [...b];`,
      },
      {
        type: 'p',
        text: 'The board is stored as columns, and `[...board]` copies only the outer array, so `row.reverse()` turned the real board’s columns upside down. Each call left the board flipped for the next one, so every other threat pattern was checked against an upside-down board. Rows and diagonals read the same either way up; columns don’t. With the patterns always checked in the same order, the mover’s own column patterns always landed on the upside-down board, where a stack of pieces with space above it can’t match, and the opponent’s matched both ways.',
      },
      {
        type: 'p',
        text: 'A characterization test records what the code does, not what it should do, so the test pinned the bug as it was, with a comment saying why:',
      },
      {
        type: 'code',
        lang: 'js',
        caption:
          'The characterization test as first written: the mover’s own column of three scores 0, the opponent’s −2.2.',
        source: c4Source(C4_PINNED_SHA, 'tests/characterization/ai-choice.test.mjs', 142, 151),
        code: `it("threats in columns: the mover's own are never counted, the opponent's are", () => {
  // countThreats reverses the board's columns in place, so the column patterns
  // are matched against an upside-down board on every other call. For the
  // mover's patterns that lands on the wrong orientation every time.
  const columnPair = board('.......', '.......', '.......', '.......', '.2.....', '.2.....');
  close(aiEvaluation(columnPair, { player: 2, other: 1 }), 0);
  const columnThree = board('.......', '.......', '.......', '.2.....', '.2.....', '.2.....');
  close(aiEvaluation(columnThree, { player: 2, other: 1 }), 0);
  close(aiEvaluation(columnThree, { player: 1, other: 2 }), -2.2);
});`,
      },
      {
        type: 'p',
        text: 'I chose to fix it before the migration, so the migration itself would change nothing. The same commit fixed two smaller bugs the tests had also pinned: rows and columns had each other’s weights, because the code read the column-major board as if it were row-major, and a typo (`$}`) in one of the opponent’s patterns meant it could never match. The fixed flip copied each column first:',
      },
      {
        type: 'code',
        lang: 'js',
        caption: 'The fix: each column is copied before it’s reversed.',
        source: c4Source(C4_FIX_SHA, 'public/agent.js', 303, 303),
        code: `for (let op of [null, (board) => [...board].map(row => [...row].reverse())]) {`,
      },
      {
        type: 'p',
        text: 'The tests that pinned the bug became tests of what should be true. Swapping the two players had to negate the score, in every test position. And the AI must still open in the centre column at every search depth: with only the flip fixed, it opened in column 6 at depth 3, so I made the centre opening a requirement, and the test fails on that version.',
      },
      {
        type: 'code',
        lang: 'js',
        caption: 'After the fix: the evaluation is symmetric between the players.',
        source: c4Source(C4_FIX_SHA, 'tests/characterization/ai-choice.test.mjs', 165, 173),
        code: `it('is symmetric: swapping players negates the score, in every test position', () => {
  const boards = [
    ...Object.values(positions),
    ...goldenPositions.map(({ rows }) => board(...rows)),
  ];
  for (const game of boards) {
    close(aiEvaluation(game, { player: 1, other: 2 }), -aiEvaluation(game, { player: 2, other: 1 }));
  }
});`,
      },
      {
        type: 'p',
        text: 'Did the fix make the AI stronger? A script then in the repository, `scripts/compare-agents.mjs`, played two versions against each other from all 49 two-move openings, each with both colours. Over 490 games at search depths 1 to 5, the fixed AI scored 54% against the 2023 one; at depth 5, which the hardest levels and hints used, it scored 48%. So it was a correctness fix, not a stronger AI. The results are in the repository’s pull request #2. The AI rebuild later replaced this evaluation altogether (see “Rebuilding the AI on the pins”).',
      },
    ],
  },
  stories: [
    {
      title: 'Before and after',
      summary:
        'In 2023 the app used Vue CLI (now in maintenance mode), node-sass and the Options API, with no tests, and its build output and Python cache files were committed. Now it uses Vite, TypeScript and `<script setup>`, with CI on every pull request, keyboard and screen-reader play, three themes and a phone layout that fits one screen.',
      excerpts: [
        {
          type: 'figure',
          src: '/images/connect-4-2023.webp',
          alt: 'The 2023 version mid-game: a grid of grey outlined circles with red and yellow pieces, a green Restart button above it, small Human dropdowns and a difficulty slider at the top, and small hint and GitHub icons in the corners.',
          caption: 'Before: the 2023 build, served from the repository’s history.',
          width: 1280,
          height: 800,
        },
        {
          type: 'figure',
          src: '/images/connect-4-2026.webp',
          alt: 'The modernized version mid-game in its Minimalist theme: a sidebar with the title, a theme switcher, “Player One to move”, each player’s settings and Restart and Hint buttons; the board on the right, with black solid pieces, orange hollow ones and column numbers below.',
          caption: 'After: the same moves in the Minimalist theme, December 2026.',
          width: 1280,
          height: 800,
        },
      ],
    },
    {
      title: 'A migration with the behaviour pinned',
      summary:
        'The characterization tests reach the code only through an adapter. The migration replaced the adapter that loaded the 2023 files with one over the new TypeScript modules; from the last commit before the migration to the migrated code, the test files changed only in that import.',
      source: { repo: C4_REPO, sha: C4_MIGRATED_SHA, path: 'tests/characterization/adapter.mjs' },
    },
    {
      title: 'Rebuilding the AI on the pins',
      summary:
        'With the behaviour pinned, the AI could be replaced safely: the pins say exactly which moves change, and every change is listed in the commit and the tests’ README. The new AI has six levels. Levels 0 and 1 play like novices who miss things, diagonals most; 2 to 4 search further ahead at each level; 5 hands over to a perfect solver once it can settle the position. A script plays every level against every other and against reference bots, so the difficulty curve is measured rather than guessed: each level scores 65–82% against the one below. Playing it myself found two problems the script had missed (see “How I built it”).',
      source: { repo: C4_REPO, sha: C4_SHA, path: 'docs/skill-ladder.md' },
    },
    {
      title: 'A review that shows the move that lost',
      summary:
        'After a game you lose or draw, a Review button can show where it turned. It’s only an offer: it runs in its own worker, nothing waits for it, and Restart works as before. It replays the position before the deciding move, marks the moves that would have done better and, after a loss, steps through how the opponent wins from there. From about the middle of the game the solver judges each move exactly. Earlier, a search ten moves ahead (five each) can only prove that a move walked into a quick loss, so the review says the alternative “would have avoided losing quickly”, not that it was best. The move it shows is the last mistake it can prove: an earlier slip that the opponent gave back doesn’t matter in hindsight.',
      source: { repo: C4_REPO, sha: C4_SHA, path: 'src/ai/review.ts' },
    },
    {
      title: 'An AI that runs inside this page’s sandbox',
      summary:
        'This page embeds the game in an iframe sandboxed with `allow-scripts` alone, which gives it an opaque origin, and there Chromium and Firefox refuse to start a worker from the worker’s own file. So the worker is bundled inline and started from a `blob:` URL the page creates, as a classic worker, because Chromium won’t run a module worker from a `blob:` URL in an opaque origin. The game’s browser tests load it in that sandbox in all three engines.',
    },
    {
      title: 'Aiming by mouse, touch and keyboard',
      summary:
        'A preview shows where a piece will land: under the mouse, under a finger that’s still pressed (slide to move it, drag off the board to cancel, release to drop), or at the keyboard’s column. An earlier version showed the keyboard’s column whenever the board had focus; on a phone, where a tap focuses the board, a ring sat on one column all game. I found that on my phone.',
    },
    {
      title: 'A phone layout that fits the screen',
      summary:
        'On phones the game fits one screen, with the settings in a sheet. It passed every emulated test but didn’t fit on my iPhone: a leftover `min-height: 100vh` overrode the layout’s height, and on iPhone Safari `100vh` is the height with the toolbars hidden. The height is now measured in code, and when the game fits, the page can’t scroll.',
    },
  ],
  features: [],
  // From Ben (the modernization sessions, December 2026); commits checked against the repo.
  howIBuiltIt: {
    delegated:
      'I directed Claude to write the code, one step at a time: the characterization tests, the scoring fix, the migration to Vite and TypeScript, accessibility and embedding, CI and documentation, then the themes, the phone layout and the AI rebuild. My first attempt, one prompt covering the whole modernization, spun for an hour, so I split the work into steps, each ending in a pull request I reviewed.',
    decided:
      'I chose to fix the scoring bug before migrating, so the migration itself would change nothing, and required proof that the AI still opens in the centre. I kept all three design directions as switchable themes, proposed aiming by hover and by dragging, and asked for the phone layout to fit one screen with the settings in a sheet. For the AI rebuild I wanted the easiest level to make real mistakes and the hardest to be formidable; I chose a top level that plays perfectly once the solver can take over, with a deep search before that, over shipping a precomputed opening book. For the game review, I picked which move it shows (the last decisive mistake, not the first) and required it to be optional and easy to skip.',
    verified:
      'The characterization tests passed on the 2023 code before anything changed, and their expected values stayed the same through the migration. CI runs lint, type-checking, the unit tests and the browser tests in three engines on every pull request. I played the changes on my iPhone, which found two bugs the emulated tests couldn’t: the stuck column highlight and a layout taller than the screen. I played the rebuilt AI too, which found a four-move trick that beat the novice levels, and a jump in difficulty from level 1 to level 2 that the scores didn’t show.',
    aiWasWrong:
      'Claude’s first novice levels blocked a threat they noticed but otherwise ignored their opponent’s lines, and its measuring script said the difficulty curve was even, because none of the script’s reference bots played with a plan. Playing them, I found that starting in the centre and adding two stones along the bottom row, which makes two threats at once, beat levels 0 and 1 in four moves most of the time: 69% and 88% of 1,000 simulated games against each. The fix taught the novices to see that coming and added a bot to the script that plays that way. The plan now works 36% of the time against level 0 and 8.5% against level 1, and a test keeps it within limits.',
  },
  weaknesses: [
    'Level 5 isn’t perfect from the first move. Until the solver can settle a position within its budget, usually from about the middle of the game, it plays a deep search, and that’s where it drops points: it scores 82% against level 4. A precomputed opening book would close the gap.',
    'The difficulty curve is measured against bots, not people. Two problems with it reached me only by playing; testing with real beginners would find more.',
    'The game review checks opening moves only for quick losses, so a slow-burning mistake in the opening goes unnoticed, and I haven’t timed a review on a phone.',
    'Accessibility is checked with axe and with tests of what the screen reader is told, not with real screen readers.',
    'Safari is tested through WebKit on Linux and on my own iPhone only. Desktop browsers can’t reproduce iPhone Safari’s viewport, which is how the phone layout bug reached the live site.',
    'Players and difficulty are locked during a game, as they were in 2023; changing them means restarting.',
    'Embedded here, the game can’t remember its theme or open its source link: the sandbox blocks storage and new tabs. The full-screen link has neither limit.',
  ],
  links: [
    { label: 'Live site', href: C4_LIVE },
    { label: 'Repository', href: 'https://github.com/bschulzke/connect-4-vue' },
  ],
}

/** Every project, drafts included, in display order. For data checks and scripts. */
export const allProjects: Project[] = [timer, clearing, actingSite, bbotProject, connect4]

/**
 * The projects visitors see. Pages, routes, the sitemap and B-Bot's knowledge
 * all read this list, so an unpublished project appears nowhere on the site.
 */
export const projects: Project[] = allProjects.filter((p) => p.published)

export function findProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug)
}
