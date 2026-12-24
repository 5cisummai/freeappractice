import { millicreditsFromUsd } from '#lib/dickie/usage/credits.js';

export const LIVE_MINUTES = 5;
// GPT-Live-1.2 audio and standby USD/minute, billed by the second.
// https://developers.openai.com/api/docs/pricing#live-session-duration
export function liveCost(activeSeconds: number, pausedSeconds: number) {
	return millicreditsFromUsd((activeSeconds * 0.05 + pausedSeconds * 0.02) / 60);
}

// WebRTC initialization counts toward the cumulative provider totals.
export const LIVE_MINIMUM = liveCost(15, 0);
