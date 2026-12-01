import { useState } from "react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { getPlan } from "../lib/plans";
import { Sparkles, Mail, User as UserIcon, CreditCard, Clock, Check, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

const TRIAL_DAYS = 14;

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const plan = profile ? getPlan(profile.plan) : undefined;
  const trialStarted = profile?.trial_started_at ? new Date(profile.trial_started_at) : null;
  const trialDaysRemaining = trialStarted
    ? Math.max(0, TRIAL_DAYS - Math.floor((Date.now() - trialStarted.getTime()) / (1000 * 60 * 60 * 24)))
    : TRIAL_DAYS;

  async function handleSaveName() {
    if (!user) return;
    setSaving(true);
    setSaved(false);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() || null })
      .eq("id", user.id);
    if (!error) {
      await refreshProfile();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
    setSaving(false);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold">Profile</h1>

        {/* Avatar + name */}
        <div className="card mb-6 p-6">
          <div className="mb-4 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-600 text-xl font-semibold text-white">
              {profile?.display_name?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div>
              <p className="text-lg font-semibold">{profile?.display_name ?? "User"}</p>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Display name</label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <UserIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="input pl-9"
                  />
                </div>
                <button onClick={handleSaveName} disabled={saving} className="btn-primary">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : "Save"}
                </button>
              </div>
              {saved && <p className="mt-1.5 text-xs text-green-600">Name updated</p>}
            </div>
          </div>
        </div>

        {/* Account details */}
        <div className="card mb-6 p-6">
          <h2 className="mb-4 text-lg font-semibold">Account</h2>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                <Mail size={16} className="text-slate-500" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-slate-500">Email</p>
                <p className="text-sm font-medium">{user?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                <CreditCard size={16} className="text-slate-500" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-slate-500">Subscription</p>
                <p className="text-sm font-medium capitalize">{profile?.plan ?? "free"}</p>
              </div>
              <Link to="/pricing" className="btn-secondary text-xs">
                Change plan
              </Link>
            </div>
            {profile?.plan === "free" && (
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                  <Clock size={16} className="text-slate-500" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500">Trial days remaining</p>
                  <p className="text-sm font-medium">
                    {trialDaysRemaining} {trialDaysRemaining === 1 ? "day" : "days"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Plan features */}
        {plan && (
          <div className="card p-6">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={18} className="text-brand-600" />
              <h2 className="text-lg font-semibold capitalize">{plan.name} plan features</h2>
            </div>
            <ul className="space-y-2">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <Check size={15} className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-400" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
