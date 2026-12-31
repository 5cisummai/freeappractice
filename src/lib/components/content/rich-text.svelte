<script lang="ts">
	import 'katex/dist/katex.min.css';
	import 'highlight.js/styles/rose-pine-dawn.min.css';
	import { renderRichTextHtml, type RichTextCitation } from '#lib/content/render-rich-text.js';
	import { toast } from 'svelte-sonner';

	let {
		text = '',
		inline = false,
		blocks = false,
		citations = [],
		class: className = ''
	}: {
		text: string;
		inline?: boolean;
		blocks?: boolean;
		citations?: RichTextCitation[];
		class?: string;
	} = $props();

	const renderedHtml = $derived(renderRichTextHtml(text, { blocks, citations }));

	const languageExtensions: Record<string, string> = {
		bash: 'sh',
		sh: 'sh',
		c: 'c',
		cpp: 'cpp',
		css: 'css',
		go: 'go',
		html: 'html',
		java: 'java',
		js: 'js',
		javascript: 'js',
		json: 'json',
		jsx: 'jsx',
		markdown: 'md',
		md: 'md',
		py: 'py',
		python: 'py',
		rb: 'rb',
		ruby: 'rb',
		rs: 'rs',
		rust: 'rs',
		shell: 'sh',
		sql: 'sql',
		svelte: 'svelte',
		tsx: 'tsx',
		ts: 'ts',
		typescript: 'ts',
		xml: 'xml',
		yaml: 'yml',
		yml: 'yml'
	};

	function copyText(value: string): Promise<void> {
		if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);

		const textarea = document.createElement('textarea');
		textarea.value = value;
		textarea.setAttribute('readonly', '');
		textarea.style.position = 'fixed';
		textarea.style.opacity = '0';
		document.body.appendChild(textarea);
		textarea.select();
		const copied = document.execCommand('copy');
		textarea.remove();
		return copied ? Promise.resolve() : Promise.reject(new Error('Copy failed'));
	}

	function downloadCode(value: string, language: string): void {
		const extension = languageExtensions[language] ?? 'txt';
		const link = document.createElement('a');
		const url = URL.createObjectURL(new Blob([value], { type: 'text/plain;charset=utf-8' }));
		link.href = url;
		link.download = `code.${extension}`;
		link.style.display = 'none';
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 0);
	}

	function expandCodeBlock(codeBlock: HTMLElement): void {
		const existingDialog = codeBlock.closest<HTMLDialogElement>('dialog[data-code-dialog]');
		if (existingDialog) {
			existingDialog.close();
			return;
		}

		const dialog = document.createElement('dialog');
		dialog.dataset.codeDialog = '';
		dialog.setAttribute('aria-label', 'Expanded code');
		dialog.className = `${richTextClass} fixed m-auto max-h-[85vh] w-[min(90vw,72rem)] max-w-none overflow-hidden rounded-xl bg-transparent p-0 backdrop:bg-black/50`;
		const expanded = codeBlock.cloneNode(true) as HTMLElement;
		expanded.classList.add('!m-0', 'flex', 'max-h-[85vh]', 'flex-col');
		expanded.querySelector('pre')?.classList.add('overflow-auto');
		const closeButton = expanded.querySelector<HTMLButtonElement>(
			'[data-rich-code-action="expand"]'
		);
		closeButton?.setAttribute('aria-label', 'Close expanded code');
		closeButton?.setAttribute('title', 'Close');
		if (closeButton) closeButton.innerHTML = '<span aria-hidden="true">&#10005;</span>';
		dialog.appendChild(expanded);
		dialog.addEventListener('click', (event) => {
			if (event.target === dialog) dialog.close();
			else void handleCodeAction(event);
		});
		dialog.addEventListener('close', () => dialog.remove(), { once: true });
		document.body.appendChild(dialog);
		dialog.showModal();
		closeButton?.focus();
	}

	async function handleCodeAction(event: MouseEvent): Promise<void> {
		if (!blocks || !(event.target instanceof Element)) return;
		const button = event.target.closest<HTMLButtonElement>('[data-rich-code-action]');
		const codeBlock = button?.closest<HTMLElement>('[data-rich-code-block]');
		if (!button || !codeBlock) return;

		event.preventDefault();
		const code = codeBlock.querySelector('code')?.textContent ?? '';
		const action = button.dataset.richCodeAction;
		const language = codeBlock.dataset.language ?? 'text';
		const originalLabel = button.getAttribute('aria-label') ?? '';

		try {
			if (action === 'copy') {
				await copyText(code);
				toast.success('Code copied.');
				button.setAttribute('aria-label', 'Copied');
				button.setAttribute('title', 'Copied');
				setTimeout(() => {
					if (!button.isConnected) return;
					button.setAttribute('aria-label', originalLabel);
					button.setAttribute('title', originalLabel);
				}, 1200);
			} else if (action === 'download') {
				downloadCode(code, language);
				toast.success('Code downloaded.');
			} else if (action === 'expand') {
				await expandCodeBlock(codeBlock);
			}
		} catch {
			const message =
				action === 'copy'
					? 'Could not copy the code.'
					: action === 'download'
						? 'Could not download the code.'
						: 'Could not expand the code.';
			toast.error(message);
		}
	}

	function attachCodeActions(node: HTMLElement): () => void {
		const handleClick = (event: MouseEvent) => void handleCodeAction(event);
		node.addEventListener('click', handleClick);
		return () => node.removeEventListener('click', handleClick);
	}

	const richTextClass = [
		'rich-text',
		'max-w-full',
		'min-w-0',
		'[&_p]:mb-2',
		'[&_p:last-child]:mb-0',
		'[&_pre]:my-2',
		'[&_pre]:max-w-full',
		'[&_pre]:overflow-x-auto',
		'[&_pre]:rounded-lg',
		'[&_pre]:p-0',
		'[&_pre]:text-[0.8125rem]',
		'[&_pre]:leading-relaxed',
		'[&_pre_code.hljs]:rounded-[inherit]',
		'[&_pre_code.hljs]:!bg-transparent',
		'[&_code.hljs]:!bg-transparent',
		'[&_code]:font-mono',
		'[&_code]:text-[0.8125rem]',
		'[&_code:not(pre_code)]:rounded',
		'[&_code:not(pre_code)]:bg-muted',
		'[&_code:not(pre_code)]:px-1.5',
		'[&_code:not(pre_code)]:py-0.5',
		'[&_ul]:my-1',
		'[&_ul]:list-disc',
		'[&_ul]:pl-6',
		'[&_ol]:my-1',
		'[&_ol]:list-decimal',
		'[&_ol]:pl-6',
		'[&_li]:mb-0.5',
		'[&_strong]:font-semibold',
		'[&_em]:italic',
		'[&_a]:underline',
		'[&_a]:underline-offset-2',
		'[&_a]:transition-opacity',
		'[&_a:hover]:opacity-70',
		'[&_a.rich-citation]:inline-flex',
		'[&_a.rich-citation]:items-center',
		'[&_a.rich-citation]:gap-1',
		'[&_a.rich-citation_img]:size-3.5',
		'[&_a.rich-citation_img]:rounded-sm',
		'[&_a.rich-citation]:align-middle',
		'[&_a.rich-citation]:rounded-full',
		'[&_a.rich-citation]:bg-muted',
		'[&_a.rich-citation]:px-2',
		'[&_a.rich-citation]:py-0.5',
		'[&_a.rich-citation]:text-xs',
		'[&_a.rich-citation]:font-medium',
		'[&_a.rich-citation]:text-muted-foreground',
		'[&_a.rich-citation]:no-underline',
		'[&_blockquote]:my-2',
		'[&_blockquote]:border-l-4',
		'[&_blockquote]:border-border',
		'[&_blockquote]:pl-4',
		'[&_blockquote]:text-muted-foreground',
		'[&_blockquote]:italic',
		'[&_h1]:mt-4',
		'[&_h1]:mb-2',
		'[&_h1]:text-2xl',
		'[&_h1]:font-bold',
		'[&_h2]:mt-3',
		'[&_h2]:mb-2',
		'[&_h2]:text-xl',
		'[&_h2]:font-bold',
		'[&_h3]:mt-3',
		'[&_h3]:mb-1',
		'[&_h3]:text-lg',
		'[&_h3]:font-semibold',
		'[&_h4]:mt-2',
		'[&_h4]:mb-1',
		'[&_h4]:text-base',
		'[&_h4]:font-semibold',
		'[&_hr]:my-4',
		'[&_hr]:border-border',
		'[&_table]:my-2',
		'[&_table]:w-full',
		'[&_table]:border-collapse',
		'[&_table]:text-sm',
		'[&_th]:border',
		'[&_th]:border-border',
		'[&_th]:bg-muted',
		'[&_th]:px-3',
		'[&_th]:py-1.5',
		'[&_th]:text-left',
		'[&_th]:font-semibold',
		'[&_td]:border',
		'[&_td]:border-border',
		'[&_td]:px-3',
		'[&_td]:py-1.5',
		'[&_.math-block]:my-3',
		'[&_.math-block]:overflow-x-auto',
		'[&_.math-block]:text-center',
		'[&_.math-inline]:inline',
		'[&_.katex-display]:m-0',
		'[&_.rich-code-block]:my-3',
		'[&_.rich-code-block]:w-full',
		'[&_.rich-code-block]:max-w-full',
		'[&_.rich-code-block]:min-w-0',
		'[&_.rich-code-block]:overflow-hidden',
		'[&_.rich-code-block]:rounded-xl',
		'[&_.rich-code-block]:bg-card',
		'[&_.rich-code-block]:text-card-foreground',
		'[&_.rich-code-block]:shadow-xs',
		'[&_.rich-code-block]:ring-1',
		'[&_.rich-code-block]:ring-foreground/10',
		'[&_.rich-code-toolbar]:flex',
		'[&_.rich-code-toolbar]:min-w-0',
		'[&_.rich-code-toolbar]:items-center',
		'[&_.rich-code-toolbar]:justify-between',
		'[&_.rich-code-toolbar]:gap-2',
		'[&_.rich-code-toolbar]:border-b',
		'[&_.rich-code-toolbar]:border-border/60',
		'[&_.rich-code-toolbar]:font-sans',
		'[&_.rich-code-toolbar]:px-4',
		'[&_.rich-code-toolbar]:py-2.5',
		'[&_.rich-code-language]:min-w-0',
		'[&_.rich-code-language]:truncate',
		'[&_.rich-code-language]:text-sm',
		'[&_.rich-code-language]:font-medium',
		'[&_.rich-code-language]:tracking-normal',
		'[&_.rich-code-language]:text-muted-foreground',
		'[&_.rich-code-actions]:flex',
		'[&_.rich-code-actions]:shrink-0',
		'[&_.rich-code-actions]:items-center',
		'[&_.rich-code-actions]:gap-1',
		'[&_.rich-code-action]:inline-flex',
		'[&_.rich-code-action]:items-center',
		'[&_.rich-code-action]:gap-1.5',
		'[&_.rich-code-action]:rounded-md',
		'[&_.rich-code-action]:px-2',
		'[&_.rich-code-action]:py-1',
		'[&_.rich-code-action]:text-sm',
		'[&_.rich-code-action]:font-medium',
		'[&_.rich-code-action]:text-muted-foreground',
		'[&_.rich-code-action:hover]:bg-muted',
		'[&_.rich-code-action:hover]:text-foreground',
		'[&_.rich-code-action_svg]:size-4',
		'[&_.rich-code-action-icon]:px-1.5',
		'[&_.rich-code-action-label]:leading-none',
		'[&_pre.rich-code-pre]:m-0',
		'[&_pre.rich-code-pre]:min-w-0',
		'[&_pre.rich-code-pre]:flex-1',
		'[&_pre.rich-code-pre]:overflow-x-auto',
		'[&_pre.rich-code-pre]:rounded-none',
		'[&_pre.rich-code-pre]:bg-transparent',
		'[&_pre.rich-code-pre]:py-4',
		'[&_pre.rich-code-pre]:pr-4',
		'[&_pre.rich-code-pre]:pl-3',
		'[&_pre.rich-code-pre]:font-mono',
		'[&_pre.rich-code-pre]:text-[0.8125rem]',
		'[&_pre.rich-code-pre]:leading-[1.6]',
		'[&_pre.rich-code-pre_code.hljs]:bg-transparent',
		'[&_pre.rich-code-pre_code.hljs]:p-0',
		'[&_pre.rich-code-pre_code.hljs]:font-[inherit]',
		'[&_pre.rich-code-pre_code.hljs]:text-[length:inherit]',
		'[&_pre.rich-code-pre_code.hljs]:leading-[inherit]'
	].join(' ');
</script>

{#if inline}
	<span class={[richTextClass, className]} {@attach attachCodeActions}>{@html renderedHtml}</span>
{:else}
	<div class={[richTextClass, className]} {@attach attachCodeActions}>{@html renderedHtml}</div>
{/if}
