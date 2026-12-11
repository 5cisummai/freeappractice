export type NoteDetail = {
	id: string;
	course: string;
	title: string;
	/** Note body serialized as Markdown (via @tiptap/markdown). */
	content: string;
};
