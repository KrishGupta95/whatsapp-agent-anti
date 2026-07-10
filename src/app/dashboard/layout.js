'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, MessageSquare, Building2, CalendarDays, Settings, LogOut } from 'lucide-react';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
  { href: '/dashboard/chats', icon: MessageSquare, label: 'Conversations' },
  { href: '/dashboard/properties', icon: Building2, label: 'Properties' },
  { href: '/dashboard/meetings', icon: CalendarDays, label: 'Meetings' },
  { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
];

export default function DashboardLayout({ children }) {
  const pathname = usePathname();

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-inner">
            <div className="sidebar-brand-icon">
              <Building2 size={20} />
            </div>
            <div>
              <div className="sidebar-brand-text">RE Agent</div>
              <div className="sidebar-brand-sub">AI Sales Assistant</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Main</div>
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon className="nav-icon" size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <Link href="/api/auth/logout" className="nav-link" style={{ color: 'var(--danger)' }}>
            <LogOut className="nav-icon" size={18} />
            Sign Out
          </Link>
        </div>
      </aside>

      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
