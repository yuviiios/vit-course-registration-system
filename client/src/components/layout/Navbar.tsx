import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { GraduationCap, LogOut, User, BookOpen, LayoutDashboard, Calendar, Upload, Layers, Menu, X, ChevronRight } from 'lucide-react';
import { useState } from 'react';

const publicLinks = [
  { to: '/courses', label: 'Course catalog', icon: BookOpen },
  { to: '/offerings', label: 'Available courses', icon: Layers },
];
const studentLinks = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  ...publicLinks,
  { to: '/my-courses', label: 'My courses', icon: Calendar },
  { to: '/upload-timetable', label: 'Timetable', icon: Upload },
];

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === location.pathname;
  const initials = user?.name?.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  const links = isAuthenticated ? studentLinks : publicLinks;
  const handleLogout = () => {
    logout();
    setOpenPath(null);
    navigate('/login');
  };

  return (
    <header className="workspace-sidebar">
      <div className="sidebar-top">
        <Link to={isAuthenticated ? '/dashboard' : '/courses'} className="brand" onClick={() => setOpenPath(null)}>
          <span className="brand-mark"><GraduationCap size={23} strokeWidth={2} /></span>
          <span><strong>VIT Courses</strong><small>Student workspace</small></span>
        </Link>
        <button type="button" className="mobile-menu" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="workspace-navigation" onClick={() => setOpenPath(open ? null : location.pathname)}>
          {open ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>
      <div id="workspace-navigation" className={`sidebar-body ${open ? 'is-open' : ''}`}>
        <nav aria-label="Main navigation" className="sidebar-nav">
          <p className="nav-caption">ACADEMICS</p>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setOpenPath(null)}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
          {isAuthenticated && (
            <>
              <p className="nav-caption account-caption">ACCOUNT</p>
              <NavLink to="/profile" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setOpenPath(null)}><User size={19} strokeWidth={1.8} /> My profile</NavLink>
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="sidebar-profile" onClick={() => setOpenPath(null)}>
                <span className="sidebar-avatar">{initials}</span>
                <span className="min-w-0 flex-1"><strong>{user?.name}</strong><small>{(user?.registrationNumber && !user.registrationNumber.startsWith('PENDING-') ? user.registrationNumber : user?.email)}</small></span>
                <ChevronRight size={16} className="shrink-0" />
              </Link>
              <button type="button" className="nav-item logout" onClick={handleLogout}><LogOut size={18} /> Sign out</button>
            </>
          ) : (
            <div className="grid gap-2">
              <Link className="guest-login" to="/login" onClick={() => setOpenPath(null)}>Sign in</Link>
              <Link className="guest-register" to="/register" onClick={() => setOpenPath(null)}>Create account</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
