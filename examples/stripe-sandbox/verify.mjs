import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const key = process.env.UNILOAD_STRIPE_TEST_KEY;
assert(/^sk_test_[A-Za-z0-9]+$/.test(key ?? ""), "Set UNILOAD_STRIPE_TEST_KEY to a Stripe sandbox secret key.");

async function stripe(path, fields) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: fields ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: fields ? new URLSearchParams(fields) : undefined,
    signal: AbortSignal.timeout(25_000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`Stripe ${path.split("?")[0]}: ${result.error?.code ?? response.status}`);
  assert.notEqual(result.livemode, true);
  return result;
}

const day = 86_400;
async function advance(clock, timestamp) {
  await stripe(`test_helpers/test_clocks/${clock}/advance`, { frozen_time: timestamp });
  for (let attempt = 0; attempt < 100; attempt++) {
    const current = await stripe(`test_helpers/test_clocks/${clock}`);
    if (current.status === "ready") return;
    assert.equal(current.status, "advancing");
    await delay(2000);
  }
  throw new Error("Stripe test clock did not become ready.");
}

const cycles = [
  { label: "Monthly", interval: "month", count: 1, cents: 4900 },
  { label: "Quarterly", interval: "month", count: 3, cents: 13900 },
  { label: "Yearly", interval: "year", count: 1, cents: 49900 },
];

const product = await stripe("products", { name: "UniLoad Plan sandbox verification" });
for (const cycle of cycles) {
  const start = Math.floor(Date.now() / 1000);
  const clock = await stripe("test_helpers/test_clocks", { frozen_time: start, name: `UniLoad ${cycle.label}` });
  console.log(cycle.label, "test clock", clock.id);
  const customer = await stripe("customers", { test_clock: clock.id });
  const paymentMethod = await stripe("payment_methods/pm_card_visa/attach", {
    customer: customer.id,
  });
  const price = await stripe("prices", {
    product: product.id, currency: "nzd", unit_amount: cycle.cents,
    "recurring[interval]": cycle.interval, "recurring[interval_count]": cycle.count,
  });
  const subscription = await stripe("subscriptions", {
    customer: customer.id, "items[0][price]": price.id, trial_period_days: 7,
    collection_method: "charge_automatically",
    default_payment_method: paymentMethod.id,
  });
  assert.equal(subscription.status, "trialing");
  assert.equal(subscription.trial_end, start + 7 * day);

  async function assertPaidInvoices(count) {
    const invoices = await stripe(`invoices?subscription=${subscription.id}`);
    const paid = invoices.data.filter(invoice => invoice.status === "paid" && invoice.amount_paid > 0);
    assert.equal(paid.length, count);
    assert(paid.every(invoice => invoice.amount_paid === cycle.cents && invoice.currency === "nzd"));
  }

  await assertPaidInvoices(0);
  await advance(clock.id, subscription.trial_end + 2 * 3600);
  await assertPaidInvoices(1);
  const active = await stripe(`subscriptions/${subscription.id}`);
  assert.equal(active.status, "active");
  const renewal = active.items.data[0].current_period_end ?? active.current_period_end;
  await advance(clock.id, renewal + 2 * 3600);
  await assertPaidInvoices(2);
  const cancellation = await stripe(`subscriptions/${subscription.id}`, { cancel_at_period_end: "true" });
  assert.equal(cancellation.cancel_at_period_end, true);
  const end = cancellation.items.data[0].current_period_end ?? cancellation.current_period_end;
  await advance(clock.id, end + 2 * 3600);
  assert.equal((await stripe(`subscriptions/${subscription.id}`)).status, "canceled");
  await assertPaidInvoices(2);
  console.log(cycle.label, "trial, first charge, renewal, cancellation passed");
}
