import type { Reaction } from './reactions.js';
export type MessageContext =
	| {
			kind: 'search';
			count: number;
			domains: string[];
			sources?: { domain: string; url: string; title: string }[];
	  }
	| { kind: 'remember' | 'update' | 'forget' | 'plan' | 'lesson' };

export type Simulation = {
	kind: 'simulation';
	subject: 'math' | 'physics';
	title: string;
	html: string;
};

export type ChatWidget =
	| Simulation
	| {
			kind: 'question' | 'practice';
			prompt: string;
			options: string[];
	  };

export type MessagePart =
	| { type: 'data-reaction'; data: Reaction }
	| { type: 'text'; text: string }
	| { type: 'data-widget'; data: ChatWidget }
	| { type: 'data-context'; data: MessageContext };
