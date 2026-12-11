import type { JSONContent } from '@tiptap/core';

export type NoteDetail = {
	id: string;
	course: string;
	title: string;
	content: JSONContent;
};
