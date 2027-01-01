import type { D1Database } from "./teamStore";

export interface SandboxBillingEnv {
  STRIPE_TEST_SECRET_KEY?: string;
  STRIPE_TEST_WEBHOOK_SECRET?: string;
  STRIPE_TEST_ENFORCE_COMPANY?: string;
  STRIPE_TEST_CLOCK_CUSTOMER?: string;
  STRIPE_TEST_BILLING_EMAIL?: string;
  STRIPE_TEST_MONTHLY_PRICE?: string;
  STRIPE_TEST_QUARTERLY_PRICE?: string;
  STRIPE_TEST_YEARLY_PRICE?: string;
}

export function sandboxBillingEnabled(env: SandboxBillingEnv, email: string) {
  return Boolean(
    /^sk_test_[A-Za-z0-9]+$/.test(env.STRIPE_TEST_SECRET_KEY ?? "") &&
    env.STRIPE_TEST_BILLING_EMAIL?.trim().toLowerCase() === email &&
    [env.STRIPE_TEST_MONTHLY_PRICE, env.STRIPE_TEST_QUARTERLY_PRICE, env.STRIPE_TEST_YEARLY_PRICE]
      .every(price => /^price_[A-Za-z0-9]+$/.test(price ?? "")),
  );
}

export async function createSandboxCheckout(
  env: SandboxBillingEnv, cycle: string, origin: string, company: string, email: string,
  attempt?: string,
) {
  if (!sandboxBillingEnabled(env, email)) throw new Error("Sandbox billing is disabled.");
  const price = cycle === "monthly" ? env.STRIPE_TEST_MONTHLY_PRICE
    : cycle === "quarterly" ? env.STRIPE_TEST_QUARTERLY_PRICE
    : env.STRIPE_TEST_YEARLY_PRICE;
  const params = new URLSearchParams({
    mode: "subscription",
    customer_email: email,
    client_reference_id: company,
    "subscription_data[metadata][company]": company,
    "subscription_data[metadata][uniload_sandbox]": "1",
    "subscription_data[trial_period_days]": "7",
    payment_method_collection: "always",
    "line_items[0][price]": price!,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/?billing=checkout-complete`,
    cancel_url: `${origin}/?billing=checkout-canceled`,
  });
  const clockCustomer = env.STRIPE_TEST_CLOCK_CUSTOMER?.trim();
  if (clockCustomer && env.STRIPE_TEST_ENFORCE_COMPANY === company) {
    if (!/^cus_[A-Za-z0-9]+$/.test(clockCustomer)) throw new Error("Invalid sandbox customer ID.");
    const response = await fetch(`https://api.stripe.com/v1/customers/${clockCustomer}`, {
      headers: { Authorization: `Bearer ${env.STRIPE_TEST_SECRET_KEY}` },
      signal: AbortSignal.timeout(12_000),
    });
    const customer = await response.json() as { livemode?: boolean; email?: string; test_clock?: string };
    if (!response.ok || customer.livemode !== false || !customer.test_clock?.startsWith("clock_") ||
        customer.email?.trim().toLowerCase() !== email)
      throw new Error("Checkout requires a matching Stripe sandbox customer with a test clock.");
    params.delete("customer_email");
    params.set("customer", clockCustomer);
  }
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.STRIPE_TEST_SECRET_KEY}`,
      ...(attempt && { "Idempotency-Key": attempt }),
    },
    body: params,
    signal: AbortSignal.timeout(12_000),
  });
  const session = await response.json() as { livemode?: boolean; url?: string };
  if (!response.ok || session.livemode !== false || !session.url ||
      new URL(session.url).origin !== "https://checkout.stripe.com") {
    throw new Error("Stripe sandbox checkout could not be created.");
  }
  return { url: session.url };
}


type BillingRow = {
  id: string;
  status: string;
  access_until: number;
  cancel_pending: number;
};

export async function billingSubscription(db: D1Database, company: string) {
  return db.prepare(`SELECT id, status, access_until, cancel_pending
    FROM sandbox_subscriptions WHERE company = ?
    ORDER BY CASE WHEN status IN ('trialing', 'active') THEN 0 ELSE 1 END,
    access_until DESC, id DESC LIMIT 1`).bind(company).first<BillingRow>();
}

export async function cancelSandboxSubscription(env: SandboxBillingEnv, id: string) {
  const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.STRIPE_TEST_SECRET_KEY}` },
    body: new URLSearchParams({ cancel_at_period_end: "true" }),
    signal: AbortSignal.timeout(12_000),
  });
  const subscription = await response.json() as { livemode?: boolean; cancel_at_period_end?: boolean };
  if (!response.ok || subscription.livemode !== false || subscription.cancel_at_period_end !== true)
    throw new Error("Cancellation could not be scheduled.");
  return { cancelPending: true };
}

async function hasValidSignature(raw: string, header: string, secret: string) {
  const parts = header.split(",").map(part => part.trim());
  const timestamp = parts.find(part => part.startsWith("t="))?.slice(2);
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const part of parts) {
    const hex = part.slice(3);
    if (!part.startsWith("v1=") || !/^[0-9a-f]{64}$/.test(hex)) continue;
    const bytes = Uint8Array.from(hex.match(/../g)!, pair => parseInt(pair, 16));
    if (await crypto.subtle.verify("HMAC", key, bytes, encoder.encode(`${timestamp}.${raw}`))) return true;
  }
  return false;
}

type StripeSubscription = {
  id: string;
  status: string;
  livemode: boolean;
  metadata?: { company?: string; uniload_sandbox?: string };
  trial_end?: number;
  current_period_end?: number;
  items?: { data?: Array<{ current_period_end?: number }> };
  cancel_at_period_end?: boolean;
};

export async function receiveSandboxWebhook(
  request: Request, env: SandboxBillingEnv, db: D1Database,
) {
  const webhookSecret = env.STRIPE_TEST_WEBHOOK_SECRET;
  const apiKey = env.STRIPE_TEST_SECRET_KEY;
  const webhookConfiguration = !webhookSecret ? "missing"
    : webhookSecret.startsWith("whsec_") ? "valid_prefix" : "invalid_prefix";
  const apiConfiguration = !apiKey ? "missing"
    : /^sk_test_[A-Za-z0-9]+$/.test(apiKey) ? "valid_format" : "invalid_format";
  if (webhookConfiguration !== "valid_prefix" || apiConfiguration !== "valid_format") {
    console.warn("Stripe sandbox webhook configuration rejected", { webhookConfiguration, apiConfiguration });
    return 404;
  }
  const raw = await request.text();
  if (!await hasValidSignature(raw, request.headers.get("stripe-signature") ?? "", webhookSecret!))
    return 400;
  const event = JSON.parse(raw) as {
    type: string; livemode: boolean; created: number; data: { object: StripeSubscription };
  };
  if (event.livemode !== false) return 400;
  if (!["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type))
    return 200;
  const incoming = event.data.object;
  if (incoming.metadata?.uniload_sandbox !== "1" || !incoming.metadata.company) return 200;
  const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(incoming.id)}`, {
    headers: { Authorization: `Bearer ${env.STRIPE_TEST_SECRET_KEY}` },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Stripe subscription reconciliation failed.");
  const current = await response.json() as StripeSubscription;
  if (current.livemode !== false || current.metadata?.uniload_sandbox !== "1" ||
      current.metadata.company !== incoming.metadata.company) return 400;
  const until = current.status === "trialing" ? current.trial_end
    : current.items?.data?.[0]?.current_period_end ?? current.current_period_end;
  await db.prepare(`INSERT INTO sandbox_subscriptions (id, company, status, access_until, cancel_pending, event_created)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET status = excluded.status, access_until = excluded.access_until,
      cancel_pending = excluded.cancel_pending, event_created = excluded.event_created
    WHERE excluded.event_created >= sandbox_subscriptions.event_created
      AND (sandbox_subscriptions.status != 'canceled' OR excluded.status = 'canceled')`)
    .bind(current.id, current.metadata.company, current.status, until ?? 0,
      Number(current.status !== "canceled" && current.cancel_at_period_end === true), event.created).run();
  return 200;
}
