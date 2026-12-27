import { describe, expect, it } from 'vitest';
import {
	extractText,
	isRetryableError,
	safeFileFragment,
	serializeHandle,
	truncate,
} from './index.js';

// Minimal smoke coverage for the pure helpers the retry/persistence paths
// depend on (see CONTEXT.md for the retry classification contract).

describe('isRetryableError', () => {
	it('classifies transient provider and network failures as retryable', () => {
		for (const message of [
			'provider returned error: overloaded',
			'rate limit exceeded (429)',
			'500 internal server error',
			'503 service unavailable',
			'connection refused',
			'socket hang up',
			'fetch failed',
			'request timed out',
			'websocket closed',
		]) {
			expect(isRetryableError(message), message).toBe(true);
		}
	});

	it('classifies context overflow and terminal failures as non-retryable', () => {
		for (const message of [
			'context overflow',
			'context exceeded: too many tokens',
			'authentication failed: invalid api key',
			'no conversation found with id',
		]) {
			expect(isRetryableError(message), message).toBe(false);
		}
		expect(isRetryableError(undefined)).toBe(false);
		expect(isRetryableError('')).toBe(false);
	});
});

describe('truncate', () => {
	it('collapses whitespace and trims', () => {
		expect(truncate('  hello   world  \n')).toBe('hello world');
	});

	it('cuts at max-1 and marks the cut with an ellipsis', () => {
		const value = truncate('a'.repeat(120), 10);
		expect(value).toBe('aaaaaaaaa…');
		expect(value.length).toBe(10);
	});
});

describe('extractText', () => {
	it('passes strings through', () => {
		expect(extractText('plain')).toBe('plain');
	});

	it('joins text parts and skips everything else', () => {
		expect(
			extractText([
				{ type: 'text', text: 'one' },
				{ type: 'image' },
				{ type: 'text', text: 'two' },
			]),
		).toBe('one\ntwo');
	});

	it('returns empty string for non-text content', () => {
		expect(extractText(undefined)).toBe('');
		expect(extractText({ type: 'text', text: 'nope' })).toBe('');
	});
});

describe('safeFileFragment', () => {
	it('lowercases, dashes runs, and trims edge dashes', () => {
		expect(safeFileFragment('My Agent/Name v1.2')).toBe('my-agent-name-v1.2');
	});

	it('falls back to a default fragment', () => {
		expect(safeFileFragment('///')).toBe('subagent');
		expect(safeFileFragment(undefined)).toBe('subagent');
	});
});

describe('serializeHandle', () => {
	it('carries the handle fields and previews the result text', async () => {
		const handle = {
			id: 'abc123',
			agent: { name: 'reviewer', source: 'user' },
			state: 'running',
			task: 'review the diff',
			statusText: 'working',
			lastTool: undefined,
			lastPrompt: undefined,
			resultText: 'x'.repeat(500),
			resultPath: undefined,
			error: undefined,
			stopReason: undefined,
			exitCode: undefined,
			startedAt: 1_700_000_000_000,
			updatedAt: 1_700_000_100_000,
		} as unknown as Parameters<typeof serializeHandle>[0];

		const serialized = serializeHandle(handle);
		expect(serialized.agent).toBe('reviewer');
		expect(serialized.state).toBe('running');
		expect(serialized.resultText.length).toBe(202); // 200 previewed chars + newline + ellipsis
		expect(serialized.resultText.endsWith('…')).toBe(true);
	});
});
