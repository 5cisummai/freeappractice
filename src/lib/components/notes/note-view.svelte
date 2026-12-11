<script lang="ts">
	import { onMount } from 'svelte';
	import { Editor, type ChainedCommands, type JSONContent } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import { Markdown } from '@tiptap/markdown';
	import CharacterCount from '@tiptap/extension-character-count';
	import Color from '@tiptap/extension-color';
	import Highlight from '@tiptap/extension-highlight';
	import Placeholder from '@tiptap/extension-placeholder';
	import { Table } from '@tiptap/extension-table';
	import TableCell from '@tiptap/extension-table-cell';
	import TableHeader from '@tiptap/extension-table-header';
	import TableRow from '@tiptap/extension-table-row';
	import TaskItem from '@tiptap/extension-task-item';
	import TaskList from '@tiptap/extension-task-list';
	import TextAlign from '@tiptap/extension-text-align';
	import { TextStyle } from '@tiptap/extension-text-style';
	import { cn } from '#lib/utils.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { detectSlashQuery, filterSlashItems, type SlashItemMeta } from './slash-menu.js';
	import type { Component } from 'svelte';
	import BoldIcon from '@lucide/svelte/icons/bold';
	import ItalicIcon from '@lucide/svelte/icons/italic';
	import StrikethroughIcon from '@lucide/svelte/icons/strikethrough';
	import CodeIcon from '@lucide/svelte/icons/code';
	import UnderlineIcon from '@lucide/svelte/icons/underline';
	import Link2Icon from '@lucide/svelte/icons/link-2';
	import HighlighterIcon from '@lucide/svelte/icons/highlighter';
	import AlignLeftIcon from '@lucide/svelte/icons/align-left';
	import AlignCenterIcon from '@lucide/svelte/icons/align-center';
	import AlignRightIcon from '@lucide/svelte/icons/align-right';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import Redo2Icon from '@lucide/svelte/icons/redo-2';
	import GripVerticalIcon from '@lucide/svelte/icons/grip-vertical';
	import TypeIcon from '@lucide/svelte/icons/type';
	import Heading1Icon from '@lucide/svelte/icons/heading-1';
	import Heading2Icon from '@lucide/svelte/icons/heading-2';
	import Heading3Icon from '@lucide/svelte/icons/heading-3';
	import ListIcon from '@lucide/svelte/icons/list';
	import ListOrderedIcon from '@lucide/svelte/icons/list-ordered';
	import ListTodoIcon from '@lucide/svelte/icons/list-todo';
	import QuoteIcon from '@lucide/svelte/icons/quote';
	import CodeXmlIcon from '@lucide/svelte/icons/code-xml';
	import MinusIcon from '@lucide/svelte/icons/minus';
	import TableIcon from '@lucide/svelte/icons/table';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';

	/**
	 * Notion-like block editor for a single note, adapted from Tiptap's
	 * Notion-like template feature set (slash menu, floating selection
	 * toolbar, block handle with turn-into/duplicate/move/delete) using free
	 * Tiptap core extensions only — no collaboration, AI, or cloud services.
	 * Content is stored as Markdown: `content` accepts a Markdown string (or
	 * legacy Tiptap JSON, converted on first edit) and `onchange` always
	 * emits Markdown serialized via @tiptap/markdown.
	 */
	type Props = {
		content?: JSONContent | string | null;
		placeholder?: string;
		editable?: boolean;
		autofocus?: boolean;
		onchange?: (content: string) => void;
		class?: string;
	};

	let {
		content = undefined,
		placeholder = "Type '/' for commands",
		editable = true,
		autofocus = false,
		onchange,
		class: className
	}: Props = $props();

	const SLASH_ITEMS: (SlashItemMeta & { icon: Component })[] = [
		{ id: 'text', label: 'Text', hint: 'Plain paragraph', keywords: ['paragraph'], icon: TypeIcon },
		{
			id: 'h1',
			label: 'Heading 1',
			hint: 'Big section heading',
			keywords: ['title', 'h1'],
			icon: Heading1Icon
		},
		{
			id: 'h2',
			label: 'Heading 2',
			hint: 'Medium heading',
			keywords: ['title', 'h2', 'subtitle'],
			icon: Heading2Icon
		},
		{
			id: 'h3',
			label: 'Heading 3',
			hint: 'Small heading',
			keywords: ['title', 'h3'],
			icon: Heading3Icon
		},
		{
			id: 'bullet',
			label: 'Bulleted list',
			hint: 'Simple list',
			keywords: ['ul', 'list'],
			icon: ListIcon
		},
		{
			id: 'ordered',
			label: 'Numbered list',
			hint: 'Steps in order',
			keywords: ['ol', 'list'],
			icon: ListOrderedIcon
		},
		{
			id: 'task',
			label: 'Task list',
			hint: 'Checkable to-dos',
			keywords: ['todo', 'checkbox', 'list'],
			icon: ListTodoIcon
		},
		{
			id: 'quote',
			label: 'Quote',
			hint: 'Capture a quote',
			keywords: ['blockquote'],
			icon: QuoteIcon
		},
		{
			id: 'code',
			label: 'Code block',
			hint: 'Fenced code',
			keywords: ['snippet', 'pre'],
			icon: CodeXmlIcon
		},
		{
			id: 'divider',
			label: 'Divider',
			hint: 'Horizontal rule',
			keywords: ['hr', 'separator'],
			icon: MinusIcon
		},
		{ id: 'table', label: 'Table', hint: '3 × 3 with header', keywords: ['grid'], icon: TableIcon }
	];

	const TEXT_COLORS = ['#b91c1c', '#d97706', '#15803d', '#1d4ed8', '#7e22ce', '#18181b'];
	const HIGHLIGHT_COLORS = ['#fde68a', '#fbcfe8', '#a5f3fc', '#bbf7d0'];

	let wrapperEl: HTMLDivElement | undefined = $state();
	let editorEl: HTMLDivElement | undefined = $state();
	let editor: Editor | null = null;

	let slash = $state({ open: false, query: '', from: 0, index: 0, x: 0, y: 0 });
	let bubble = $state({ show: false, x: 0, y: 0 });
	let linkOpen = $state(false);
	let linkUrl = $state('');
	let colorOpen = $state(false);
	let highlightOpen = $state(false);
	let grip = $state<{ from: number; to: number; x: number; y: number } | null>(null);
	let blockMenuOpen = $state(false);
	let snapshot = $state({
		canUndo: false,
		canRedo: false,
		words: 0,
		chars: 0,
		bold: false,
		italic: false,
		strike: false,
		code: false,
		underline: false,
		link: false,
		highlight: false,
		align: ''
	});

	const filteredSlash = $derived(filterSlashItems(SLASH_ITEMS, slash.query));
	const toolbarButtonClass =
		'rounded-md p-1.5 text-foreground/80 transition-colors hover:bg-accent hover:text-foreground data-[active=true]:bg-accent data-[active=true]:text-primary';

	function exec(run: (chain: ChainedCommands) => ChainedCommands) {
		if (!editor) return;
		run(editor.chain().focus()).run();
	}

	function relativePoint(clientX: number, clientY: number): { x: number; y: number } {
		const rect = wrapperEl?.getBoundingClientRect();
		return {
			x: rect ? clientX - rect.left : clientX,
			y: rect ? clientY - rect.top : clientY
		};
	}

	function syncFromEditor() {
		if (!editor) return;
		const { selection } = editor.state;
		const { from, to, empty } = selection;

		snapshot = {
			canUndo: editor.can().undo(),
			canRedo: editor.can().redo(),
			words: editor.storage.characterCount.words(),
			chars: editor.storage.characterCount.characters(),
			bold: editor.isActive('bold'),
			italic: editor.isActive('italic'),
			strike: editor.isActive('strike'),
			code: editor.isActive('code'),
			underline: editor.isActive('underline'),
			link: editor.isActive('link'),
			highlight: editor.isActive('highlight'),
			align:
				(editor.getAttributes('paragraph').textAlign as string | undefined) ??
				(editor.getAttributes('heading').textAlign as string | undefined) ??
				''
		};

		// Floating toolbar for non-empty selections.
		if (!empty && editable && editor.isFocused && !slash.open) {
			try {
				const start = editor.view.coordsAtPos(from);
				const end = editor.view.coordsAtPos(to);
				const rect = wrapperEl?.getBoundingClientRect();
				if (rect) {
					bubble = {
						show: true,
						x: Math.max(90, Math.min(rect.width - 90, (start.left + end.right) / 2 - rect.left)),
						y: start.top - rect.top - 8
					};
				}
			} catch {
				bubble.show = false;
			}
		} else if (!linkOpen && !colorOpen && !highlightOpen) {
			bubble.show = false;
		}

		// Slash menu detection.
		let slashOpen = false;
		if (editable && empty && editor.isFocused) {
			const cursor = selection.$from;
			const parent = cursor.parent;
			if (parent.isTextblock && parent.type.name !== 'codeBlock') {
				const textBefore = parent.textBetween(0, cursor.parentOffset);
				const match = detectSlashQuery(textBefore);
				if (match) {
					const slashFrom = from - cursor.parentOffset + match.slashOffset;
					try {
						const coords = editor.view.coordsAtPos(slashFrom);
						const point = relativePoint(coords.left, coords.bottom);
						const sameSlash = slash.open && slash.from === slashFrom;
						slash = {
							open: true,
							query: match.query,
							from: slashFrom,
							index: sameSlash ? slash.index : 0,
							x: point.x,
							y: point.y + 6
						};
						slashOpen = true;
					} catch {
						// Position unavailable (e.g. detached); leave menu closed.
					}
				}
			}
		}
		if (!slashOpen && slash.open) {
			slash = { ...slash, open: false, index: 0 };
		} else if (slashOpen && filteredSlash.length === 0) {
			slash = { ...slash, open: false, index: 0 };
		} else if (slashOpen && slash.index >= filteredSlash.length) {
			slash = { ...slash, index: Math.max(0, filteredSlash.length - 1) };
		}
	}

	function runSlashItem(id: string) {
		if (!editor) return;
		const from = slash.from;
		const to = editor.state.selection.from;
		editor.chain().focus().deleteRange({ from, to }).run();
		turnInto(id, from, true);
		slash = { ...slash, open: false, index: 0 };
	}

	function turnInto(id: string, pos: number, fromSlash = false) {
		if (!editor) return;
		const node = editor.state.doc.nodeAt(pos);
		if (!node) return;

		// Lists must unwrap before converting their text block.
		const listToggle: Record<string, 'bulletList' | 'orderedList' | 'taskList'> = {
			bulletList: 'bulletList',
			orderedList: 'orderedList',
			taskList: 'taskList'
		};
		const activeList = listToggle[node.type.name];
		if (activeList && id !== activeList) {
			const chain = editor.chain().focus().setTextSelection(pos);
			switch (activeList) {
				case 'bulletList':
					chain.toggleBulletList().run();
					break;
				case 'orderedList':
					chain.toggleOrderedList().run();
					break;
				case 'taskList':
					chain.toggleTaskList().run();
					break;
			}
		}

		const chain = editor.chain().focus().setTextSelection(pos);
		switch (id) {
			case 'text':
				chain.setParagraph().run();
				break;
			case 'h1':
				chain.setHeading({ level: 1 }).run();
				break;
			case 'h2':
				chain.setHeading({ level: 2 }).run();
				break;
			case 'h3':
				chain.setHeading({ level: 3 }).run();
				break;
			case 'bullet':
				chain.toggleBulletList().run();
				break;
			case 'ordered':
				chain.toggleOrderedList().run();
				break;
			case 'task':
				chain.toggleTaskList().run();
				break;
			case 'quote':
				chain.toggleBlockquote().run();
				break;
			case 'code':
				chain.toggleCodeBlock().run();
				break;
			case 'divider':
				chain.setHorizontalRule().run();
				break;
			case 'table':
				if (fromSlash) {
					chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
				}
				break;
		}
	}

	function duplicateBlock(from: number, to: number) {
		if (!editor) return;
		const node = editor.state.doc.nodeAt(from);
		if (!node) return;
		editor.chain().focus().insertContentAt(to, node.toJSON()).run();
		blockMenuOpen = false;
	}

	function deleteBlock(from: number, to: number) {
		if (!editor) return;
		const chain = editor.chain().focus().deleteRange({ from, to });
		if (editor.state.doc.childCount === 1) {
			chain.insertContentAt(0, { type: 'paragraph' });
		}
		chain.run();
		blockMenuOpen = false;
		grip = null;
	}

	function moveBlock(from: number, to: number, direction: 'up' | 'down') {
		if (!editor) return;
		const { doc } = editor.state;
		const node = doc.nodeAt(from);
		if (!node) return;
		const json = node.toJSON();
		if (direction === 'up') {
			const prev = doc.resolve(from).nodeBefore;
			if (!prev) return;
			editor
				.chain()
				.focus()
				.deleteRange({ from, to })
				.insertContentAt(from - prev.nodeSize, json)
				.run();
		} else {
			const next = doc.resolve(to).nodeAfter;
			if (!next) return;
			editor
				.chain()
				.focus()
				.deleteRange({ from, to })
				.insertContentAt(from + next.nodeSize, json)
				.run();
		}
		blockMenuOpen = false;
	}

	function onEditorMouseMove(event: MouseEvent) {
		if (!editor || !editable || blockMenuOpen) return;
		const pos = editor.view.posAtCoords({ left: event.clientX, top: event.clientY });
		if (!pos) {
			grip = null;
			return;
		}
		const resolved = editor.state.doc.resolve(pos.pos);
		if (resolved.depth < 1) {
			grip = null;
			return;
		}
		const from = resolved.before(1);
		const to = resolved.after(1);
		try {
			const coords = editor.view.coordsAtPos(from);
			const point = relativePoint(coords.left, coords.top);
			grip = { from, to, x: Math.max(0, point.x - 30), y: point.y + 2 };
		} catch {
			grip = null;
		}
	}

	function openLinkPopover() {
		if (!editor) return;
		linkUrl = (editor.getAttributes('link').href as string | undefined) ?? '';
		linkOpen = true;
		colorOpen = false;
		highlightOpen = false;
	}

	function applyLink() {
		if (!editor) return;
		const raw = linkUrl.trim();
		linkOpen = false;
		if (!raw) {
			exec((chain) => chain.unsetLink());
			return;
		}
		const href =
			/^[a-z][a-z0-9+.-]*:/iu.test(raw) || raw.startsWith('/') || raw.startsWith('#')
				? raw
				: `https://${raw}`;
		exec((chain) => chain.extendMarkRange('link').setLink({ href }));
	}

	onMount(() => {
		if (!editorEl) return;

		editor = new Editor({
			element: editorEl,
			extensions: [
				StarterKit.configure({
					link: {
						openOnClick: false,
						autolink: true,
						HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' }
					},
					heading: { levels: [1, 2, 3] }
				}),
				Markdown,
				Placeholder.configure({ placeholder }),
				Highlight.configure({ multicolor: true }),
				TextStyle,
				Color,
				TextAlign.configure({ types: ['heading', 'paragraph'] }),
				TaskList,
				TaskItem.configure({ nested: true }),
				Table.configure({ resizable: true }),
				TableRow,
				TableHeader,
				TableCell,
				CharacterCount.configure({ mode: 'textSize' })
			],
			content:
				typeof content === 'string'
					? content.trim()
						? content
						: undefined
					: (content ?? undefined),
			contentType: typeof content === 'string' ? 'markdown' : 'json',
			editable,
			autofocus,
			editorProps: {
				handleKeyDown(_view, event) {
					if (!slash.open || event.isComposing) return false;
					switch (event.key) {
						case 'ArrowDown':
							slash.index = (slash.index + 1) % Math.max(1, filteredSlash.length);
							return true;
						case 'ArrowUp':
							slash.index =
								(slash.index - 1 + filteredSlash.length) % Math.max(1, filteredSlash.length);
							return true;
						case 'Enter': {
							const item = filteredSlash[slash.index];
							if (item) runSlashItem(item.id);
							return true;
						}
						case 'Escape':
							slash = { ...slash, open: false, index: 0 };
							return true;
						default:
							return false;
					}
				}
			},
			onTransaction: syncFromEditor,
			onUpdate: ({ editor: current }) => onchange?.(current.getMarkdown())
		});

		syncFromEditor();

		return () => {
			editor?.destroy();
			editor = null;
		};
	});
</script>

<div
	bind:this={wrapperEl}
	class={cn('note-view relative w-full', className)}
	onmousemove={onEditorMouseMove}
	onmouseleave={() => {
		if (!blockMenuOpen) grip = null;
	}}
	onclick={() => {
		if (!blockMenuOpen) return;
		// Clicks inside the editor close the block menu; the menu itself stops propagation.
		blockMenuOpen = false;
	}}
	role="presentation"
>
	<div bind:this={editorEl} class="min-h-56 py-2 pl-10"></div>

	{#if grip && editable}
		<button
			type="button"
			aria-label="Block actions"
			class="absolute z-20 rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
			style:left="{grip.x}px"
			style:top="{grip.y}px"
			onclick={(event) => {
				event.stopPropagation();
				blockMenuOpen = !blockMenuOpen;
			}}
			onmousedown={(event) => event.preventDefault()}
		>
			<GripVerticalIcon class="size-4" />
		</button>

		{#if blockMenuOpen}
			<div
				class="absolute z-30 w-52 rounded-xl border border-border bg-popover p-1.5 shadow-lg ring-1 ring-black/5"
				style:left="{grip.x + 24}px"
				style:top="{grip.y}px"
				role="menu"
				tabindex="-1"
				onkeydown={(event) => {
					if (event.key === 'Escape') blockMenuOpen = false;
				}}
				onclick={(event) => event.stopPropagation()}
				onmousedown={(event) => event.stopPropagation()}
			>
				<p class="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">Turn into</p>
				{#each SLASH_ITEMS.filter((item) => item.id !== 'divider' && item.id !== 'table') as item (item.id)}
					{@const Icon = item.icon}
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent"
						onclick={() => {
							turnInto(item.id, grip?.from ?? 0);
							blockMenuOpen = false;
						}}
					>
						<Icon class="size-4 text-muted-foreground" />
						{item.label}
					</button>
				{/each}
				<div class="my-1.5 h-px bg-border"></div>
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent"
					onclick={() => grip && duplicateBlock(grip.from, grip.to)}
				>
					<CopyIcon class="size-4 text-muted-foreground" /> Duplicate
				</button>
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent"
					onclick={() => grip && moveBlock(grip.from, grip.to, 'up')}
				>
					<ArrowUpIcon class="size-4 text-muted-foreground" /> Move up
				</button>
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent"
					onclick={() => grip && moveBlock(grip.from, grip.to, 'down')}
				>
					<ArrowDownIcon class="size-4 text-muted-foreground" /> Move down
				</button>
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-destructive transition-colors hover:bg-accent"
					onclick={() => grip && deleteBlock(grip.from, grip.to)}
				>
					<Trash2Icon class="size-4" /> Delete
				</button>
			</div>
		{/if}
	{/if}

	{#if slash.open && filteredSlash.length > 0}
		<div
			class="absolute z-30 w-64 rounded-xl border border-border bg-popover p-1.5 shadow-lg ring-1 ring-black/5"
			style:left="{slash.x}px"
			style:top="{slash.y}px"
			role="listbox"
			aria-label="Insert block"
		>
			{#each filteredSlash as item, index (item.id)}
				{@const Icon = item.icon}
				<button
					type="button"
					role="option"
					aria-selected={index === slash.index}
					class={cn(
						'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent',
						index === slash.index && 'bg-accent'
					)}
					onmousedown={(event) => {
						event.preventDefault();
						slash.index = index;
						runSlashItem(item.id);
					}}
					onmouseenter={() => (slash.index = index)}
				>
					<Icon class="size-4 shrink-0 text-muted-foreground" />
					<span class="min-w-0">
						<span class="block truncate font-medium">{item.label}</span>
						<span class="block truncate text-xs text-muted-foreground">{item.hint}</span>
					</span>
				</button>
			{/each}
		</div>
	{/if}

	{#if bubble.show && editable}
		<div
			class="absolute z-30 -translate-x-1/2 -translate-y-full"
			style:left="{bubble.x}px"
			style:top="{bubble.y}px"
		>
			<div
				class="relative flex items-center gap-0.5 rounded-xl border border-border bg-popover p-1 shadow-lg ring-1 ring-black/5"
				role="toolbar"
				aria-label="Text formatting"
				tabindex="-1"
				onmousedown={(event) => {
					if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
				}}
			>
				<button
					type="button"
					aria-label="Bold"
					class={toolbarButtonClass}
					data-active={snapshot.bold}
					onclick={() => exec((chain) => chain.toggleBold())}><BoldIcon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Italic"
					class={toolbarButtonClass}
					data-active={snapshot.italic}
					onclick={() => exec((chain) => chain.toggleItalic())}
					><ItalicIcon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Underline"
					class={toolbarButtonClass}
					data-active={snapshot.underline}
					onclick={() => exec((chain) => chain.toggleUnderline())}
					><UnderlineIcon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Strikethrough"
					class={toolbarButtonClass}
					data-active={snapshot.strike}
					onclick={() => exec((chain) => chain.toggleStrike())}
					><StrikethroughIcon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Code"
					class={toolbarButtonClass}
					data-active={snapshot.code}
					onclick={() => exec((chain) => chain.toggleCode())}><CodeIcon class="size-4" /></button
				>
				<span class="mx-0.5 h-5 w-px bg-border"></span>
				<button
					type="button"
					aria-label="Link"
					class={toolbarButtonClass}
					data-active={snapshot.link}
					onclick={() => {
						if (linkOpen) {
							linkOpen = false;
						} else {
							openLinkPopover();
						}
					}}
				>
					<Link2Icon class="size-4" />
				</button>
				<div class="relative">
					<button
						type="button"
						aria-label="Text color"
						class={toolbarButtonClass}
						onclick={() => {
							colorOpen = !colorOpen;
							linkOpen = false;
							highlightOpen = false;
						}}
					>
						<span class="flex flex-col items-center">
							<span class="text-xs leading-none font-bold">A</span>
							<span class="mt-0.5 h-0.5 w-3 rounded-full bg-red-500"></span>
						</span>
					</button>
					{#if colorOpen}
						<div
							class="absolute top-full left-1/2 z-10 mt-2 flex -translate-x-1/2 gap-1 rounded-lg border border-border bg-popover p-1.5 shadow-lg"
						>
							{#each TEXT_COLORS as color (color)}
								<button
									type="button"
									aria-label="Set text color"
									class="size-5 rounded-full border border-border transition-transform hover:scale-110"
									style:background-color={color}
									onclick={() => {
										exec((chain) => chain.setColor(color));
										colorOpen = false;
									}}
								></button>
							{/each}
							<button
								type="button"
								class="rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent"
								onclick={() => {
									exec((chain) => chain.unsetColor());
									colorOpen = false;
								}}
							>
								Reset
							</button>
						</div>
					{/if}
				</div>
				<div class="relative">
					<button
						type="button"
						aria-label="Highlight"
						class={toolbarButtonClass}
						data-active={snapshot.highlight}
						onclick={() => {
							highlightOpen = !highlightOpen;
							linkOpen = false;
							colorOpen = false;
						}}
					>
						<HighlighterIcon class="size-4" />
					</button>
					{#if highlightOpen}
						<div
							class="absolute top-full left-1/2 z-10 mt-2 flex -translate-x-1/2 gap-1 rounded-lg border border-border bg-popover p-1.5 shadow-lg"
						>
							{#each HIGHLIGHT_COLORS as color (color)}
								<button
									type="button"
									aria-label="Set highlight"
									class="size-5 rounded-full border border-border transition-transform hover:scale-110"
									style:background-color={color}
									onclick={() => {
										exec((chain) => chain.setHighlight({ color }));
										highlightOpen = false;
									}}
								></button>
							{/each}
							<button
								type="button"
								class="rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent"
								onclick={() => {
									exec((chain) => chain.unsetHighlight());
									highlightOpen = false;
								}}
							>
								Reset
							</button>
						</div>
					{/if}
				</div>
				<span class="mx-0.5 h-5 w-px bg-border"></span>
				<button
					type="button"
					aria-label="Align left"
					class={toolbarButtonClass}
					data-active={snapshot.align === 'left'}
					onclick={() => exec((chain) => chain.setTextAlign('left'))}
					><AlignLeftIcon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Align center"
					class={toolbarButtonClass}
					data-active={snapshot.align === 'center'}
					onclick={() => exec((chain) => chain.setTextAlign('center'))}
					><AlignCenterIcon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Align right"
					class={toolbarButtonClass}
					data-active={snapshot.align === 'right'}
					onclick={() => exec((chain) => chain.setTextAlign('right'))}
					><AlignRightIcon class="size-4" /></button
				>
				<span class="mx-0.5 h-5 w-px bg-border"></span>
				<button
					type="button"
					aria-label="Undo"
					class={toolbarButtonClass}
					data-active={false}
					disabled={!snapshot.canUndo}
					onclick={() => exec((chain) => chain.undo())}><Undo2Icon class="size-4" /></button
				>
				<button
					type="button"
					aria-label="Redo"
					class={toolbarButtonClass}
					data-active={false}
					disabled={!snapshot.canRedo}
					onclick={() => exec((chain) => chain.redo())}><Redo2Icon class="size-4" /></button
				>

				{#if linkOpen}
					<div
						class="absolute top-full left-1/2 z-10 mt-2 flex w-64 -translate-x-1/2 items-center gap-1.5 rounded-lg border border-border bg-popover p-1.5 shadow-lg"
					>
						<input
							type="url"
							placeholder="Paste a link…"
							class="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-ring"
							bind:value={linkUrl}
							onkeydown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									applyLink();
								}
								if (event.key === 'Escape') {
									linkOpen = false;
								}
							}}
						/>
						<Button type="button" size="sm" onclick={applyLink}>Apply</Button>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
