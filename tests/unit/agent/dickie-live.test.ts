import { expect, it, vi } from 'vitest';
import { connectLive, liveVoices, recapToken, recapId } from '#lib/dickie/live.server.js';

vi.mock('$app/env/private', () => ({
	OPENAI_API_KEY: 'test',
	DICKIE_VOICE_IDS: 'First=voice_one,Second=voice_two'
}));

it('sends the selected custom voice and restricted WebRTC configuration through the OpenAI provider', async () => {
	const fetch = vi
		.fn()
		.mockResolvedValue(
			Response.json({ session: { id: 'session' }, transport: { type: 'webrtc', sdp: 'answer' } })
		);
	vi.stubGlobal('fetch', fetch);
	try {
		const result = await connectLive(
			'offer',
			liveVoices()[1].id,
			{ course: 'AP Biology' },
			new AbortController().signal
		);
		expect(result.sdp).toBe('answer');
		const [url, init] = fetch.mock.calls[0];
		expect(url).toBe('https://api.openai.com/v1/live/sessions');
		const body = JSON.parse(init.body);
		expect(body.session).not.toHaveProperty('delegation');
		expect(body).toMatchObject({
			transport: { type: 'webrtc', sdp: 'offer' },
			session: {
				model: 'gpt-live-1.2',
				audio: { output: { voice: { id: 'voice_two' } } },
				store: false,
				wake_policy: { type: 'speech' },
				idle_timeout_s: 10,
				client: {
					data_channel: {
						allowed_client_events: ['session.close'],
						allowed_server_events: expect.arrayContaining([
							{ type: 'session.input_transcript.delta' },
							{ type: 'session.output_transcript.delta' },
							{ type: 'session.paused' },
							{ type: 'session.resumed' }
						])
					}
				},
				instructions: expect.stringContaining('AP Biology')
			}
		});
	} finally {
		vi.unstubAllGlobals();
	}
});

it('binds recap permission to the caller and expires it', () => {
	const token = recapToken('student');
	expect(recapId('student', token)).toMatch(/^live:/);
	expect(recapId('another', token)).toBeNull();
	expect(recapId('student', token + 'x')).toBeNull();
	vi.useFakeTimers();
	try {
		vi.advanceTimersByTime(16 * 60_000);
		expect(recapId('student', token)).toBeNull();
	} finally {
		vi.useRealTimers();
	}
});
