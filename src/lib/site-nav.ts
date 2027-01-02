type SiteNavItem = {
	href:
		| '/'
		| 'subjects'
		| 'pricing'
		| 'live'
		| 'practice-tests'
		| 'blog'
		| 'summer'
		| 'stats'
		| 'about'
		| 'changelog'
		| 'privacy'
		| 'terms'
		| 'login'
		| 'signup';
	label: string;
};

type SiteNavGroup = {
	label: string;
	items: SiteNavItem[];
};

/** Primary links shown in the desktop and mobile topbar. */
export const topbarNavItems: SiteNavItem[] = [
	{ href: 'subjects', label: 'Subjects' },
	{ href: 'pricing', label: 'Pricing' },
	{ href: 'live', label: 'Join a quiz' }
];

export const topbarResourceItems: SiteNavItem[] = [
	{ href: 'about', label: 'About' },
	{ href: 'blog', label: 'Blog' },
	{ href: 'stats', label: 'Stats' },
	{ href: 'changelog', label: 'Changelog' }
];

export const topbarAuthItems: SiteNavItem[] = [
	{ href: 'login', label: 'Sign in' },
	{ href: 'signup', label: 'Sign up free' }
];

/** Grouped footer navigation columns. */
export const footerNavGroups: SiteNavGroup[] = [
	{
		label: 'Practice',
		items: [
			{ href: 'subjects', label: 'Subjects' },
			{ href: 'practice-tests', label: 'Practice Tests' },
			{ href: 'stats', label: 'Stats' }
		]
	},
	{
		label: 'Learn',
		items: [
			{ href: 'blog', label: 'Blog' },
			{ href: 'summer', label: 'Summer Guide' }
		]
	},
	{
		label: 'Company',
		items: [
			{ href: 'about', label: 'About' },
			{ href: 'changelog', label: 'Changelog' }
		]
	},
	{
		label: 'Legal',
		items: [
			{ href: 'privacy', label: 'Privacy' },
			{ href: 'terms', label: 'Terms' }
		]
	}
];
