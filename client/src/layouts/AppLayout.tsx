import { Link, Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { GraduationCap } from 'lucide-react';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Overview',
  '/courses': 'Course catalog',
  '/offerings': 'Available courses',
  '/my-courses': 'My courses',
  '/upload-timetable': 'Timetable',
  '/profile': 'My profile',
};

export function AppLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const authPage = ['/login', '/register', '/auth/callback'].includes(pathname);
  if (authPage) return <main id="main-content" className="auth-layout"><Outlet /></main>;

  return (
    <div className="workspace-layout">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Navbar />
      <div className="workspace-main">
        <div className="workspace-topbar">
          <div className="flex items-center gap-2 min-w-0 text-sm">
            <GraduationCap size={18} className="text-primary shrink-0" />
            <span className="text-muted-foreground hidden sm:inline">Academics</span>
            <span className="text-muted-foreground/60 hidden sm:inline">/</span>
            <span className="font-semibold truncate">{pageTitles[pathname] || 'VIT Courses'}</span>
          </div>
          {user?.semester ? <span className="semester-label">Semester {user.semester}</span> : !user ? <Link to="/login" className="text-sm font-medium text-primary hover:underline">Student login</Link> : null}
        </div>
        <main id="main-content" tabIndex={-1} className="workspace-content"><Outlet /></main>
      </div>
    </div>
  );
}
