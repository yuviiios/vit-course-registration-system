import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { enrollmentsApi } from '@/api/enrollments';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { BookOpen, GraduationCap, TrendingUp, Calendar, Upload, Award, ArrowRight, Layers, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { useTimetableData } from '@/hooks/useTimetableData';
import { EditCredits } from '@/components/dashboard/EditCredits';
import { EditCGPA } from '@/components/dashboard/EditCGPA';

export function DashboardPage() {
  const { user } = useAuth();
  const { stats: timetable, hasData } = useTimetableData();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-enrollments', user?.studentId],
    queryFn: async () => {
      if (!user?.studentId) return null;
      const { data } = await enrollmentsApi.getStudentEnrollments(user.studentId);
      return data.data;
    },
    enabled: !!user?.studentId,
  });

  const required = user?.totalCreditsRequired ?? 162;
  const earned = user?.earnedCredits ?? 0;
  const cgpa = user?.cgpa ?? 0;
  const remaining = Math.max(0, required - earned);
  const progress = required > 0 ? Math.min(100, Math.max(0, earned / required * 100)) : 0;
  const active = data?.enrollments?.filter(e => e.status === 'Enrolled') ?? [];
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'student';

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Good to see you, {firstName}.</h1>
          <p className="text-muted-foreground mt-2 text-sm">Track your academic progress and manage course registration.</p>
        </div>
        <Link to="/offerings" className={buttonVariants({ size: 'lg' })}>Explore courses <ArrowRight size={17} /></Link>
      </div>

      <section aria-label="Academic progress" className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="relative overflow-hidden rounded-2xl bg-[#243e79] text-white p-6 sm:p-8">
          <div className="absolute w-64 h-64 rounded-full border-[32px] border-white/5 -top-32 -right-14 pointer-events-none" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-[#d8e2ff] flex items-center gap-2"><GraduationCap size={19} /> Degree progress</h2>
              <p className="mt-5 flex flex-wrap items-baseline gap-2"><span className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums">{earned.toLocaleString()}</span><span className="text-[#d8e2ff] text-lg">/ {required} credits</span></p>
              <p className="text-sm text-[#d8e2ff] mt-2">{remaining} credits remaining</p>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3 text-center">
              <p className="font-bold text-2xl tabular-nums">{Math.round(progress)}%</p>
              <p className="text-xs text-[#d8e2ff]">Complete</p>
            </div>
          </div>
          <div role="progressbar" aria-label="Degree credit progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="relative h-2.5 rounded-full bg-white/20 mt-7 overflow-hidden">
            <div className="h-full bg-[#a4b9ff] rounded-full transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Card className="py-0">
            <CardContent className="p-5 h-full flex flex-col justify-between gap-4">
              <div className="flex justify-between items-start gap-2">
                <span className="size-10 rounded-xl bg-primary/10 text-primary grid place-items-center"><Award size={21} /></span>
                <EditCredits currentValue={earned} />
              </div>
              <div><p className="text-xs text-muted-foreground font-medium">Earned credits</p><p className="text-3xl font-semibold mt-1 tabular-nums">{earned.toFixed(1)}</p></div>
            </CardContent>
          </Card>
          <Card className="py-0">
            <CardContent className="p-5 h-full flex flex-col justify-between gap-4">
              <div className="flex justify-between items-start gap-2">
                <span className="size-10 rounded-xl bg-success/10 text-success grid place-items-center"><TrendingUp size={21} /></span>
                <EditCGPA currentValue={cgpa} />
              </div>
              <div><p className="text-xs text-muted-foreground font-medium">Current CGPA</p><p className="text-3xl font-semibold mt-1 tabular-nums">{cgpa.toFixed(2)}</p></div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card className="py-0">
          <div className="p-5 sm:p-6 flex flex-wrap gap-2 items-center justify-between border-b">
            <div><h2 className="font-semibold text-lg tracking-tight">My enrolled courses</h2><p className="text-xs text-muted-foreground mt-1">{isLoading || isError ? 'Current registrations' : `${active.length} active registration${active.length === 1 ? '' : 's'}`}</p></div>
            <Link to="/my-courses" className="text-primary text-sm font-medium flex items-center gap-1 hover:underline">View all <ArrowRight size={15} /></Link>
          </div>
          <CardContent className="p-5 sm:p-6">
            {isLoading ? (
              <div className="space-y-3" aria-label="Loading enrollments">{[1,2,3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : isError ? (
              <div className="py-8 text-center"><AlertCircle className="mx-auto mb-3 text-destructive" /><p className="font-medium">Unable to load enrollments</p><button className="mt-2 text-sm text-primary underline" onClick={() => refetch()}>Try again</button></div>
            ) : !active.length ? (
              <div className="py-9 text-center">
                <div className="size-14 rounded-2xl bg-muted grid place-items-center mx-auto mb-4 text-muted-foreground"><BookOpen size={25} /></div>
                <p className="font-semibold">No active registrations</p>
                <p className="text-sm text-muted-foreground mt-1 mb-5">Find an available course and choose a slot to enroll.</p>
                <Link to="/offerings" className={buttonVariants({ variant: 'outline' })}>Browse offerings</Link>
              </div>
            ) : (
              <div className="divide-y">
                {active.slice(0,5).map(course => (
                  <div key={course.enrollmentId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="size-10 rounded-lg bg-primary/10 grid place-items-center shrink-0 text-primary"><BookOpen size={18} /></span>
                    <div className="min-w-0 flex-1"><p className="font-medium text-sm">{course.courseName || course.courseCode}</p><p className="text-xs text-muted-foreground mt-1">{[course.courseCode, course.slot, course.venue].filter(Boolean).join(' · ')}</p></div>
                    <Badge variant="secondary" className="text-success">Enrolled</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <div className="p-5 sm:p-6 flex items-center justify-between border-b gap-2">
            <div><h2 className="font-semibold text-lg tracking-tight">VTOP timetable</h2><p className="text-xs text-muted-foreground mt-1">Your weekly schedule</p></div>
            <Calendar size={22} className="text-primary" />
          </div>
          <CardContent className="p-5 sm:p-6">
            {hasData && timetable ? (
              <>
                <div className="grid grid-cols-2 gap-3 mb-5">
                  {[['Courses', timetable.totalCourses], ['Theory', timetable.theoryCourses], ['Labs', timetable.labCourses], ['Credits', timetable.totalCredits]].map(([label, n]) => (
                    <div key={label} className="bg-muted/65 rounded-lg p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-bold text-2xl tabular-nums">{n}</p></div>
                  ))}
                </div>
                <Link to="/upload-timetable" className={buttonVariants({ variant: 'outline', className: 'w-full' })}>View schedule <ArrowRight size={16} /></Link>
              </>
            ) : (
              <div className="text-center py-6">
                <span className="size-14 rounded-2xl bg-primary/10 text-primary grid place-items-center mx-auto mb-4"><Upload size={24} /></span>
                <p className="font-semibold">Import your timetable</p>
                <p className="text-sm text-muted-foreground mt-2 mb-5">Paste your VTOP course list to see classes, faculty and lab timings.</p>
                <Link to="/upload-timetable" className={buttonVariants({ className: 'w-full' })}>Import timetable <ArrowRight size={16} /></Link>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section>
        <h2 className="font-semibold tracking-tight text-lg mb-3">Quick access</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { to: '/courses', title: 'Course catalog', detail: 'Browse subjects and credits', icon: BookOpen },
            { to: '/offerings', title: 'Available courses', detail: 'Find faculty and open seats', icon: Layers },
            { to: '/profile', title: 'My profile', detail: 'Manage academic details', icon: GraduationCap },
          ].map(({to, title, detail, icon: Icon}) => (
            <Link key={to} to={to} className="group bg-card border rounded-xl p-4 flex items-center gap-3 hover:border-primary/50 transition-colors">
              <span className="size-10 rounded-lg bg-muted text-primary grid place-items-center shrink-0"><Icon size={19} /></span>
              <span className="min-w-0 flex-1"><strong className="block text-sm font-semibold">{title}</strong><small className="block text-xs text-muted-foreground mt-1">{detail}</small></span>
              <ArrowRight size={16} className="text-muted-foreground group-hover:text-primary shrink-0" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
