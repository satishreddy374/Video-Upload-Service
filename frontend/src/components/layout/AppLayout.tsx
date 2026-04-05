import { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { cn } from '../../utils/cn';
import { transition } from '../../lib/motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { canUpload } from '../../utils/rbac';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  /** When set, the item is only shown to users whose role passes this check. */
  visible?: (role: string | undefined) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: (
      <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
  },
  {
    to: '/videos',
    label: 'My Videos',
    icon: (
      <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
      </svg>
    ),
  },
  {
    to: '/upload',
    label: 'Upload Video',
    // Uses the centralised RBAC helper — no inline string comparisons.
    // Falls back to false when role is undefined (auth not yet loaded),
    // preventing a flash of unwanted content.
    visible: (role) => canUpload(role as Parameters<typeof canUpload>[0]),
    icon: (
      <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
      </svg>
    ),
  },
];

function NavItemLink({ item, index }: { item: NavItem; index: number }) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      initial={!reduced ? { opacity: 0, x: -12 } : undefined}
      animate={{ opacity: 1, x: 0 }}
      transition={{ ...transition.normal, delay: 0.1 + index * 0.06 }}
    >
      <NavLink
        to={item.to}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
            isActive
              ? 'bg-brand-600 text-white shadow-md shadow-brand-900/40'
              : hovered
                ? 'bg-surface-tertiary text-white'
                : 'text-slate-400',
          )
        }
      >
        {({ isActive }) => (
          <>
            <motion.span
              animate={!reduced ? { scale: isActive ? 1.1 : hovered ? 1.05 : 1 } : undefined}
              transition={transition.snappy}
            >
              {item.icon}
            </motion.span>
            {item.label}
          </>
        )}
      </NavLink>
    </motion.div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const reduced = useReducedMotion();

  // Wait until auth is resolved before filtering nav items.
  // Without this guard, the Upload tab could flash-hide on first render
  // while the auth slice is still initialising (isLoading = true).
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.visible || item.visible(user?.role),
  );

  return (
    <div className="flex h-screen bg-surface overflow-hidden">
      {/* Sidebar */}
      <motion.aside
        initial={!reduced ? { x: -16, opacity: 0 } : undefined}
        animate={{ x: 0, opacity: 1 }}
        transition={{ ...transition.page, delay: 0.05 }}
        className="w-64 bg-surface-secondary border-r border-slate-700 flex flex-col"
      >
        {/* Logo */}
        <div className="p-6 border-b border-slate-700">
          <motion.div
            initial={!reduced ? { opacity: 0, x: -8 } : undefined}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...transition.normal, delay: 0.15 }}
            className="flex items-center gap-3"
          >
            <motion.div
              whileHover={!reduced ? { rotate: [0, -8, 8, 0], scale: 1.08 } : undefined}
              transition={{ duration: 0.4 }}
              className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center flex-shrink-0"
            >
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M15 10l4.553-2.069A1 1 0 0121 8.845v6.31a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </motion.div>
            <span className="font-bold text-white text-lg">Video Platform</span>
          </motion.div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {visibleItems.map((item, i) => (
            <NavItemLink key={item.to} item={item} index={i} />
          ))}
        </nav>

        {/* User info */}
        <motion.div
          initial={!reduced ? { opacity: 0, y: 8 } : undefined}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...transition.normal, delay: 0.3 }}
          className="p-4 border-t border-slate-700"
        >
          <div className="flex items-center gap-3">
            <motion.div
              whileHover={!reduced ? { scale: 1.08 } : undefined}
              transition={transition.snappy}
              className="w-9 h-9 rounded-full bg-brand-700 flex items-center justify-center text-sm font-bold text-white flex-shrink-0 cursor-default"
            >
              {user?.firstName?.[0]?.toUpperCase()}
            </motion.div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-slate-500 truncate capitalize">{user?.role}</p>
            </div>
            <motion.button
              whileHover={!reduced ? { scale: 1.1 } : undefined}
              whileTap={!reduced ? { scale: 0.9 } : undefined}
              onClick={() => void logout()}
              className="text-slate-500 hover:text-red-400 transition-colors"
              title="Sign out"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </motion.button>
          </div>
        </motion.div>
      </motion.aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
