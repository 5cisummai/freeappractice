import { getContext, setContext } from 'svelte';
import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';
import type { CourseEntry } from './course-entry.js';
import type { NoteDetail } from '#lib/notes/types.js';

/**
 * Notes live in the main app sidebar (see AppSidebar) as well as the notes
 * page, so the state is owned here at the app-layout level rather than in
 * the page. Notes remain localStorage-backed (per user); no server sync yet.
 */
class NotesState {
	notes = $state.raw<NoteDetail[]>([]);
	courses = $state.raw<CourseEntry[]>([]);
	activeNoteId = $state<string>();
	storageAvailable = $state(false);

	visibleCourses = $derived<CourseEntry[]>([
		...this.courses,
		...Array.from(new Set(this.notes.map((note) => note.course)))
			.filter((name) => !this.courses.some((course) => course.name === name))
			.map((name) => ({ id: name, name, displayName: name }))
	]);

	activeNote = $derived(this.notes.find((note) => note.id === this.activeNoteId));

	#storageKey: string;
	#initialized = false;

	constructor(userId: string) {
		this.#storageKey = `freeappractice:notes:${userId}`;
	}

	// Call from onMount in the app layout; client-only by construction.
	init = () => {
		if (this.#initialized) return;
		this.#initialized = true;
		try {
			const stored: NoteDetail[] = JSON.parse(localStorage.getItem(this.#storageKey) ?? '[]');
			if (!Array.isArray(stored)) throw new Error('Invalid notes');
			// Notes saved as Markdown strings (briefly) have no JSON body; start them empty.
			this.notes = stored.map((note) =>
				typeof note.content === 'string'
					? { ...note, content: { type: 'doc', content: [{ type: 'paragraph' }] } }
					: note
			);
			this.storageAvailable = true;
		} catch {
			toast.error('Couldn’t open notes saved in this browser.');
		}
		void fetch(resolve('/api/me/courses'))
			.then(async (response) => {
				if (!response.ok) throw new Error('Couldn’t load courses');
				const result: { courses: CourseEntry[] } = await response.json();
				this.courses = result.courses;
			})
			.catch(() => toast.error('Couldn’t load your courses.'));
	};

	store = (nextNotes: NoteDetail[]) => {
		localStorage.setItem(this.#storageKey, JSON.stringify(nextNotes));
		this.notes = nextNotes;
	};

	createNote = (course: string) => {
		try {
			const note: NoteDetail = {
				id: crypto.randomUUID(),
				course,
				title: 'Untitled',
				content: { type: 'doc', content: [{ type: 'paragraph' }] }
			};
			this.store([note, ...this.notes]);
			this.activeNoteId = note.id;
			return note.id;
		} catch {
			toast.error('Couldn’t save the new note in this browser.');
			return undefined;
		}
	};

	saveNote = (note: NoteDetail) => {
		this.store(this.notes.map((previous) => (previous.id === note.id ? note : previous)));
	};

	deleteNote = (id: string) => {
		this.store(this.notes.filter((note) => note.id !== id));
		if (this.activeNoteId === id) this.activeNoteId = undefined;
	};

	selectNote = (id: string) => {
		this.activeNoteId = id;
	};
}

const NOTES_CONTEXT = Symbol('freeappractice-notes');

export function setNotesState(userId: string): NotesState {
	return setContext(NOTES_CONTEXT, new NotesState(userId));
}

export function useNotesState(): NotesState {
	return getContext(NOTES_CONTEXT);
}
