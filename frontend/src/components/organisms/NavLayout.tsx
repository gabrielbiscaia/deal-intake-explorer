import { BarChart3, Table2, Upload } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';

const links = [
  { to: '/', label: 'Import', icon: Upload, end: true },
  { to: '/deals', label: 'Deals', icon: Table2, end: false },
  { to: '/market', label: 'Market summary', icon: BarChart3, end: false },
] as const;

export function NavLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-8 border-b border-border bg-card px-6 py-3 backdrop-blur">
        <div className="font-semibold text-foreground">Deal Intake Explorer</div>
        <nav className="flex gap-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )
              }
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
        <Outlet />
      </main>
      <Toaster position="top-right" richColors closeButton />
    </div>
  );
}
