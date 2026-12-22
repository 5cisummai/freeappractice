/** Past-due subscriptions keep access for this long after pastDueSince. */
export const PAST_DUE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

/** Array order is tier rank, lowest first. */
export const PLANS = ['free', 'super', 'supporter'] as const;
export type Plan = (typeof PLANS)[number];

export type Feature = 'dickie' | 'studyPlans' | 'memory';
export type Limit = 'monthlyCredits';

type PlanDefinition = {
	label: string;
	features: Record<Feature, boolean>;
	/** null = unlimited. */
	limits: Record<Limit, number | null>;
};

export const PRICES = {
	super: { monthly: 9, yearly: 79 },
	supporter: { monthly: 12, yearly: 99 }
} as const;

const superBenefits = {
	features: { dickie: true, studyPlans: true, memory: true },
	limits: { monthlyCredits: 200 }
} as const;

export const PLAN_DEFINITIONS = {
	free: {
		label: 'Free',
		features: { dickie: false, studyPlans: false, memory: false },
		limits: { monthlyCredits: 0 }
	},
	super: { label: 'Super', ...superBenefits },
	supporter: { label: 'Supporter', ...superBenefits }
} as const satisfies Record<Plan, PlanDefinition>;

/** Return whether a feature is available under the given plan. */
export function planHasFeature(plan: Plan, feature: Feature): boolean {
	return PLAN_DEFINITIONS[plan].features[feature];
}

/** Return a numeric limit for the plan, or null when unlimited. */
export function planLimit(plan: Plan, limit: Limit): number | null {
	return PLAN_DEFINITIONS[plan].limits[limit];
}

/** True for every plan that is not Free. */
export function isPaidPlan(plan: Plan): boolean {
	return plan !== 'free';
}

/** Pick the highest-ranked plan; Free when the list is empty. */
export function highestPlan(plans: readonly Plan[]): Plan {
	let best: Plan = 'free';
	let bestRank = -1;
	for (const plan of plans) {
		const rank = PLANS.indexOf(plan);
		if (rank > bestRank) {
			best = plan;
			bestRank = rank;
		}
	}
	return best;
}

/** Validate a plan string read from the database. */
export function isPlan(value: string): value is Plan {
	return (PLANS as readonly string[]).includes(value);
}
