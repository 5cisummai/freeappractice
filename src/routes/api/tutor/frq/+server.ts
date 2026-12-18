import { handleTutorChat } from '#lib/tutor/chat.server.js';

export const POST = handleTutorChat({ kind: 'frq' });
