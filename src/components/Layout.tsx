import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import { MessageSquare, Moon, Sun, CreditCard, LogOut, Sparkles, User as UserIcon, Settings as SettingsIcon } from "lucide-react";

export default function Layout() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const navItem = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
        : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
    }`;

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-4 dark:border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Sparkles size={18} />
          </div>
          <span className="text-lg font-semibold">NovaGPT</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-3">
          <NavLink to="/chat" className={navItem} end={false}>
            <MessageSquare size={18} />
            Chat
          </NavLink>
          <NavLink to="/pricing" className={navItem}>
            <CreditCard size={18} />
            Subscription
          </NavLink>
          <NavLink to="/profile" className={navItem}>
            <UserIcon size={18} />
            Profile
          </NavLink>
          <NavLink to="/settings" className={navItem}>
            <SettingsIcon size={18} />
            Settings
          </NavLink>
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              {profile?.display_name?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{profile?.display_name ?? "User"}</p>
              <p className="truncate text-xs capitalize text-slate-500">{profile?.plan ?? "free"} plan</p>
            </div>
          </div>
          <button onClick={handleSignOut} className="btn-ghost w-full justify-start">
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Sparkles size={16} />
            </div>
            <span className="font-semibold">NovaGPT</span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="btn-ghost p-2" aria-label="Toggle theme">
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/pricing" className="btn-secondary md:hidden">
              <CreditCard size={16} />
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-hidden">
          <Outlet />
        </main>

        {/* Mobile bottom nav */}
        <nav className="flex items-center justify-around border-t border-slate-200 bg-white py-2 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          <NavLink to="/chat" className={navItem}>
            <MessageSquare size={20} />
            <span className="text-xs">Chat</span>
          </NavLink>
          <NavLink to="/profile" className={navItem}>
            <UserIcon size={20} />
            <span className="text-xs">Profile</span>
          </NavLink>
          <NavLink to="/settings" className={navItem}>
            <SettingsIcon size={20} />
            <span className="text-xs">Settings</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );
}
