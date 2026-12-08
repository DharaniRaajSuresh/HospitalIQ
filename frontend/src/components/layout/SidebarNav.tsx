import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Map,
  Globe,
  TrendingUp,
  Activity,
  Award,
  MessageSquare,
  BarChart2,
  ShieldAlert,
  Users,
} from 'lucide-react';

export const DASHBOARD_NAV_ITEMS = [
  { name: 'Command Center', path: '/dashboard', icon: LayoutDashboard },
  { name: 'District Intelligence', path: '/dashboard/map', icon: Map },
  { name: 'Region Map', path: '/dashboard/region-map', icon: Globe },
  { name: 'Forecasting', path: '/dashboard/beds', icon: TrendingUp },
  { name: 'Mortality Analytics', path: '/dashboard/mortality', icon: Activity },
  { name: 'Rankings', path: '/dashboard/hospitals', icon: Award },
  { name: 'Analytics', path: '/dashboard/analytics', icon: BarChart2 },
  { name: 'Assistant Chatbot', path: '/dashboard/ai', icon: MessageSquare },
  { name: 'Pandemic Simulator', path: '/dashboard/pandemic', icon: ShieldAlert },
  { name: 'Patient Records', path: '/dashboard/patients', icon: Users },
];

interface SidebarNavProps {
  currentPath: string;
  sidebarOpen: boolean;
  onCloseSidebar: () => void;
}

export default function SidebarNav({ currentPath, sidebarOpen, onCloseSidebar }: SidebarNavProps) {
  return (
    <motion.aside
      className={`fixed inset-y-0 left-0 z-50 w-64 glass border-r border-[var(--color-border)] flex flex-col transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:flex-shrink-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="h-16 flex items-center px-6 border-b border-[var(--color-border)]">
        <Activity className="w-6 h-6 text-[var(--color-accent-cyan)] mr-2" />
        <span className="text-xl font-bold gradient-text">HospitalIQ</span>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {DASHBOARD_NAV_ITEMS.map((item) => {
          const isActive =
            item.path === '/dashboard'
              ? currentPath === '/dashboard'
              : currentPath.startsWith(item.path);
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              to={item.path}
              className={`flex items-center px-3 py-3 rounded-xl transition-all duration-300 group relative overflow-hidden ${
                isActive
                  ? 'text-white bg-[rgba(255,255,255,0.08)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]'
                  : 'text-[var(--color-text-secondary)] hover:text-white hover:bg-[rgba(255,255,255,0.04)]'
              }`}
              onClick={onCloseSidebar}
            >
              {isActive && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute left-0 inset-y-2 w-1 rounded-r-full bg-gradient-to-b from-[var(--color-accent-cyan)] to-[var(--color-accent-violet)]"
                  initial={false}
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}
              <Icon
                className={`w-5 h-5 ml-2 mr-3 relative z-10 transition-transform duration-300 ${
                  isActive ? 'text-[var(--color-accent-cyan)] scale-110' : 'group-hover:text-white group-hover:scale-110'
                }`}
              />
              <span className="font-medium relative z-10 tracking-wide text-sm">{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </motion.aside>
  );
}
