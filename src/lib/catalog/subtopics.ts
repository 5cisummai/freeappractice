import { AP_DATA } from './courses.js';

/** App-defined topic groups. IDs are persisted in question payloads. */
export function getSubtopics(course: string, unit: string) {
	return (
		AP_DATA.courses
			.find((c) => c.name === course || c.id === course)
			?.units.find((u) => u.label === unit || u.id === unit)?.official.topicGroups ?? []
	);
}

export function findSubtopic(course: string, unit: string, id?: string | null) {
	return id ? getSubtopics(course, unit).find((topic) => topic.id === id) : undefined;
}
