import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, Bell } from 'lucide-react';
import { getMe, logout } from '../api';
import PageTransition from '../components/ui/PageTransition';
import FloatingParticles from '../components/ui/FloatingParticles';
import SidebarNav, { DASHBOARD_NAV_ITEMS } from '../components/layout/SidebarNav';
import GlobalSearchBar from '../components/layout/GlobalSearchBar';
import UserSettingsMenu, { DashboardUserInfo } from '../components/layout/UserSettingsMenu';

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userInfo, setUserInfo] = useState<DashboardUserInfo | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    getMe()
      .then((data: Record<string, unknown>) => {
        if (data.authenticated) {
          const name = (data.name as string) || (data.email as string) || 'User';
          setUserInfo({
            name,
            role: (data.role as string) || 'Viewer',
            initials: name
              .split(' ')
              .map((s: string) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    document.documentElement.style.setProperty('--mouse-x', `${e.clientX}px`);
    document.documentElement.style.setProperty('--mouse-y', `${e.clientY}px`);
  };

  return (
    <div
      className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] flex overflow-hidden font-sans relative"
      onMouseMove={handleMouseMove}
    >
      <FloatingParticles count={30} color="rgba(16, 185, 129, 0.3)" />

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      <SidebarNav
        currentPath={location.pathname}
        sidebarOpen={sidebarOpen}
        onCloseSidebar={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 glass border-b border-[var(--color-border)] flex items-center justify-between px-4 sm:px-6 z-30">
          <div className="flex items-center">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 mr-3 rounded-md text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-bg-elevated)] lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center text-sm text-[var(--color-text-muted)]">
              <span className="hover:text-white cursor-pointer transition-colors">HospitalIQ</span>
              <span className="mx-2">/</span>
              <span className="text-[var(--color-text-primary)]">
                {DASHBOARD_NAV_ITEMS.find((item) => item.path === location.pathname)?.name || 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3 sm:space-x-4">
            <GlobalSearchBar />

            <button className="p-2 rounded-full text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-bg-elevated)] relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--color-accent-rose)] border-2 border-[var(--color-bg-primary)]" />
            </button>

            <UserSettingsMenu userInfo={userInfo} onLogout={handleLogout} />
          </div>
        </header>

        <main className="flex-1 overflow-auto bg-[var(--color-bg-primary)] p-4 sm:p-6 lg:p-8">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
