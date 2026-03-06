import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Shield, LogOut, FileText, Map, LayoutDashboard,
  PlusCircle, Search, Briefcase
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from './LanguageSwitcher';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const role = user?.role ?? 'citizen';

  // Role-based navigation: each role only sees what they can access
  const navItems = (() => {
    if (role === 'admin') return [
      { to: '/admin', label: t('admin_panel'), icon: Shield },
      { to: '/officer', label: t('view_petitions'), icon: Briefcase },
      { to: '/track', label: t('track_issue'), icon: Search },
      { to: '/map', label: t('map_view'), icon: Map },
    ];
    if (role === 'officer') return [
      { to: '/officer', label: t('my_department'), icon: Briefcase },
      { to: '/track', label: t('track_issue'), icon: Search },
      { to: '/map', label: t('map_view'), icon: Map },
    ];
    // citizen
    return [
      { to: '/', label: t('dashboard'), icon: LayoutDashboard },
      { to: '/submit', label: t('submit_petition'), icon: PlusCircle },
      { to: '/track', label: t('track_issue'), icon: Search },
      { to: '/map', label: t('map_view'), icon: Map },
    ];
  })();

  const ROLE_BADGE: Record<string, string> = {
    admin: 'bg-destructive/20 text-destructive',
    officer: 'bg-blue-100 text-blue-700',
    citizen: 'bg-green-100 text-green-700',
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="gov-gradient sticky top-0 z-50 shadow-lg">
        <div className="container mx-auto flex items-center justify-between h-16 px-4">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-primary-foreground/20 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-sm font-heading font-bold text-primary-foreground leading-tight">{t('app_title')}</h1>
              <p className="text-[10px] text-primary-foreground/70">{t('dashboard_subtitle')}</p>
            </div>
          </Link>

          <nav className="flex items-center gap-0.5 mx-4 overflow-x-auto">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${active
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden md:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-xs text-primary-foreground/90 font-medium">{user?.name}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize ${ROLE_BADGE[role] || 'bg-muted text-muted-foreground'}`}>
                {role}
              </span>
            </div>
            <LanguageSwitcher />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10"
              title={t('logout')}
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t bg-card py-4">
        <div className="container mx-auto px-4 text-center text-xs text-muted-foreground">
          {t('footer_text')}
        </div>
      </footer>
    </div>
  );
}
