# UniLoad Plan Stripe sandbox verification

Run from the repository root with Node 24. This example creates synthetic Stripe
sandbox records independently of the team workspace. Prices are NZD test values.

1. Open a Stripe sandbox and obtain its test secret key. In the terminal, set
   `UNILOAD_STRIPE_TEST_KEY` for the current shell using your local secret manager
   or a hidden prompt. Keep the key out of shell history, Git and chat.
2. Run `node examples/stripe-sandbox/verify.mjs`.
3. Confirm all three cycles print a pass. View the named clocks in Stripe to
   inspect the invoices and cancellations.

The script asserts a seven-day trial, no initial positive invoice, a paid invoice
at trial end, a second paid invoice at renewal, and cancellation at the end of
the period without another charge. Every run creates new sandbox records. A
failed run leaves its clock and records available for investigation.

[Stripe Billing testing](https://docs.stripe.com/billing/testing)

The app checkout and company access rules are separate integration work.

## Team web checkout

The isolated Worker exposes a sandbox checkout panel only to an authenticated
planner whose email matches `STRIPE_TEST_BILLING_EMAIL`. Configure these Worker
values for a pilot deployment:

- `STRIPE_TEST_SECRET_KEY` as a Worker secret with a sandbox key.
- `STRIPE_TEST_BILLING_EMAIL` as a Worker secret with the pilot planner email.
- `STRIPE_TEST_MONTHLY_PRICE`, `STRIPE_TEST_QUARTERLY_PRICE`, and
  `STRIPE_TEST_YEARLY_PRICE` with reusable recurring Stripe sandbox Price IDs.
  Configure one month, three months, and one year respectively.

The panel starts a Stripe-hosted seven-day trial. It is a checkout smoke test.
Checkout return URLs do not grant entitlements. Webhook processing, company
subscription reconciliation, repeat-trial prevention and the customer portal
must be implemented before using this for customer billing.

## Webhook and access validation

1. On the isolated pilot database, apply `0002_sandbox_billing.sql` once using
   the existing D1 migration workflow. Check migration state before applying it.
2. Deploy the pilot Worker. In the pilot Access application, keep the workspace
   protected and configure a separate exact-path exception for
   `/api/billing/sandbox/webhook`. The Worker verifies Stripe's signature on
   the raw payload before looking up any subscription.
3. In Stripe Sandbox, create a webhook endpoint pointing at that exact HTTPS
   path. Select `customer.subscription.created`,
   `customer.subscription.updated`, and `customer.subscription.deleted`.
   Enter its signing secret in the Worker as `STRIPE_TEST_WEBHOOK_SECRET`.
4. Set the test secret key, billing owner email and three sandbox price IDs
   listed above. Start checkout with a test card and confirm the webhook
   delivery and trialing status.
5. Set `STRIPE_TEST_ENFORCE_COMPANY` only for a disposable roster company
   with fictional data. Leave it unset for existing workspaces. Verify that
   trialing and active grant access, and canceled or expired subscriptions
   return 402 for the workspace. The billing owner can still open billing.
6. Verify period-end cancellation in the app and the subsequent webhook.
   The separate `verify.mjs` script validates Stripe renewal independently.
   No production payments or production keys are needed.

The current sandbox limits billing to one designated planner. Repeated or
concurrent Checkout sessions before the first webhook still require a
company-level reservation before this is used for self-service billing.

### Clock-backed Checkout rehearsal

Create a new customer on a Stripe Sandbox test clock. Use the exact email of the
designated planner in the disposable company. Set the customer's ID as
`STRIPE_TEST_CLOCK_CUSTOMER` on the pilot Worker. This option applies only to
`STRIPE_TEST_ENFORCE_COMPANY`. Checkout verifies the customer's email, sandbox
mode, and clock before creating a session.

An existing non-clock subscription remains separate. If it is the previous
disposable rehearsal subscription, cancel that sandbox subscription immediately
and confirm its webhook has recorded cancellation before starting Checkout on
the clock customer. Confirm the new subscription actually belongs to the clock
before advancing. Observe D1 and the workspace after the trial ends, after one
renewal, after scheduling period-end cancellation, and after the next advance
ends the subscription. Keep the test card and sandbox environment throughout.
