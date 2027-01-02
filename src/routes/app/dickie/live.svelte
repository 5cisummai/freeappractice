<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import Wave from '@tabler/icons-svelte/icons/wave-sine';
	import PhoneCall from '@tabler/icons-svelte/icons/phone-call';
	import Settings from '@tabler/icons-svelte/icons/settings';
	import Messages from '@tabler/icons-svelte/icons/message-dots';
	import Mic from '@tabler/icons-svelte/icons/microphone';
	import MicOff from '@tabler/icons-svelte/icons/microphone-off';
	import Hangup from '@tabler/icons-svelte/icons/phone-end';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiFetch } from '#lib/client/api.js';
	import { liveCost, LIVE_MINUTES } from '#lib/dickie/live.js';
	import { formatCreditsFromMilli } from '#lib/dickie/usage/credits.js';
	let {
		conversationId,
		voices,
		disabled,
		calling = $bindable(),
		saved
	}: {
		conversationId: string;
		voices: string[];
		disabled: boolean;
		calling: boolean;
		saved: () => Promise<unknown>;
	} = $props();
	const query = $derived('?conversationId=' + encodeURIComponent(conversationId));
	let dialog = $state<HTMLDialogElement>();
	let skipConfirmation = $state(false);
	let audio = $state<HTMLAudioElement>();
	let captions = $state<HTMLDivElement>();
	let voice = $state(0);
	let status = $state<'idle' | 'connecting' | 'live' | 'ending' | 'saving' | 'retry'>('idle');
	let notice = $state('');
	let muted = $state(false);
	let standby = $state(true);
	let panel = $state<'settings' | 'captions' | null>(null);
	let remaining = $state(0);
	let transcript = $state('');
	let speaker = '';
	let token = '';
	let controller: AbortController | undefined;
	let peer: RTCPeerConnection | undefined;
	let channel: RTCDataChannel | undefined;
	let microphone: MediaStream | undefined;
	let timer: ReturnType<typeof setInterval> | undefined;
	let drain: ReturnType<typeof setTimeout> | undefined;
	let context: AudioContext | undefined;
	let bars = $state(Array<number>(14).fill(3));
	let disposed = false;

	function release() {
		controller?.abort();
		controller = undefined;
		clearInterval(timer);
		clearTimeout(drain);
		microphone?.getTracks().forEach((track) => track.stop());
		microphone = undefined;
		peer?.close();
		channel = undefined;
		peer = undefined;
		if (audio) audio.srcObject = null;
		void context?.close();
		context = undefined;
	}
	function reset() {
		status = 'idle';
		calling = false;
		muted = false;
		standby = true;
		panel = null;
		transcript = '';
		speaker = '';
		token = '';
		bars = bars.map(() => 3);
	}
	async function releaseHold() {
		if (!token) return;
		await apiFetch('/api/dickie/live/summary' + query, {
			method: 'POST',
			body: JSON.stringify({ token, release: true }),
			keepalive: true
		}).catch(() => undefined);
	}
	async function save() {
		status = 'saving';
		try {
			const res = await apiFetch('/api/dickie/live/summary' + query, {
				method: 'POST',
				body: JSON.stringify({ token, transcript }),
				keepalive: true
			});
			if (!res.ok) throw new Error();
			if (!disposed) await saved();
			reset();
		} catch {
			status = 'retry';
		}
	}
	async function discard() {
		await releaseHold();
		reset();
	}
	function finish(message = '') {
		if (!controller) return;
		release();
		notice = message;
		if (token && transcript.trim()) void save();
		else {
			if (!notice && token) notice = 'No speech was transcribed, so there’s no recap.';
			void releaseHold().finally(reset);
		}
	}
	function end() {
		if (status === 'ending') return;
		if (channel?.readyState === 'open') {
			status = 'ending';
			microphone?.getTracks().forEach((track) => (track.enabled = false));
			clearInterval(timer);
			try {
				channel.send(JSON.stringify({ type: 'session.close' }));
				drain = setTimeout(() => finish(), 2500);
				return;
			} catch {
				/* Connection already closed. */
			}
		}
		finish();
	}
	onDestroy(() => {
		disposed = true;
		finish();
	});

	function receive(data: string) {
		const event = JSON.parse(data);
		switch (event.type) {
			case 'session.closed':
				finish();
				break;
			case 'session.paused':
				standby = true;
				break;
			case 'session.resumed':
				standby = false;
				break;
			case 'error':
				finish('Dickie Live encountered an error.');
				break;
			case 'session.input_transcript.delta':
			case 'session.output_transcript.delta': {
				const who = event.type === 'session.input_transcript.delta' ? 'You' : 'Dickie';
				if (typeof event.delta !== 'string' || !event.delta) return;
				transcript = (
					transcript +
					(speaker === who ? '' : (speaker ? '\n' : '') + who + ': ') +
					event.delta
				).slice(-40000);
				speaker = who;
				if (panel === 'captions')
					void tick().then(() => captions?.scrollTo({ top: captions.scrollHeight }));
			}
		}
	}

	function openCall() {
		try {
			if (localStorage.getItem('dickie-live-skip-confirmation') === 'true') {
				void start();
				return;
			}
		} catch {
			// Show the confirmation when browser storage is unavailable.
		}
		skipConfirmation = false;
		dialog?.showModal();
	}

	async function start() {
		if (disabled || status !== 'idle') return;
		if (skipConfirmation) {
			try {
				localStorage.setItem('dickie-live-skip-confirmation', 'true');
			} catch {
				// The call can still start if the preference cannot be saved.
			}
		}
		dialog?.close();
		calling = true;
		status = 'connecting';
		notice = '';
		controller = new AbortController();
		const { signal } = controller;
		let failure = 'Allow microphone access in your browser to start a call.';
		try {
			const meter = new AudioContext();
			context = meter;
			const analyser = meter.createAnalyser();
			analyser.fftSize = 256;
			const levels = new Uint8Array(analyser.frequencyBinCount);
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			if (signal.aborted) {
				stream.getTracks().forEach((t) => t.stop());
				return;
			}
			microphone = stream;
			meter.createMediaStreamSource(stream).connect(analyser);
			failure = 'Could not connect to Dickie Live. Check your connection and try again.';
			const connection = new RTCPeerConnection();
			peer = connection;
			const track = stream.getAudioTracks()[0];
			track.onended = () => {
				if (!signal.aborted) finish('Microphone disconnected.');
			};
			connection.addTrack(track, stream);
			const events = connection.createDataChannel('oai-events');
			channel = events;
			events.onmessage = (event) => {
				if (!signal.aborted) receive(event.data);
			};
			events.onclose = () => {
				if (!signal.aborted) finish();
			};
			connection.ontrack = (event) => {
				if (signal.aborted) return;
				const output = new MediaStream([event.track]);
				meter.createMediaStreamSource(output).connect(analyser);
				if (!audio) return;
				audio.srcObject = output;
				void audio.play().catch(() => {
					if (!signal.aborted) finish('Allow audio playback in your browser.');
				});
			};
			const deadline = Date.now() + 30000;
			let until = 0;
			connection.onconnectionstatechange = () => {
				if (signal.aborted) return;
				if (connection.connectionState === 'connected' && !until && status === 'connecting') {
					status = 'live';
					remaining = LIVE_MINUTES * 60;
					until = Date.now() + remaining * 1000;
				} else if (['disconnected', 'failed', 'closed'].includes(connection.connectionState))
					finish(status === 'ending' ? '' : 'Call disconnected.');
			};
			timer = setInterval(() => {
				if (!until) {
					if (Date.now() > deadline) finish('Connection timed out.');
					return;
				}
				remaining = Math.ceil((until - Date.now()) / 1000);
				if (remaining <= 0) {
					end();
					return;
				}
				analyser.getByteFrequencyData(levels);
				bars = bars.map((_, i) => 3 + Math.round((levels[i + 1] / 255) * 21));
			}, 100);
			const offer = await connection.createOffer();
			await connection.setLocalDescription(offer);
			const response = await apiFetch('/api/dickie/live' + query, {
				method: 'POST',
				signal,
				body: JSON.stringify({ sdp: offer.sdp, voice })
			});
			const result = await response.json();
			if (!response.ok) {
				if (!signal.aborted) finish(result.error || failure);
				return;
			}
			token = result.token;
			if (signal.aborted) {
				void releaseHold().finally(reset);
				return;
			}
			await connection.setRemoteDescription({ type: 'answer', sdp: result.sdp });
		} catch {
			if (!signal.aborted) finish(failure);
		}
	}
	const control =
		'size-10 shrink-0 rounded-full bg-muted text-muted-foreground hover:bg-accent hover:text-foreground sm:size-11';
</script>

<svelte:window onpagehide={() => finish()} />
<audio bind:this={audio} autoplay></audio>
{#if notice}
	<div
		role="status"
		class="absolute inset-x-4 bottom-full flex items-center justify-between rounded-xl border bg-background px-3 py-1 text-sm shadow-sm"
	>
		{notice}<Button type="button" variant="ghost" size="sm" onclick={() => (notice = '')}>
			Dismiss
		</Button>
	</div>
{/if}
{#if !calling}
	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="size-9 shrink-0 rounded-full"
		aria-label="Start Dickie Live"
		title="Dickie Live"
		{disabled}
		onclick={openCall}
	>
		<PhoneCall class="size-5" />
	</Button>
	<dialog
		bind:this={dialog}
		aria-label="Dickie Live"
		class="fixed inset-0 m-auto w-[min(24rem,92vw)] rounded-2xl border bg-background p-6 text-left text-foreground shadow-xl backdrop:bg-black/30"
	>
		<h2 class="text-lg font-semibold">Start a live call</h2>
		<p class="mt-2 text-sm text-muted-foreground">
			Talk through your questions with Dickie in real time.
		</p>
		<p class="mt-5 text-sm font-medium">
			{formatCreditsFromMilli(liveCost(60, 0))} credits/min active · {formatCreditsFromMilli(
				liveCost(0, 60)
			)} credits/min on standby
		</p>
		<p class="mt-1 text-xs text-muted-foreground">
			Billed by the second, with a 15-second minimum. Calls can last up to {LIVE_MINUTES} minutes. A recap
			uses credits, and a small amount is held for chat if the recap fails.
		</p>
		<p class="my-5 text-sm text-muted-foreground">
			OpenAI receives your audio, study context, and recent messages. Dickie saves a recap in this
			chat.
		</p>
		{#if voices.length > 1}<label class="mb-4 flex items-center justify-between gap-2 text-sm">
				Voice<select class="min-w-0 rounded-lg border bg-background p-2" bind:value={voice}>
					{#each voices as name, i (i)}<option value={i}>{name}</option>{/each}
				</select>
			</label>{/if}
		<label class="mb-5 flex items-center gap-2 text-sm text-muted-foreground">
			<input type="checkbox" bind:checked={skipConfirmation} />
			Don't show this again
		</label>
		<div class="flex justify-end gap-2">
			<Button type="button" variant="ghost" onclick={() => dialog?.close()}>Cancel</Button><Button
				type="button"
				{disabled}
				onclick={start}
			>
				Start call
			</Button>
		</div>
	</dialog>
{:else if status === 'saving' || status === 'retry' || status === 'ending'}
	<div
		role="status"
		class="flex items-center justify-center gap-2 rounded-full border bg-background p-3 text-sm shadow-md"
	>
		{#if status === 'retry'}Recap didn’t save.<Button type="button" size="sm" onclick={save}>
				Retry
			</Button><Button type="button" size="sm" variant="ghost" onclick={discard}>Discard</Button>
		{:else}{status === 'ending' ? 'Ending call…' : 'Saving call recap…'}{/if}
	</div>
{:else}
	{#if panel === 'settings'}
		<div class="mb-2 rounded-2xl border bg-background p-4 text-sm shadow-md">
			<label class="flex items-center gap-3">
				Volume<input
					type="range"
					min="0"
					max="1"
					step="0.05"
					value={audio?.volume ?? 1}
					oninput={(e) => {
						if (audio) audio.volume = Number(e.currentTarget.value);
					}}
					class="min-w-0 flex-1 accent-foreground"
				/>
			</label>
		</div>
	{:else if panel === 'captions'}
		<div
			bind:this={captions}
			class="mb-2 max-h-40 overflow-y-auto rounded-2xl border bg-background p-4 text-sm whitespace-pre-wrap shadow-md"
		>
			{transcript || 'Waiting for speech…'}
		</div>
	{/if}
	<div
		class="flex items-center gap-1.5 rounded-full border border-border/60 bg-background p-2 pl-3 shadow-lg sm:gap-2 sm:pl-4"
	>
		<div class="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background">
			<Wave class="size-5" />
		</div>
		<div class="mx-1 flex min-w-0 flex-1 flex-col items-center">
			<div
				class="flex h-6 w-full items-center justify-center gap-1 overflow-hidden"
				aria-hidden="true"
			>
				{#each bars as height, i (i)}<span
						class="w-[3px] shrink-0 rounded-full bg-foreground transition-[height] duration-100 motion-reduce:transition-none"
						style:height={height + 'px'}
					></span>{/each}
			</div>
			<span class="text-[10px] whitespace-nowrap text-muted-foreground tabular-nums">
				{status === 'connecting'
					? 'Connecting'
					: muted
						? 'Muted'
						: standby
							? 'Standby'
							: 'Live'}{#if remaining > 0}<span class="hidden min-[380px]:inline">
						· {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
					</span>{/if}
			</span>
		</div>
		<Button
			type="button"
			variant="ghost"
			size="icon"
			class={control}
			aria-label="Call settings"
			aria-pressed={panel === 'settings'}
			onclick={() => (panel = panel === 'settings' ? null : 'settings')}
		>
			<Settings class="size-5" />
		</Button>
		<Button
			type="button"
			variant="ghost"
			size="icon"
			class={control}
			aria-label="Live captions"
			aria-pressed={panel === 'captions'}
			onclick={() => {
				panel = panel === 'captions' ? null : 'captions';
				void tick().then(() => captions?.scrollTo({ top: captions.scrollHeight }));
			}}
		>
			<Messages class="size-5" />
		</Button>
		<Button
			type="button"
			variant="ghost"
			size="icon"
			class={control}
			aria-label={muted ? 'Unmute' : 'Mute'}
			disabled={status !== 'live'}
			onclick={() => {
				muted = !muted;
				microphone?.getAudioTracks().forEach((track) => (track.enabled = !muted));
			}}
		>
			{#if muted}<MicOff class="size-5" />{:else}<Mic class="size-5" />{/if}
		</Button>
		<Button
			type="button"
			size="icon"
			class="size-10 shrink-0 rounded-full bg-red-500 text-white hover:bg-red-600 sm:size-11"
			aria-label="End call"
			onclick={end}
		>
			<Hangup class="size-5" />
		</Button>
	</div>
{/if}
