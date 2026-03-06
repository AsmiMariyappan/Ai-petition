import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Calendar, MapPin, Loader2, AlertCircle, CheckCircle2, Clock, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { motion, AnimatePresence } from 'framer-motion';

const getStatusLabels = (t: any): Record<string, string> => ({
  submitted: t('status_submitted'),
  ai_processing: t('status_ai_processing'),
  verification: t('status_verification'),
  assigned: t('status_assigned'),
  pending: t('status_pending'),
  in_progress: t('status_in_progress'),
  resolved: t('status_resolved'),
  rejected: t('status_rejected'),
  escalated: t('status_escalated'),
});

const STATUS_STEPS = ['submitted', 'verification', 'in_progress', 'resolved'];

const DEPT_ICONS: Record<string, string> = {
  water: '💧', road: '🛣️', electricity: '⚡', sanitation: '🧹', healthcare: '🏥',
};

const DEPARTMENTS = ['water', 'road', 'electricity', 'sanitation', 'healthcare'];

export default function TrackPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // ── Track-by-ID state ─────────────────────────────────────────────────────
  const [trackId, setTrackId] = useState('');
  const [trackedPetition, setTrackedPetition] = useState<any>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  // ── List state ────────────────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [petitions, setPetitions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  // ── Track by ID ───────────────────────────────────────────────────────────
  const handleTrack = async () => {
    const id = trackId.trim();
    if (!id) return;

    setTrackLoading(true);
    setTrackError('');
    setTrackedPetition(null);

    try {
      console.log('[TrackPage] Looking up petition ID:', id);
      const data = await apiFetch(`/api/petitions/${id}`);
      console.log('[TrackPage] Found petition:', data);
      setTrackedPetition(data);
    } catch (err: any) {
      console.error('[TrackPage] Track error:', err.message);
      setTrackError(t('invalid_id_error'));
    } finally {
      setTrackLoading(false);
    }
  };

  // ── Fetch petition list ───────────────────────────────────────────────────
  const fetchList = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (deptFilter !== 'all') params.set('category', deptFilter);
      if (search.trim()) params.set('search', search.trim());

      console.log('[TrackPage] Fetching list:', params.toString());
      const data = await apiFetch(`/api/petitions?${params}`);
      console.log('[TrackPage] List count:', data.length);
      setPetitions(data);
    } catch (err: any) {
      console.error('[TrackPage] List fetch error:', err.message);
      setListError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, deptFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchList, 300); // debounce
    return () => clearTimeout(timer);
  }, [fetchList]);

  // ── Progress stepper ──────────────────────────────────────────────────────
  const ProgressStepper = ({ status }: { status: string }) => {
    const currentIdx = STATUS_STEPS.indexOf(status);
    return (
      <div className="flex items-center gap-1 mt-3 mb-2">
        {STATUS_STEPS.map((s, i) => {
          const isCompleted = i < currentIdx || (s === 'resolved' && status === 'resolved');
          const isCurrent = i === currentIdx && status !== 'resolved';

          let circleBg = 'bg-gray-200 text-gray-500';
          let textCol = 'text-gray-400';
          let lineBg = 'bg-gray-200';

          if (isCompleted) {
            circleBg = 'bg-green-500 text-white';
            textCol = 'text-green-700 font-medium';
            lineBg = 'bg-green-500';
          } else if (isCurrent) {
            circleBg = 'bg-blue-500 text-white';
            textCol = 'text-blue-700 font-bold';
          }

          return (
            <div key={s} className="flex items-center gap-1 flex-1">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] transition-colors ${circleBg}`}>
                {i + 1}
              </div>
              <span className={`text-[10px] hidden sm:block ${textCol}`}>
                {getStatusLabels(t)[s]}
              </span>
              {i < STATUS_STEPS.length - 1 && (
                <div className={`flex-1 h-0.5 transition-colors ${lineBg}`} />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const isCitizen = user?.role === 'citizen';

  return (
    <div className="container mx-auto px-4 py-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-heading font-bold">{t('track_petition_title')}</h1>
        <p className="text-sm text-muted-foreground">
          {isCitizen ? t('track_petition_citizen_desc') : t('track_petition_officer_desc')}
        </p>
      </div>

      {/* ── TRACK BY ID BOX ─────────────────────────────────────────── */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-5 pb-5">
          <p className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-primary" /> {t('quick_track_tab')}
          </p>
          <div className="flex gap-2">
            <Input
              placeholder={t('track_id_placeholder')}
              value={trackId}
              onChange={e => { setTrackId(e.target.value); setTrackError(''); setTrackedPetition(null); }}
              onKeyDown={e => e.key === 'Enter' && handleTrack()}
              className="font-mono text-sm"
            />
            <Button onClick={handleTrack} disabled={trackLoading || !trackId.trim()} className="gap-2 shrink-0">
              {trackLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {t('track_btn')}
            </Button>
          </div>

          <AnimatePresence>
            {trackError && (
              <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="mt-3 flex items-start gap-2 text-xs text-destructive p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{trackError}</span>
              </motion.div>
            )}

            {trackedPetition && (
              <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 rounded-xl border bg-card space-y-2">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{DEPT_ICONS[trackedPetition.category] || '📋'}</span>
                      <h3 className="font-heading font-semibold text-sm">{trackedPetition.title}</h3>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      ID: <span className="font-mono">{String(trackedPetition.id).slice(0, 8)}...</span>
                      {' '}· {t('dept_category_label')}: {t('dept_' + trackedPetition.category)}
                    </p>
                  </div>
                  <Badge variant={trackedPetition.status === 'resolved' ? 'default' : trackedPetition.status === 'rejected' ? 'destructive' : 'secondary'}>
                    {getStatusLabels(t)[trackedPetition.status] || trackedPetition.status}
                  </Badge>
                </div>

                <ProgressStepper status={trackedPetition.status} />

                {trackedPetition.officer_remark && (
                  <div className="mt-3 text-xs p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-800">
                    <span className="font-semibold">{t('officer_remark_label')}</span>{trackedPetition.officer_remark}
                  </div>
                )}
                <p className="text-sm mt-3 mb-2 text-foreground/90 whitespace-pre-wrap">{trackedPetition.description}</p>

                {trackedPetition.media_url && (
                  <div className="rounded-xl overflow-hidden border bg-muted/20 my-3">
                    {trackedPetition.media_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                      <img
                        src={trackedPetition.media_url}
                        alt="Petition Media"
                        className="w-full h-auto max-h-[300px] object-contain"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          if (!target.src.includes('http')) {
                            target.src = window.location.origin.replace(':5173', ':5000') + trackedPetition.media_url;
                          }
                        }}
                      />
                    ) : (
                      <video
                        src={trackedPetition.media_url}
                        controls
                        className="w-full h-auto max-h-[300px]"
                        onError={(e) => {
                          const target = e.target as HTMLVideoElement;
                          if (!target.src.includes('http')) {
                            target.src = window.location.origin.replace(':5173', ':5000') + trackedPetition.media_url;
                          }
                        }}
                      />
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t text-xs text-muted-foreground">
                  <div>
                    <span className="font-semibold block text-foreground mb-0.5">{t('submission_date_label')}</span>
                    {new Date(trackedPetition.created_at).toLocaleString()}
                  </div>
                  <div>
                    <span className="font-semibold block text-foreground mb-0.5">{t('last_updated_label')}</span>
                    {trackedPetition.updated_at ? new Date(trackedPetition.updated_at).toLocaleString() : new Date(trackedPetition.created_at).toLocaleString()}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>

      {/* ── FILTER ROW ───────────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder={t('search_petitions_placeholder')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder={t('all_statuses')} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('all_statuses')}</SelectItem>
            {Object.entries(getStatusLabels(t)).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        {!isCitizen && (
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder={t('all_depts')} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('all_depts')}</SelectItem>
              {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{DEPT_ICONS[d]} {t('dept_' + d)}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* ── LIST ──────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />Loading petitions...
          </div>
        ) : listError ? (
          <div className="flex items-center gap-2 text-destructive text-sm p-4 bg-destructive/10 rounded-xl">
            <AlertCircle className="w-4 h-4" />{listError}
          </div>
        ) : petitions.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-3xl mb-2">📭</p>
            <p className="text-sm font-medium">{t('no_petitions_found')}</p>
            <p className="text-xs mt-1">
              {isCitizen ? t('no_petitions_citizen') : t('no_petitions_officer')}
            </p>
          </div>
        ) : (
          petitions.map(pet => (
            <motion.div key={pet.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl shrink-0">{DEPT_ICONS[pet.category] || '📋'}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <h3 className="font-heading font-semibold text-sm">{pet.title}</h3>
                          <p className="text-xs text-muted-foreground font-mono mt-0.5">
                            ID: {String(pet.id).slice(0, 8)}...
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant={pet.status === 'resolved' ? 'default' : pet.status === 'rejected' ? 'destructive' : 'secondary'}>
                            {getStatusLabels(t)[pet.status] || pet.status}
                          </Badge>
                          <Badge variant="outline" className="capitalize">{t('urgency_' + pet.priority) || pet.priority}</Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{pet.description}</p>

                      {pet.media_url && (
                        <div className="rounded-xl overflow-hidden border bg-muted/20 my-2 max-w-[300px]">
                          {pet.media_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                            <img
                              src={pet.media_url}
                              alt="Petition Media"
                              className="w-full h-auto max-h-[150px] object-cover"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                if (!target.src.includes('http')) {
                                  target.src = window.location.origin.replace(':5173', ':5000') + pet.media_url;
                                }
                              }}
                            />
                          ) : (
                            <video
                              src={pet.media_url}
                              className="w-full h-auto max-h-[150px]"
                              onError={(e) => {
                                const target = e.target as HTMLVideoElement;
                                if (!target.src.includes('http')) {
                                  target.src = window.location.origin.replace(':5173', ':5000') + pet.media_url;
                                }
                              }}
                            />
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        {pet.location_address && (
                          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{pet.location_address}</span>
                        )}
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(pet.created_at).toLocaleDateString()}</span>
                      </div>
                      {pet.officer_remark && (
                        <div className="mt-2 text-xs p-2 bg-muted/50 rounded border-l-2 border-primary">
                          <span className="font-medium">{t('officer_label')}</span>{pet.officer_remark}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
