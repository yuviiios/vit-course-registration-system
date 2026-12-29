import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { coursesApi } from '@/api/courses';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, BookOpen, SlidersHorizontal, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CoursesPage() {
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [type, setType] = useState('');
  const { data: courses = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['courses'],
    queryFn: async () => {
      const { data } = await coursesApi.getAll();
      return data.data?.courses ?? [];
    },
  });

  const departments = [...new Set(courses.map(c => c.department))].sort();
  const types = [...new Set(courses.map(c => c.courseType))].sort();
  const query = search.trim().toLowerCase();
  const filtered = courses.filter(c =>
    (!department || c.department === department) &&
    (!type || c.courseType === type) &&
    [c.courseCode, c.courseName].some(value => value.toLowerCase().includes(query))
  );

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div>
        <h1 className="page-title">Course catalog</h1>
        <p className="text-sm text-muted-foreground mt-2">Explore VIT courses by department, type and credit value.</p>
      </div>
      <div className="bg-card border rounded-xl p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input aria-label="Search courses" placeholder="Search by course name or code" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <SlidersHorizontal size={17} className="text-muted-foreground hidden sm:block" />
          <select aria-label="Department" className="h-10 rounded-lg border border-input bg-card px-3 text-sm max-w-full" value={department} onChange={e => setDepartment(e.target.value)}>
            <option value="">All departments</option>{departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select aria-label="Course type" className="h-10 rounded-lg border border-input bg-card px-3 text-sm max-w-full" value={type} onChange={e => setType(e.target.value)}>
            <option value="">All types</option>{types.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          {(department || type || search) && <Button variant="ghost" size="sm" onClick={() => {setDepartment(''); setType(''); setSearch('');}}>Clear</Button>}
        </div>
      </div>
      {!isLoading && !isError && <p className="text-sm text-muted-foreground" aria-live="polite">Showing {filtered.length} of {courses.length} courses</p>}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-44 rounded-xl" />)}</div>
      ) : isError ? (
        <div className="bg-card border rounded-xl py-14 text-center"><AlertCircle className="mx-auto mb-3 text-destructive" /><h2 className="font-semibold">Couldn't load courses</h2><Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button></div>
      ) : !filtered.length ? (
        <div className="rounded-xl bg-card border py-14 text-center"><BookOpen className="size-10 text-muted-foreground mx-auto mb-3" /><h2 className="font-semibold">No matching courses</h2><p className="text-sm text-muted-foreground mt-2">Try another search or reset your filters.</p><Button variant="outline" className="mt-4" onClick={() => {setSearch('');setDepartment('');setType('');}}>Reset filters</Button></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(course => (
            <Card key={course.courseCode} className="py-0 hover:border-primary/40 transition-colors h-full">
              <CardContent className="p-5 flex flex-col gap-4 h-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-primary font-semibold font-mono">{course.courseCode}</span>
                  <Badge variant="outline">{course.credits} credits</Badge>
                </div>
                <div className="flex-1"><h2 className="font-semibold text-base leading-snug">{course.courseName}</h2>{course.description && <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{course.description}</p>}</div>
                <div className="flex flex-wrap gap-2 pt-3 border-t"><Badge variant="secondary">{course.department}</Badge><Badge variant="outline">{course.courseType}</Badge></div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
