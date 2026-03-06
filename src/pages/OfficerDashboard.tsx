import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import { MapPin, Calendar, Clock, CheckCircle, AlertTriangle, FileText, Brain } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

const DEPT_ICONS: Record<string, string> = {
    water: '💧', road: '🛣️', electricity: '⚡', sanitation: '🧹', healthcare: '🏥',
};

export default function OfficerDashboard() {
    const { user } = useAuth();
    const { t } = useTranslation();
    const [petitions, setPetitions] = useState<any[]>([]);

    const STATUS_OPTIONS = [
        { value: 'pending', label: t('status_pending') },
        { value: 'in_progress', label: t('status_in_progress') },
        { value: 'verification', label: t('status_verification') },
        { value: 'resolved', label: t('status_resolved') },
        { value: 'rejected', label: t('status_rejected') },
        { value: 'escalated', label: t('status_escalated') },
    ];
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [remarks, setRemarks] = useState<Record<string, string>>({});
    const [newStatuses, setNewStatuses] = useState<Record<string, string>>({});

    useEffect(() => {
        apiFetch('/api/petitions')
            .then(setPetitions)
            .catch(() => toast.error(t('load_petitions_error')))
            .finally(() => setLoading(false));
    }, []);

    const handleStatusUpdate = async (petitionId: string) => {
        const status = newStatuses[petitionId];
        const remark = remarks[petitionId];

        if (!status) return toast.error(t('select_status_error'));
        if (!remark || remark.trim().length < 5) return toast.error(t('remark_min_error'));

        setUpdatingId(petitionId);
        try {
            await apiFetch(`/api/petitions/${petitionId}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status, remark }),
            });
            setPetitions(prev =>
                prev.map(p => p.id === petitionId ? { ...p, status, officer_remark: remark } : p)
            );
            toast.success(t('status_update_success'));
            setRemarks(prev => ({ ...prev, [petitionId]: '' }));
            setNewStatuses(prev => ({ ...prev, [petitionId]: '' }));
        } catch (err: any) {
            toast.error(err.message || 'Failed to update status');
        } finally {
            setUpdatingId(null);
        }
    };

    const stats = {
        total: petitions?.length || 0,
        pending: Array.isArray(petitions) ? petitions.filter(p => ['submitted', 'pending', 'in_progress'].includes(p.status)).length : 0,
        resolved: Array.isArray(petitions) ? petitions.filter(p => p.status === 'resolved').length : 0,
        escalated: Array.isArray(petitions) ? petitions.filter(p => p.status === 'escalated').length : 0,
    };

    return (
        <div className="container mx-auto px-4 py-6 space-y-6">
            <div>
                <h1 className="text-2xl font-heading font-bold">{t('officer_dashboard_title')}</h1>
                <p className="text-sm text-muted-foreground">
                    {t('officer_dashboard_subtitle', { dept: user?.department_id ? `Department #${user.department_id}` : 'your department' })}
                </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: t('total_assigned'), value: stats.total, icon: FileText, color: 'text-primary' },
                    { label: t('status_pending'), value: stats.pending, icon: Clock, color: 'text-warning' },
                    { label: t('status_resolved'), value: stats.resolved, icon: CheckCircle, color: 'text-success' },
                    { label: t('status_escalated'), value: stats.escalated, icon: AlertTriangle, color: 'text-destructive' },
                ].map((s, i) => {
                    const Icon = s.icon;
                    return (
                        <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
                            <Card>
                                <CardContent className="flex items-center gap-4 p-5">
                                    <div className={`w-10 h-10 rounded-xl bg-muted flex items-center justify-center ${s.color}`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-heading font-bold">{s.value}</p>
                                        <p className="text-xs text-muted-foreground">{s.label}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        </motion.div>
                    );
                })}
            </div>

            {/* Petitions */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base font-heading">{t('dept_petitions')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {loading ? (
                        <p className="text-sm text-muted-foreground text-center py-8">{t('loading')}</p>
                    ) : petitions.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-8">{t('no_petitions_found')}</p>
                    ) : (
                        petitions.map(pet => (
                            <motion.div key={pet.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                                className="p-4 rounded-xl border bg-card space-y-3 hover:shadow-sm transition-shadow">

                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xl">{DEPT_ICONS[pet.category] || '📋'}</span>
                                        <div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-primary/60">{t('dept_' + pet.category)}</span>
                                                <span className="text-[10px] text-muted-foreground/50">•</span>
                                                <h3 className="font-heading font-semibold text-sm">{pet.title}</h3>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {String(pet.id).slice(0, 8)}... · by {pet.citizen_name || 'Anonymous'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant={pet.status === 'resolved' ? 'default' : pet.status === 'escalated' ? 'destructive' : 'secondary'} className="capitalize">
                                            {t('status_' + pet.status) || pet.status}
                                        </Badge>
                                        <Badge variant="outline" className="capitalize">{t('urgency_' + pet.priority) || pet.priority}</Badge>
                                        {pet.ai_urgency > 0.7 && (
                                            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary uppercase tracking-tighter">
                                                <Brain className="w-2.5 h-2.5" /> {t('ai_flagged') || 'AI Flagged'}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {pet.media_url && (
                                    <div className="rounded-xl overflow-hidden border bg-muted/20 relative group">
                                        {pet.media_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                            <img
                                                src={pet.media_url}
                                                alt="Petition Media"
                                                className="w-full h-auto max-h-[200px] object-cover cursor-zoom-in group-hover:opacity-90 transition-opacity"
                                                onClick={() => window.open(pet.media_url.includes('http') ? pet.media_url : `${window.location.origin.replace(':5173', ':5000')}${pet.media_url}`, '_blank')}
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
                                                className="w-full h-auto max-h-[200px]"
                                                controls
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

                                {pet.officer_remark && (
                                    <div className="text-xs bg-muted/50 rounded-lg p-2 border-l-2 border-primary">
                                        <span className="font-medium">{t('previous_remark')}</span> {pet.officer_remark}
                                    </div>
                                )}

                                {/* Status update form */}
                                <div className="flex flex-wrap gap-2 pt-1 border-t">
                                    <Select
                                        value={newStatuses[pet.id] || ''}
                                        onValueChange={val => setNewStatuses(prev => ({ ...prev, [pet.id]: val }))}
                                    >
                                        <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder={t('change_status_placeholder')} /></SelectTrigger>
                                        <SelectContent>
                                            {STATUS_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    <div className="flex-1 min-w-[200px]">
                                        <Textarea
                                            rows={1}
                                            placeholder={t('add_remark_placeholder')}
                                            value={remarks[pet.id] || ''}
                                            onChange={e => setRemarks(prev => ({ ...prev, [pet.id]: e.target.value }))}
                                            className="text-xs resize-none"
                                        />
                                    </div>
                                    <Button
                                        size="sm"
                                        className="h-8 text-xs"
                                        disabled={updatingId === pet.id}
                                        onClick={() => handleStatusUpdate(pet.id)}
                                    >
                                        {updatingId === pet.id ? t('updating_loader') : t('update_btn')}
                                    </Button>
                                </div>
                            </motion.div>
                        ))
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
