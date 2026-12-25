const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
const date = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	year: 'numeric'
});

// Compare local calendar dates independently of daylight saving changes.
function day(value: Date) {
	return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86_400_000;
}

export function timestamp(at: Date, previous: Date | undefined, today: Date) {
	if (!Number.isFinite(at.getTime())) return '';
	if (previous && day(at) === day(previous) && at.getTime() - previous.getTime() < 30 * 60_000)
		return '';

	const age = day(today) - day(at);
	let label: string;
	if (age === 0) label = 'Today';
	else if (age === 1) label = 'Yesterday';
	else if (age > 1 && age < 7) label = weekday.format(at);
	else label = (at.getFullYear() === today.getFullYear() ? date : fullDate).format(at);
	return label + ' ' + time.format(at);
}
