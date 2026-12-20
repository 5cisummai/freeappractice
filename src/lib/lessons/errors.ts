export class LessonNotFoundError extends Error {
	constructor(message = 'Lesson not found') {
		super(message);
		this.name = 'LessonNotFoundError';
	}
}

export class LessonAccessError extends Error {
	constructor(message = 'Lesson unavailable') {
		super(message);
		this.name = 'LessonAccessError';
	}
}

export class LessonValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'LessonValidationError';
	}
}
