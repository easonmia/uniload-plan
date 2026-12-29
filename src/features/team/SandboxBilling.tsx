import { useEffect, useState } from "react";
import { cancelSandboxCheckout, sandboxBillingStatus, startSandboxCheckout } from "./teamApi";

const cycles = ["monthly", "quarterly", "yearly"] as const;
const labels = { monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly" };

export function SandboxBilling() {
  const [enabled, setEnabled] = useState(false);
  const [subscription, setSubscription] = useState<Awaited<ReturnType<typeof sandboxBillingStatus>>["subscription"]>(null);
  const [cancelPending, setCancelPending] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    void sandboxBillingStatus().then(status => {
      if (mounted) {
        setEnabled(status.enabled);
        setSubscription(status.subscription);
      }
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  async function checkout(cycle: typeof cycles[number]) {
    setPending(true);
    setFailed(false);
    try {
      const { url } = await startSandboxCheckout(cycle);
      window.location.assign(url);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  async function cancel() {
    if (!window.confirm("Cancel this test subscription at the end of the current period?")) return;
    setPending(true);
    setFailed(false);
    try {
      await cancelSandboxCheckout();
      setCancelPending(true);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  if (!enabled) return null;
  return <section aria-label="Stripe sandbox subscriptions">
    <strong>Stripe sandbox · 7-day trial</strong>
    {subscription && <p role="status">Status: {subscription.status}
      {subscription.status !== "canceled" && (cancelPending || subscription.cancel_pending === 1) && " · Cancellation scheduled"}
    </p>}
    {(!subscription || subscription.status === "canceled") && cycles.map(cycle => <button key={cycle} type="button" className="secondary"
      disabled={pending} onClick={() => void checkout(cycle)}>{labels[cycle]}</button>)}
    {subscription && ["trialing", "active"].includes(subscription.status) &&
      !cancelPending && !subscription.cancel_pending &&
      <button type="button" className="secondary" disabled={pending}
        onClick={() => void cancel()}>Cancel at period end</button>}
    {failed && <p role="alert">Could not complete the billing request. Please try again.</p>}
  </section>;
}
