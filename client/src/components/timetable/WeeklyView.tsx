import { useMemo } from 'react';
import type { TimetableCourse } from '@/types';
import { resolveSlot } from '@/utils/slotMapping';
import { Calendar } from 'lucide-react';

interface WeeklyViewProps { courses: TimetableCourse[]; }
const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export function WeeklyView({ courses }: WeeklyViewProps) {
  const schedule = useMemo(() => {
    const rows: Record<string, { course: TimetableCourse; startTime: string; endTime: string }[]> = {};
    for (const course of courses) {
      for (const { day, startTime, endTime } of resolveSlot(course.slot)) {
        const list = rows[day] ?? (rows[day] = []);
        if (!list.some(c => c.course.courseCode === course.courseCode && c.startTime === startTime && c.endTime === endTime)) list.push({course, startTime, endTime});
      }
    }
    Object.values(rows).forEach(list => list.sort((a,b) => a.startTime.localeCompare(b.startTime)));
    return rows;
  }, [courses]);
  const days = ALL_DAYS.filter((d, index) => index < 5 || schedule[d]?.length);
  return (
    <section className="space-y-4">
      <div><h3 className="font-semibold text-lg">Weekly timetable</h3><p className="text-sm text-muted-foreground mt-1">Classes grouped by day and sorted by start time.</p></div>
      {Object.keys(schedule).length === 0 ? (
        <div className="rounded-xl bg-card border p-8 text-center text-muted-foreground"><Calendar className="mx-auto mb-3" /> No timetable data available</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          {days.map(day => (
            <div key={day} className="rounded-xl border bg-card min-w-0 overflow-hidden">
              <div className="bg-muted/75 px-3 py-3 border-b flex items-center justify-between gap-2"><h4 className="font-semibold text-sm">{day}</h4><span className="text-xs text-muted-foreground">{schedule[day]?.length ?? 0}</span></div>
              <div className="p-2.5 space-y-2">
                {(schedule[day] ?? []).map(({course, startTime, endTime}) => (
                  <div key={`${course.courseCode}-${startTime}-${endTime}`} className={`rounded-lg border-l-4 p-3 ${course.courseType === 'Lab' ? 'bg-[#f4efff] border-[#9271d6]' : 'bg-[#eef3ff] border-[#5475eb]'}`}>
                    <p className="text-xs font-semibold text-[#384b70] tabular-nums">{startTime} – {endTime}</p>
                    <p className="font-semibold text-sm mt-2 text-[#182641] break-words">{course.subjectName}</p>
                    <p className="text-xs text-[#384b70] mt-1">{course.courseCode} · {course.courseType}</p>
                    <p className="text-xs text-[#384b70] mt-1">{course.venue}</p>
                  </div>
                ))}
                {!schedule[day]?.length && <p className="text-xs text-muted-foreground text-center py-5">No classes</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
