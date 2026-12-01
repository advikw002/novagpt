import { useEffect, useState } from "react";
import { PLANS } from "../lib/plans";
import { supabase, type Subscription } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Check, Loader2, CreditCard, Receipt, Sparkles } from "lucide-react";

export default function PricingPage() {
  const { user, profile } = useAuth();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSubs() {
      if (!user) return;
      const { data } = await supabase
        .from("subscriptions")
        .select("id, user_id, plan, amount, currency, status, razorpay_payment_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setSubscriptions((data as Subscription[]) ?? []);
      setLoading(false);
    }
    loadSubs();
  }, [user]);

  async function handleSubscribe(planId: string, amount: number) {
    if (!user) return;
    setError(null);
    setProcessingPlan(planId);

    // Record a subscription (simulated checkout — no live Razorpay key in this env)
    const { data, error: insertErr } = await supabase
      .from("subscriptions")
      .insert({
        user_id: user.id,
        plan: planId,
        amount,
        currency: "INR",
        status: "active",
        razorpay_payment_id: `pay_sim_${Date.now()}`,
      })
      .select("id, user_id, plan, amount, currency, status, razorpay_payment_id, created_at")
      .maybeSingle();

    if (insertErr || !data) {
      setError("Could not complete subscription. Please try again.");
      setProcessingPlan(null);
      return;
    }

    // update profile plan
    await supabase.from("profiles").update({ plan: planId }).eq("id", user.id);

    setSubscriptions((prev) => [data as Subscription, ...prev]);
    setProcessingPlan(null);
  }

  const currentPlan = profile?.plan ?? "free";

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-3 flex justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Sparkles size={24} />
            </div>
          </div>
          <h1 className="text-3xl font-bold">Choose your plan</h1>
          <p className="mt-2 text-slate-500">
            You're currently on the <span className="font-semibold capitalize">{currentPlan}</span> plan
          </p>
        </div>

        {/* Plans grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {PLANS.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            const isProcessing = processingPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`card relative flex flex-col p-5 ${
                  plan.highlight ? "ring-2 ring-brand-500" : ""
                }`}
              >
                {plan.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-0.5 text-xs font-semibold text-white">
                    Popular
                  </div>
                )}
                <div className="mb-1 flex items-center gap-2">
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                </div>
                <p className="mb-3 text-xs text-slate-500">{plan.tagline}</p>
                <div className="mb-4">
                  <span className="text-3xl font-bold">{plan.priceLabel}</span>
                  <span className="text-sm text-slate-500">/month</span>
                </div>
                <ul className="mb-5 flex-1 space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <Check size={15} className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-400" />
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleSubscribe(plan.id, plan.price)}
                  disabled={isCurrent || isProcessing}
                  className={isCurrent ? "btn-secondary w-full" : plan.highlight ? "btn-primary w-full" : "btn-secondary w-full"}
                >
                  {isProcessing && <Loader2 size={16} className="animate-spin" />}
                  {isCurrent ? "Current plan" : "Subscribe"}
                </button>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mx-auto mt-6 max-w-md rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Billing history */}
        <div className="mt-10">
          <div className="mb-4 flex items-center gap-2">
            <Receipt size={20} className="text-slate-500" />
            <h2 className="text-xl font-semibold">Billing history</h2>
          </div>
          <div className="card overflow-hidden">
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 size={20} className="animate-spin text-slate-400" />
              </div>
            ) : subscriptions.length === 0 ? (
              <div className="flex flex-col items-center py-12 text-center">
                <CreditCard size={32} className="mb-3 text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500">No billing history yet</p>
                <p className="mt-1 text-xs text-slate-400">Subscribe to a plan to see your payments here</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-slate-500">Plan</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-500">Amount</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-500">Status</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-500">Date</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-500">Payment ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {subscriptions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="px-4 py-3 capitalize">{sub.plan}</td>
                        <td className="px-4 py-3 font-medium">
                          ₹{(sub.amount / 100).toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {new Date(sub.created_at).toLocaleDateString("en-IN", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {sub.razorpay_payment_id ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
