// The one place that talks to Anthropic. Everything else depends on the
// ModelClient interface, so tests never call the API.

import Anthropic from '@anthropic-ai/sdk'

import { EFFORT, MAX_TOKENS, MODEL } from './config.ts'
import type { ChatMessage, Usage } from './request.ts'

export interface ReplyResult {
  stopReason: string | null
  usage: Usage
}

export interface ReplyStream {
  /** Text as it arrives. */
  text(): AsyncIterable<string>
  /** Settles once the reply is complete. */
  final(): Promise<ReplyResult>
  /** True once the API has started a message, so tokens may have been billed. */
  started(): boolean
}

export interface ModelClient {
  stream(system: { instructions: string; knowledge: string }, messages: ChatMessage[]): ReplyStream
}

export function anthropicClient(apiKey: string): ModelClient {
  const client = new Anthropic({ apiKey })
  return {
    stream(system, messages) {
      let started = false
      const stream = client.messages.stream({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        output_config: { effort: EFFORT },
        // The instructions and knowledge never change between requests, so
        // every visitor shares one cached prefix.
        system: [
          { type: 'text', text: system.instructions },
          { type: 'text', text: system.knowledge, cache_control: { type: 'ephemeral' } },
        ],
        messages,
      })
      stream.on('streamEvent', (event) => {
        if (event.type === 'message_start') started = true
      })
      return {
        async *text() {
          for await (const event of stream) {
            if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
              yield event.delta.text
            }
          }
        },
        async final() {
          const message = await stream.finalMessage()
          return { stopReason: message.stop_reason, usage: message.usage }
        },
        started: () => started,
      }
    },
  }
}
