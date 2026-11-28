import type { Metadata } from "next";
import { SALE_ACTIVE, SALE_LABEL, currentPrice, formatGBP } from "@/lib/pricing";

export const metadata: Metadata = {
  title: SALE_ACTIVE
    ? `Pricing — ${SALE_LABEL}: ${formatGBP(currentPrice("monthly"))}/month or ${formatGBP(currentPrice("onetime"))} Lifetime | Insight Crypto Learning`
    : "Pricing — £5/month or £50 Lifetime | Insight Crypto Learning",
  description: SALE_ACTIVE
    ? `${SALE_LABEL}: ${formatGBP(currentPrice("monthly"))} a month or a one-off ${formatGBP(currentPrice("onetime"))} payment for the full 60-day crypto course. Preview Days 1-2 free.`
    : "Simple, honest pricing for the 60-day crypto course: £5 a month, cancel anytime, or a one-off £50 payment for ongoing access. Preview Days 1-2 free.",
  alternates: { canonical: "/pricing" },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
