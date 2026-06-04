import { useAppStore } from '@/store/useAppStore';
import type { SubscriptionTier } from '@/types';

const tierLimits: Record<SubscriptionTier, number> = {
  free: 3,
  starter: 50,
  pro: 200,
  enterprise: Infinity,
};

export default function TopBar() {
  const { user, logout } = useAppStore();
  const limit = user ? tierLimits[user.subscription_tier] : 0;
  const used = user?.monthly_job_count ?? 0;
  const pct = limit === Infinity ? 0 : Math.min(100, Math.round((used / limit) * 100));

  return (
    <header className="md:hidden bg-surface border-b border-border-subtle px-4 py-3 flex items-center justify-between">
      <a href="/digitize" className="font-display font-bold text-lg text-accent">
        Embroidery AI
      </a>
      <div className="flex items-center gap-3">
        {user && (
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-1.5 bg-elevated rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-xs text-muted">
                  {used}{limit !== Infinity && `/${limit}`}
                </span>
              </div>
            </div>
            <button
              onClick={() => {
                import('@/api/client').then((m) => m.apiGet('/auth/logout'));
                logout();
                window.location.href = '/';
              }}
              className="text-xs text-muted"
            >
              ⏻
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
