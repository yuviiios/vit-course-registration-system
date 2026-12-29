import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, BookOpen, Calendar, Award } from 'lucide-react';

export function AuthShell({children}: {children: ReactNode}) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Link to="/courses" className="brand"><span className="brand-mark"><GraduationCap size={24}/></span><span><strong>VIT Courses</strong><small>Student workspace</small></span></Link>
        <div className="auth-intro">
          <h1>Your semester, made simpler.</h1>
          <p className="mt-5 max-w-sm">Plan courses, track your credits and organize your VTOP timetable from one workspace.</p>
          <div className="auth-features">
            <div className="auth-feature"><BookOpen size={21}/> Find courses and available faculty</div>
            <div className="auth-feature"><Calendar size={21}/> Organize your weekly timetable</div>
            <div className="auth-feature"><Award size={21}/> Monitor your academic progress</div>
          </div>
        </div>
        <Link to="/courses" className="auth-intro text-sm text-[#d8e2ff] hover:underline">Explore the course catalog</Link>
      </aside>
      <div className="auth-main"><div className="auth-form">{children}</div></div>
    </div>
  );
}
