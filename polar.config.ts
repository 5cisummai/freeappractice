import { PRICES } from './src/lib/billing/plans';
import { defineConfig, usd } from '@polar-sh/config';

/**
 * Pricing as Code catalog for Free AP Practice.
 * Features and limits live in src/lib/billing/plans.ts; Polar only sells the product.
 *
 * Workflow (sandbox): polar auth login --sandbox && polar config validate && polar config draft && polar config publish
 */
export default defineConfig({
	products: ({ product, fixed }) => ({
		super_monthly: product('Super (Monthly)')
			.prices(fixed().amount(usd(PRICES.super.monthly)))
			.recurring('monthly'),
		super_yearly: product('Super (Yearly)')
			.prices(fixed().amount(usd(PRICES.super.yearly)))
			.recurring('yearly'),
		supporter_monthly: product('Supporter (Monthly)')
			.prices(fixed().amount(usd(PRICES.supporter.monthly)))
			.recurring('monthly'),
		supporter_yearly: product('Supporter (Yearly)')
			.prices(fixed().amount(usd(PRICES.supporter.yearly)))
			.recurring('yearly')
	})
});
