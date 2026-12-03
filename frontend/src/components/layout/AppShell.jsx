import React, { useEffect, useState, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Clock,
  MessageSquare,
  BarChart3,
  CheckSquare,
  History,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../lib/api';

const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/leads', label: 'Leads', icon: Users },
  { to: '/app/follow-ups', label: 'Follow-ups', icon: Clock },
  { to: '/app/queries', label: 'Queries', icon: MessageSquare },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
  { to: '/app/approvals', label: 'Approval Queue', icon: CheckSquare, badgeKey: 'approvals' },
  { to: '/app/activity', label: 'Activity Log', icon: History },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);

  const searchRef = useRef(null);

  const fetchNotificationsAndCounts = async () => {
    try {
      const [notifRes, dashRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/dashboard'),
      ]);
      setNotifications(notifRes.notifications || []);
      setUnreadCount(notifRes.unreadCount || 0);
      setPendingApprovals(dashRes.metrics?.pendingApprovals || 0);
    } catch {
      // silent background sync
    }
  };

  useEffect(() => {
    fetchNotificationsAndCounts();
    const interval = setInterval(fetchNotificationsAndCounts, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.get(`/search?q=${encodeURIComponent(q)}`);
        setSearchResults(res);
        setSearchOpen(true);
      } catch {
        setSearchResults(null);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      api.post(`/notifications/${n.id}/read`).catch(() => {});
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarBody = () => (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 flex items-center justify-between border-b border-outline-variant/30">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 text-left"
          title="Return to OrbitOps Landing"
        >
          <span className="w-3 h-3 bg-primary animate-pulse" />
          <span className="font-display text-lg font-bold tracking-tight text-on-surface">
            OrbitOps AI
          </span>
        </button>
        <button
          className="lg:hidden text-outline hover:text-on-surface"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-4 py-2.5 text-xs font-mono uppercase tracking-wider transition-colors ${
                  isActive
                    ? 'bg-primary text-on-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-high hover:text-on-surface'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.badgeKey === 'approvals' && pendingApprovals > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] bg-tertiary text-surface font-bold">
                  {pendingApprovals}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-outline-variant/30 space-y-2">
        <div className="flex items-center gap-2 text-[10px] font-mono text-outline uppercase tracking-widest">
          <span className="w-1.5 h-1.5 bg-success" />
          AUTONOMOUS CORE v4.2
        </div>
        <div className="text-[11px] font-mono text-on-surface-variant truncate">
          {user?.companyName || 'Operations Workspace'}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-surface-low border-r border-outline-variant/40 z-40">
        <SidebarBody />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-surface-low border-r border-outline-variant/40 z-10">
            <SidebarBody />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/40 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl" ref={searchRef}>
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 border border-outline-variant/50 text-on-surface-variant hover:text-on-surface"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative flex-1">
              <div className="flex items-center bg-surface-high border border-outline-variant/40 px-3 py-2 focus-within:border-primary">
                <Search className="w-4 h-4 text-outline mr-2.5 shrink-0" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => searchResults && setSearchOpen(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search leads, follow-ups, queries, approvals..."
                  className="bg-transparent border-none outline-none text-xs font-mono text-on-surface placeholder:text-outline w-full"
                />
              </div>

              {searchOpen && searchResults && (
                <div className="absolute left-0 right-0 mt-1 bg-surface-container border border-outline-variant/70 shadow-2xl z-50 max-h-96 overflow-y-auto divide-y divide-outline-variant/30">
                  {[
                    { title: 'Leads', items: searchResults.leads, path: (x) => `/app/leads/${x.id}`, label: (x) => `${x.code} · ${x.company}`, sub: (x) => `${x.name} (${x.status})` },
                    { title: 'Follow-ups', items: searchResults.followUps, path: () => '/app/follow-ups', label: (x) => `${x.code} · ${x.title}`, sub: (x) => x.lead?.company || '' },
                    { title: 'Queries', items: searchResults.queries, path: () => '/app/queries', label: (x) => `${x.code} · ${x.subject}`, sub: (x) => x.customerName },
                    { title: 'Approvals', items: searchResults.approvals, path: () => '/app/approvals', label: (x) => `${x.code} · ${x.title}`, sub: (x) => x.status },
                  ].map((group) =>
                    group.items?.length ? (
                      <div key={group.title} className="p-2">
                        <div className="px-2 py-1 text-[10px] font-mono uppercase text-outline">{group.title}</div>
                        {group.items.map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              setSearchOpen(false);
                              setSearchQuery('');
                              navigate(group.path(item));
                            }}
                            className="w-full text-left px-2 py-1.5 hover:bg-surface-high flex items-center justify-between text-xs font-mono"
                          >
                            <div className="truncate">
                              <div className="text-on-surface truncate">{group.label(item)}</div>
                              <div className="text-[10px] text-outline truncate">{group.sub(item)}</div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-outline shrink-0" />
                          </button>
                        ))}
                      </div>
                    ) : null
                  )}
                  {!searchResults.leads?.length &&
                    !searchResults.followUps?.length &&
                    !searchResults.queries?.length &&
                    !searchResults.approvals?.length && (
                      <div className="p-4 text-xs font-mono text-outline text-center">No matching records.</div>
                    )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 border border-outline-variant/40 bg-surface-container text-on-surface-variant hover:text-primary hover:border-primary/50 transition-colors"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 border border-outline-variant/40 bg-surface-container text-on-surface-variant hover:text-primary hover:border-primary/50 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary text-on-primary text-[9px] font-mono font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface-container border border-outline-variant/70 shadow-2xl z-50">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-outline-variant/40">
                    <span className="text-[11px] font-mono font-bold uppercase text-on-surface">
                      Notifications ({unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-[10px] font-mono text-primary hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-outline-variant/30">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs font-mono text-outline text-center">All caught up.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-surface-high transition-colors ${
                            !n.isRead ? 'bg-primary/5 border-l-2 border-l-primary' : ''
                          }`}
                        >
                          <div className="text-xs font-mono font-bold text-on-surface">{n.title}</div>
                          <div className="text-[11px] text-on-surface-variant mt-0.5">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 px-2.5 py-1.5 border border-outline-variant/40 bg-surface-container hover:border-primary/50 transition-colors"
              >
                <div className="w-6 h-6 bg-primary text-on-primary font-mono text-xs font-bold flex items-center justify-center">
                  {(user?.name || 'O').slice(0, 2).toUpperCase()}
                </div>
                <span className="hidden sm:block text-xs font-mono text-on-surface max-w-[120px] truncate">
                  {user?.name || 'Operator'}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-surface-container border border-outline-variant/70 shadow-2xl z-50 divide-y divide-outline-variant/30">
                  <div className="px-4 py-3">
                    <div className="text-xs font-mono font-bold text-on-surface truncate">{user?.name}</div>
                    <div className="text-[11px] font-mono text-outline truncate">{user?.email}</div>
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/app/settings');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-mono text-on-surface-variant hover:bg-surface-high flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" /> Settings
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-xs font-mono text-error hover:bg-surface-high flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet context={{ refreshCounts: fetchNotificationsAndCounts }} />
        </main>
      </div>
    </div>
  );
}
