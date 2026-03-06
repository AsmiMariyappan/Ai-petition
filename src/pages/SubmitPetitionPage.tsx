import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { simulateAIAnalysis, DEPARTMENT_LABELS, type AIAnalysis } from '@/lib/mock-data';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Brain, CheckCircle, AlertTriangle, Copy, ShieldAlert, Image as ImageIcon, Video, X, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';

const getDepartments = (t: any) => [
  { value: 'water', label: '💧 ' + t('dept_water') },
  { value: 'road', label: '🛣️ ' + t('dept_road') },
  { value: 'electricity', label: '⚡ ' + t('dept_electricity') },
  { value: 'sanitation', label: '🧹 ' + t('dept_sanitation') },
  { value: 'healthcare', label: '🏥 ' + t('dept_healthcare') },
];

import { useTranslation } from 'react-i18next';

export default function SubmitPetitionPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('');
  const [step, setStep] = useState<'form' | 'analyzing' | 'result'>('form');
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !category) return;

    setStep('analyzing');

    // Simulate local AI analysis while we prepare for DB submission
    await new Promise(r => setTimeout(r, 2000));
    const result = simulateAIAnalysis(title + ' ' + description, category);
    setAnalysis(result);
    setStep('result');
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category);
      formData.append('citizenId', String(user?.id || ''));
      formData.append('location', JSON.stringify({ address: location, lat: null, lng: null }));
      formData.append('isAnonymous', 'false');
      if (analysis) {
        formData.append('aiAnalysis', JSON.stringify(analysis));
      }
      if (selectedFile) {
        formData.append('media', selectedFile);
      }

      await apiFetch('/api/petitions', {
        method: 'POST',
        body: formData, // apiFetch will handle removing headers if body is FormData
      });

      toast.success(t('toast_submit_success'), { description: t('toast_submit_success_desc') });
      setTitle(''); setDescription(''); setLocation(''); setCategory('');
      removeFile();
      setStep('form'); setAnalysis(null);
    } catch (err: any) {
      toast.error(t('toast_submit_failed'), { description: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">{t('submit_petition_title')}</h1>
        <p className="text-sm text-muted-foreground">{t('submit_petition_subtitle')}</p>
      </div>

      <AnimatePresence mode="wait">
        {step === 'form' && (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Card>
              <CardContent className="pt-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t('petition_title_label')}</label>
                    <Input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('petition_title_placeholder')} required />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t('dept_category_label')}</label>
                    <Select value={category} onValueChange={setCategory} required>
                      <SelectTrigger><SelectValue placeholder={t('select_dept_placeholder')} /></SelectTrigger>
                      <SelectContent>
                        {getDepartments(t).map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t('description')}</label>
                    <Textarea
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                      placeholder={t('description_placeholder')}
                      rows={5}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{t('location_label')}</label>
                    <Input value={location} onChange={e => setLocation(e.target.value)} placeholder={t('location_placeholder')} />
                  </div>

                  {/* Media Upload Area */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground block">{t('upload_media_label') || 'Upload Photo or Video'}</label>
                    {!previewUrl ? (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-muted/50 transition-colors border-muted-foreground/20"
                      >
                        <UploadCloud className="w-8 h-8 text-muted-foreground/40" />
                        <p className="text-sm text-muted-foreground text-center">
                          {t('upload_media_placeholder') || 'Click to upload a photo or video'}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 tracking-wider font-bold">MAX 10MB</p>
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="image/*,video/*"
                          onChange={handleFileChange}
                        />
                      </div>
                    ) : (
                      <div className="relative rounded-xl overflow-hidden border bg-muted/30">
                        {selectedFile?.type.startsWith('image/') ? (
                          <img src={previewUrl} alt="Preview" className="w-full h-48 object-cover" />
                        ) : (
                          <div className="w-full h-48 flex items-center justify-center bg-slate-900 text-white gap-2">
                            <Video className="w-8 h-8" />
                            <span className="text-sm font-medium">{selectedFile?.name}</span>
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-2 right-2 w-8 h-8 rounded-full"
                          onClick={removeFile}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <Button type="submit" className="w-full gap-2" disabled={!category}>
                    <Send className="w-4 h-4" /> {t('analyze_preview_btn')}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {step === 'analyzing' && (
          <motion.div key="analyzing" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center py-16 gap-4">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
              className="w-16 h-16 rounded-2xl gov-gradient flex items-center justify-center"
            >
              <Brain className="w-8 h-8 text-primary-foreground" />
            </motion.div>
            <h2 className="text-lg font-heading font-semibold">{t('ai_analysis_progress')}</h2>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              {t('ai_analysis_description')}
            </p>
          </motion.div>
        )}

        {step === 'result' && analysis && (
          <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <Card className="border-primary/20">
              <CardHeader>
                <CardTitle className="text-base font-heading flex items-center gap-2">
                  <Brain className="w-5 h-5 text-primary" /> {t('ai_results_title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4">
                <AnalysisCard
                  label={t('detected_dept')}
                  value={t(`dept_${analysis.departmentPrediction}`)}
                  sub={t('confidence_sub', { percent: (analysis.departmentConfidence * 100).toFixed(0) })}
                  icon={<CheckCircle className="w-4 h-4 text-success" />}
                />
                <AnalysisCard
                  label={t('urgency_score')}
                  value={`${(analysis.urgencyScore * 100).toFixed(0)}%`}
                  sub={analysis.urgencyScore > 0.7 ? t('urgency_high') : analysis.urgencyScore > 0.4 ? t('urgency_medium') : t('urgency_low')}
                  icon={<AlertTriangle className={`w-4 h-4 ${analysis.urgencyScore > 0.7 ? 'text-destructive' : 'text-warning'}`} />}
                />
                <AnalysisCard
                  label={t('duplicate_prob')}
                  value={`${(analysis.duplicateProbability * 100).toFixed(0)}%`}
                  sub={analysis.duplicateProbability > 0.5 ? t('likely_duplicate') : t('unique_complaint')}
                  icon={<Copy className="w-4 h-4 text-muted-foreground" />}
                />
                <AnalysisCard
                  label={t('fake_prob')}
                  value={`${(analysis.fakeProbability * 100).toFixed(0)}%`}
                  sub={analysis.fakeProbability > 0.3 ? t('suspicious') : t('appears_genuine')}
                  icon={<ShieldAlert className="w-4 h-4 text-muted-foreground" />}
                />
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setStep('form')}>{t('edit_petition_btn')}</Button>
              <Button className="flex-1" onClick={handleConfirm} disabled={isSubmitting}>
                {isSubmitting ? t('registering_loader') : t('confirm_submit_btn')}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AnalysisCard({ label, value, sub, icon }: { label: string; value: string; sub: string; icon: React.ReactNode }) {
  return (
    <div className="p-4 rounded-xl bg-muted/50 border">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-lg font-heading font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
