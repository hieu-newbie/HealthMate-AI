import * as React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Droplets,
  Eye,
  Pill,
  Footprints,
  Moon,
  BookHeart,
  BarChart3,
  Bot,
  Bell,
  Settings,
  Sun,
  Menu,
  X,
  LogOut,
  HeartPulse,
  Cloud,
  HardDrive
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useHealthData } from '@/contexts/HealthDataContext';
import { formatVnFullDate } from '@/lib/timezone';
import { Badge } from '@/components/ui/badge';

const NAV_ITEMS = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/water', label: 'Uống nước', icon: Droplets },
  { to: '/eye-care', label: 'Chăm sóc mắt', icon: Eye },
  { to: '/medication', label: 'Lịch thuốc', icon: Pill },
  { to: '/activity', label: 'Vận động', icon: Footprints },
  { to: '/sleep', label: 'Giấc ngủ', icon: Moon },
  { to: '/journal', label: 'Nhật ký sức khỏe', icon: BookHeart },
  { to: '/analytics', label: 'Thống kê', icon: BarChart3 },
  { to: '/assistant', label: 'Trợ lý Gemini AI', icon: Bot },
  { to: '/notifications', label: 'Thông báo', icon: Bell },
  { to: '/settings', label: 'Tài khoản & Cài đặt', icon: Settings }
];

const MOBILE_BOTTOM_NAV = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/water', label: 'Nước', icon: Droplets },
  { to: '/eye-care', label: 'Mắt', icon: Eye },
  { to: '/assistant', label: 'AI', icon: Bot },
  { to: '/analytics', label: 'Thống kê', icon: BarChart3 }
];

export function AppShell() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { user, logout, mode } = useAuth();
  const { data } = useHealthData();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const location = useLocation();

  React.useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const unreadNotifs = React.useMemo(
    () => data.notifications.filter((n) => n.status !== 'read').length,
    [data.notifications]
  );

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) ?? NAV_ITEMS[0];

  const renderSidebarLinks = () => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Điều hướng chính">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                isActive
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-600/20'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
              )
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.to === '/notifications' && unreadNotifs > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {unreadNotifs > 99 ? '99+' : unreadNotifs}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col border-r border-slate-200/80 bg-white dark:border-slate-800/90 dark:bg-slate-900 lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4.5 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-sky-600 text-white shadow-md shadow-emerald-600/20">
            <HeartPulse className="h-5.5 w-5.5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              HealthMate AI
            </p>
            <p className="truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              Chăm sóc sức khỏe cá nhân
            </p>
          </div>
        </div>

        {renderSidebarLinks()}

        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70">
            <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
              {mode === 'firebase' ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                  Đồng bộ đám mây
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5 text-sky-600" />
                  Lưu trữ cục bộ
                </>
              )}
            </span>
            <Badge variant={mode === 'firebase' ? 'emerald' : 'sky'}>
              {mode === 'firebase' ? 'Firebase' : 'Local'}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {user?.displayName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {user?.email}
              </p>
            </div>
            {mode === 'firebase' && (
              <button
                type="button"
                onClick={() => logout()}
                title="Đăng xuất"
                className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                aria-label="Đăng xuất"
              >
                <LogOut className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-sky-600 text-white">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <span className="font-display text-base font-extrabold">HealthMate AI</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Đóng menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks()}
            {mode === 'firebase' && (
              <div className="border-t border-slate-100 p-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => logout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2 text-sm font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Đăng xuất
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/85 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                {currentNav.label}
              </h1>
              <p className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                {formatVnFullDate()} · Múi giờ Việt Nam
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NavLink
              to="/notifications"
              className="relative rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Xem thông báo"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifs > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
              )}
            </NavLink>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              aria-label={resolvedTheme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={resolvedTheme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-5 w-5 text-amber-400" />
              ) : (
                <Moon className="h-5 w-5 text-slate-600" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Điều hướng nhanh di động"
          className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200/90 bg-white/95 px-2 py-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
        >
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition-colors',
                    isActive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  )
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
