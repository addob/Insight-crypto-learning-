import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkoutIntegrationIdentifier, getStripe, isStripeConfigured } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { SALE_ACTIVE } from "@/lib/pricing";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  if (!isStripeConfigured()) {
    return NextResponse.json(
      {
        error:
          "Payments are not yet configured on this site. Please check back soon, or contact us to enrol manually.",
      },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const plan = body?.plan === "onetime" ? "onetime" : "monthly";

  const stripe = getStripe()!;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const userId = (session.user as { id: string }).id;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  let customerId = user.stripeCustomerId ?? undefined;

  try {
    if (customerId) {
      // A customer ID saved while the integration was in test mode (or for
      // any other account that no longer exists in the current mode) isn't
      // valid here — test and live mode keep entirely separate customer
      // data. Detect that and fall through to creating a fresh one instead
      // of failing checkout outright.
      const stillExists = await stripe.customers
        .retrieve(customerId)
        .then((c) => !c.deleted)
        .catch(() => false);
      if (!stillExists) customerId = undefined;
    }

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customerId },
      });
    }

    const priceId = SALE_ACTIVE
      ? plan === "onetime"
        ? process.env.STRIPE_PRICE_ONETIME_SALE
        : process.env.STRIPE_PRICE_MONTHLY_SALE
      : plan === "onetime"
        ? process.env.STRIPE_PRICE_ONETIME
        : process.env.STRIPE_PRICE_MONTHLY;

    if (!priceId) {
      console.error("[stripe:checkout] missing sale price env var", { plan, saleActive: SALE_ACTIVE });
      return NextResponse.json(
        { error: "Something went wrong starting checkout. Please try again." },
        { status: 503 }
      );
    }

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: plan === "onetime" ? "payment" : "subscription",
      customer: customerId,
      // Deliberately omitted: payment_method_types. Leaving this unset lets
      // Stripe dynamically show the most relevant payment methods per
      // customer (configured from the Dashboard) rather than locking the
      // integration to cards only.
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${siteUrl}/dashboard?checkout=success`,
      cancel_url: `${siteUrl}/pricing?checkout=cancelled`,
      metadata: { userId: user.id, plan, ...(SALE_ACTIVE ? { sale: "true" } : {}) },
      subscription_data:
        plan === "monthly"
          ? { metadata: { userId: user.id, plan, ...(SALE_ACTIVE ? { sale: "true" } : {}) } }
          : undefined,
      integration_identifier: checkoutIntegrationIdentifier("insight-crypto-learning"),
      // Managed Payments (on by default for new Stripe accounts) requires
      // every product to carry an eligible tax code, which ours don't yet.
      // Disable it for this session rather than failing checkout outright —
      // the installed stripe-node version predates this param's types, so
      // it's passed through untyped per Stripe's own error-message guidance.
      ...({ managed_payments: { enabled: false } } as Record<string, unknown>),
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (err) {
    console.error("[stripe:checkout]", err);
    return NextResponse.json(
      { error: "Something went wrong starting checkout. Please try again." },
      { status: 500 }
    );
  }
}
