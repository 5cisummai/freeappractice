import { millicreditsFromUsd } from '#lib/dickie/usage/credits.js';

export const LIVE_MINUTES = 5;
// GPT-Live-1.2 audio and standby USD/minute, billed by the second.
// https://developers.openai.com/api/docs/pricing#live-session-duration
export function liveCost(activeSeconds: number, pausedSeconds: number) {
	return millicreditsFromUsd((activeSeconds * 0.05 + pausedSeconds * 0.02) / 60);
}

// WebRTC initialization counts toward the cumulative provider totals.
export const LIVE_MINIMUM = liveCost(15, 0);

/** Worst-case recap: 40k transcript chars plus a 600-token Luna summary, with margin. */
export const LIVE_RECAP_HOLD = 250;
/** One short text turn if the recap cannot be saved. */
export const LIVE_CONVERSATION_HOLD = 1000;
export const LIVE_POSTCALL_RESERVE = LIVE_RECAP_HOLD + LIVE_CONVERSATION_HOLD;
export const LIVE_START_RESERVE = LIVE_MINIMUM + LIVE_POSTCALL_RESERVE;
