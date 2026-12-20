import type { Attachment } from 'svelte/attachments';

/** The fullscreen branch owns this node. Never reinsert it during teardown. */
export function portalToBody(): Attachment<HTMLElement> {
	return (node) => {
		const originalOverflow = document.body.style.overflow;
		document.body.appendChild(node);
		document.body.style.overflow = 'hidden';

		return () => {
			node.remove();
			document.body.style.overflow = originalOverflow;
		};
	};
}
