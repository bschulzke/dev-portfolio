// @vitest-environment node
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { describe, it, expect } from 'vitest'

import { parseInline, permalink, sourceLabel } from '../content'
import { allProjects as projects } from '../projects'
import { isFilled } from '../todo'
import type { Block, SourceRef } from '../types'

const ref: SourceRef = {
  repo: 'owner/repo',
  sha: 'bf250dd2b85f7a8bd5cbf1ed1fe35cbb393e7cbe',
  path: 'server.mjs',
  lines: [223, 233],
}

describe('permalink', () => {
  it('pins the file to the commit and the line range', () => {
    expect(permalink(ref)).toBe(
      'https://github.com/owner/repo/blob/bf250dd2b85f7a8bd5cbf1ed1fe35cbb393e7cbe/server.mjs#L223-L233',
    )
  })

  it('handles a single line and a whole file', () => {
    expect(permalink({ ...ref, lines: [5, 5] })).toMatch(/#L5$/)
    expect(permalink({ ...ref, lines: undefined })).toMatch(/server\.mjs$/)
  })

  it('labels the source with a short SHA', () => {
    expect(sourceLabel(ref)).toBe('server.mjs, lines 223–233 (bf250dd)')
  })

  it('says when a source is in a private repository', () => {
    expect(sourceLabel({ ...ref, private: true })).toBe(
      'server.mjs, lines 223–233 (bf250dd, private repository)',
    )
  })
})

describe('parseInline', () => {
  it('splits plain text and `code`', () => {
    expect(parseInline('a `b` c')).toEqual([
      { code: false, text: 'a ' },
      { code: true, text: 'b' },
      { code: false, text: ' c' },
    ])
  })

  it('keeps an unmatched backtick and any HTML as plain text', () => {
    expect(parseInline('<b>x</b> `y')).toEqual([{ code: false, text: '<b>x</b> `y' }])
  })
})

function allSources(): { where: string; source: SourceRef }[] {
  return projects.flatMap((p) => {
    const dive = isFilled(p.deepDive) ? p.deepDive : undefined
    const body: Block[] = dive && isFilled(dive.body) ? dive.body : []
    return [
      ...[...p.stories, ...p.features].flatMap((s) =>
        s.source ? [{ where: `${p.slug}: ${s.title}`, source: s.source }] : [],
      ),
      ...body.flatMap((b) =>
        b.type === 'code' && b.source
          ? [{ where: `${p.slug}: ${b.caption}`, source: b.source }]
          : [],
      ),
      ...(p.factsAsOf
        ? [{ where: `${p.slug}: factsAsOf`, source: { ...p.factsAsOf, path: '' } }]
        : []),
    ]
  })
}

describe('project content', () => {
  it.each(allSources().map((s) => [s.where, s.source] as const))(
    '%s is pinned to a full commit SHA',
    (_where, source) => {
      expect(source.sha).toMatch(/^[0-9a-f]{40}$/)
      expect(source.repo).toMatch(/^[\w.-]+\/[\w.-]+$/)
    },
  )

  it('gives every diagram and figure alt text and dimensions', () => {
    for (const p of projects) {
      const dive = isFilled(p.deepDive) ? p.deepDive : undefined
      const body: Block[] = dive && isFilled(dive.body) ? dive.body : []
      const images = [
        ...(p.diagrams ?? []),
        ...body.filter((b): b is Extract<Block, { type: 'figure' }> => b.type === 'figure'),
      ]
      for (const img of images) {
        expect(img.alt.length, `${p.slug}: ${img.src}`).toBeGreaterThan(10)
        expect(img.width).toBeGreaterThan(0)
        expect(img.height).toBeGreaterThan(0)
      }
    }
  })

  it('gives every video a caption, dimensions and a file in public/videos', () => {
    const videos = projects.flatMap((p) => {
      const dive = isFilled(p.deepDive) ? p.deepDive : undefined
      const blocks: Block[] = [
        ...(dive && isFilled(dive.body) ? dive.body : []),
        ...[...p.stories, ...p.features].flatMap((s) => s.excerpts ?? []),
      ]
      return blocks
        .filter((b): b is Extract<Block, { type: 'video' }> => b.type === 'video')
        .map((v) => ({ slug: p.slug, v }))
    })
    expect(videos.length).toBeGreaterThan(0)
    for (const { slug, v } of videos) {
      expect(v.src, `${slug}: video path`).toMatch(/^\/videos\/[\w-]+\.mp4$/)
      expect(existsSync(join('public', v.src)), `${slug}: ${v.src} missing`).toBe(true)
      expect(v.poster, `${slug}: poster path`).toMatch(/^\/videos\/[\w-]+\.(jpg|webp|png)$/)
      expect(existsSync(join('public', v.poster)), `${slug}: ${v.poster} missing`).toBe(true)
      // Read without the video, the caption has to say what it shows.
      expect(v.caption.length, `${slug}: ${v.src}`).toBeGreaterThan(40)
      expect(v.width).toBeGreaterThan(0)
      expect(v.height).toBeGreaterThan(0)
    }
  })

  it('keeps code excerpts non-empty and captioned', () => {
    for (const p of projects) {
      const dive = isFilled(p.deepDive) ? p.deepDive : undefined
      const body: Block[] = dive && isFilled(dive.body) ? dive.body : []
      for (const b of body) {
        if (b.type !== 'code') continue
        expect(b.code.trim()).not.toBe('')
        expect(b.caption.trim()).not.toBe('')
      }
    }
  })
})
