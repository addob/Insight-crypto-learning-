/**
 * Site-wide sale toggle. Flip `NEXT_PUBLIC_SALE_ACTIVE` to "true"/"false" in
 * Vercel and redeploy to turn the sale on or off for new signups — it's
 * manually controlled, not date-based. A monthly subscriber who joins while
 * this is on keeps their sale-price Stripe subscription for the life of
 * that subscription even after the flag is switched off, since Stripe
 * subscriptions keep the price they were created with.
 */
export const SALE_ACTIVE = process.env.NEXT_PUBLIC_SALE_ACTIVE === "true";

export const SALE_LABEL = "January Sale";
export const SALE_PERCENT_OFF = 50;

export const PRICING = {
  monthly: { regular: 5, sale: 2.5 },
  onetime: { regular: 50, sale: 25 },
} as const;

export type PlanId = keyof typeof PRICING;

export function currentPrice(plan: PlanId): number {
  return SALE_ACTIVE ? PRICING[plan].sale : PRICING[plan].regular;
}

export function formatGBP(amount: number): string {
  return Number.isInteger(amount) ? `£${amount}` : `£${amount.toFixed(2)}`;
}
