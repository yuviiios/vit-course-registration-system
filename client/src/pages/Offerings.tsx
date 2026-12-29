import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { offeringsApi } from '@/api/offerings';
import { enrollmentsApi } from '@/api/enrollments';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/useToast';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button, buttonVariants } from '@/components/ui/button';
import { Search, BookOpen, Clock, MapPin, User, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CourseOffering } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export function OfferingsPage() {
  const [search, setSearch] = useState('');
  const [slot, setSlot] = useState('');
  const [selected, setSelected] = useState<CourseOffering | null>(null);
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: offerings = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['available-offerings'],
    queryFn: async () => {
      const { data } = await offeringsApi.getAvailable();
      return data.data?.offerings ?? [];
    },
  });
  const enrollMutation = useMutation({
    mutationFn: (offeringId: string) => enrollmentsApi.enroll(user!.studentId, offeringId),
    onSuccess: () => {
      toast.success('Successfully enrolled!');
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ['available-offerings'] });
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] });
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to enroll';
      toast.error(message);
    },
  });
  const slots = [...new Set(offerings.map(o => o.slot))].sort();
  const query = search.trim().toLowerCase();
  const filtered = offerings.filter(o =>
    (!slot || o.slot === slot) &&
    [o.courseDetails?.courseName || '', o.courseCode, o.facultyName, o.slot].some(v => v.toLowerCase().includes(query))
  );
  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div>
        <h1 className="page-title">Available courses</h1>
        <p className="text-sm text-muted-foreground mt-2">Choose a course, faculty member and time slot to register.</p>
      </div>
      <div className="bg-card border rounded-xl p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[180px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" /><Input aria-label="Search offerings" placeholder="Search by course, code, faculty or slot" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <select aria-label="Time slot" className="h-10 rounded-lg border border-input bg-card px-3 text-sm max-w-full" value={slot} onChange={e => setSlot(e.target.value)}><option value="">All slots</option>{slots.map(s => <option key={s} value={s}>{s}</option>)}</select>
        {(search || slot) && <Button variant="ghost" size="sm" onClick={() => {setSearch('');setSlot('');}}>Clear</Button>}
      </div>
      {!isLoading && !isError && <p className="text-sm text-muted-foreground" aria-live="polite">Showing {filtered.length} of {offerings.length} offerings</p>}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-60 rounded-xl" />)}</div>
      ) : isError ? (
        <div className="bg-card border rounded-xl py-14 text-center"><AlertCircle className="mx-auto mb-3 text-destructive" /><h2 className="font-semibold">Couldn't load available courses</h2><Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button></div>
      ) : !filtered.length ? (
        <div className="bg-card border rounded-xl py-14 text-center"><BookOpen className="size-10 text-muted-foreground mx-auto mb-3" /><h2 className="font-semibold">No offerings found</h2><p className="text-sm text-muted-foreground mt-2">{query || slot ? 'Try a different search or reset your filters.' : 'Check back later for new offerings.'}</p>{(query || slot) && <Button variant="outline" className="mt-4" onClick={() => {setSearch('');setSlot('');}}>Reset filters</Button>}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(o => {
            const scarce = o.availableSeats <= 10;
            const capacity = o.maxCapacity > 0 ? Math.max(0, Math.min(100, o.availableSeats / o.maxCapacity * 100)) : 0;
            return (
              <Card key={o.offeringId} className="py-0 hover:border-primary/40 transition-colors h-full">
                <CardContent className="p-5 flex flex-col gap-4 h-full">
                  <div className="flex justify-between flex-wrap gap-2 items-center"><span className="font-mono text-xs font-semibold text-primary">{o.courseCode}</span><Badge variant="outline">{o.credits} credits</Badge></div>
                  <h2 className="font-semibold text-base leading-snug flex-1">{o.courseDetails?.courseName || o.courseCode}</h2>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p className="flex items-start gap-2"><User size={16} className="shrink-0 mt-0.5" />{o.facultyName}</p>
                    <p className="flex items-start gap-2"><Clock size={16} className="shrink-0 mt-0.5" />{o.slot}</p>
                    <p className="flex items-start gap-2"><MapPin size={16} className="shrink-0 mt-0.5" />{o.venue}</p>
                  </div>
                  <div className="border-t pt-3">
                    <div className="flex justify-between items-center gap-2 text-xs mb-2"><span className={`font-semibold ${scarce ? 'text-warning' : 'text-success'}`}>{o.availableSeats} seats available</span>{o.maxCapacity > 0 && <span className="text-muted-foreground">of {o.maxCapacity}</span>}</div>
                    {o.maxCapacity > 0 && <div role="meter" aria-label="Seats available" aria-valuemin={0} aria-valuemax={o.maxCapacity} aria-valuenow={Math.max(0, Math.min(o.availableSeats, o.maxCapacity))} className="h-1.5 bg-muted rounded-full overflow-hidden"><div style={{width: `${capacity}%`}} className={`h-full rounded-full ${scarce ? 'bg-warning' : 'bg-success'}`} /></div>}
                  </div>
                  {isAuthenticated ? <Button className="w-full" onClick={() => setSelected(o)} disabled={enrollMutation.isPending || o.availableSeats <= 0}>Review &amp; enroll <ArrowRight size={16} /></Button> : <Link to="/login" className={buttonVariants({variant:'outline', className:'w-full'})}>Sign in to enroll <ArrowRight size={16} /></Link>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={!!selected} onOpenChange={open => {if (!open && !enrollMutation.isPending) setSelected(null);}}>
        <DialogContent>
          {selected && <>
            <DialogHeader><DialogTitle>Confirm enrollment</DialogTitle><DialogDescription>Review your selected course before registering.</DialogDescription></DialogHeader>
            <div className="bg-muted rounded-xl p-4 space-y-2 text-sm"><p className="font-semibold">{selected.courseDetails?.courseName || selected.courseCode}</p><p className="text-muted-foreground">{selected.courseCode} · {selected.credits} credits</p><p>{selected.facultyName}</p><p>{selected.slot} · {selected.venue}</p></div>
            <div className="flex justify-end gap-2"><Button variant="outline" disabled={enrollMutation.isPending} onClick={() => setSelected(null)}>Cancel</Button><Button disabled={enrollMutation.isPending} onClick={() => enrollMutation.mutate(selected.offeringId)}>{enrollMutation.isPending && <Loader2 className="animate-spin" />} Confirm enrollment</Button></div>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
