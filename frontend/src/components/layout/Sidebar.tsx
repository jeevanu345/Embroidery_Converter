import { useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { apiGet } from '@/api/client';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const navItems: NavItem[] = [
  { href: '/digitize', label: 'New Design', icon: '＋' },
  { href: '/jobs', label: 'Job History', icon: '☰' },
  { href: '/billing', label: 'Billing', icon: '💳' },
  { href: '/settings', label: 'Settings', icon: '⚙' },
];

export default function Sidebar() {
  const location = useLocation();
  const { user, logout } = useAppStore();

  function isActive(href: string): boolean {
    return location.pathname === href || location.pathname.startsWith(href + '/');
  }

  return (
    <aside className="hidden md:flex w-60 flex-col border-r border-border-subtle bg-surface min-h-screen">
      <div className="p-4 border-b border-border-subtle">
        <a href="/digitize" className="font-display font-bold text-xl text-accent tracking-tight">
          Embroidery AI
        </a>
      </div>

      <nav className="flex flex-col gap-0.5 flex-1 p-3">
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
              isActive(item.href)
                ? 'bg-accent/10 text-accent font-medium'
                : 'text-muted hover:text-white hover:bg-elevated'
            }`}
          >
            <span className="text-base w-5 text-center">{item.icon}</span>
            {item.label}
          </a>
        ))}
      </nav>

      {user && (
        <div className="border-t border-border-subtle p-3">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-accent/20 flex items-center justify-center text-accent text-sm font-bold shrink-0">
              {user.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm truncate font-medium">{user.full_name}</p>
              <p className="text-xs text-muted capitalize">{user.subscription_tier}</p>
            </div>
          </div>
          <button
            onClick={() => {
              apiGet('/auth/logout');
              logout();
              window.location.href = '/';
            }}
            className="text-xs text-muted hover:text-white transition-colors w-full text-left"
          >
            Sign out
          </button>
        </div>
      )}
    </aside>
  );
}
