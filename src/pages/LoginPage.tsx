import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FileText, Loader2, AlertCircle, UserX, Eye, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsNotFound(false);
    setIsSubmitting(true);

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError(t('login_error_invalid_email'));
      setIsSubmitting(false);
      return;
    }

    const result = await login(email, password);
    setIsSubmitting(false);

    if (result.ok) {
      toast.success(t('login_success'));
      // Redirect based on role (login stores user before returning)
      const role = result.role;
      if (role === 'admin') navigate('/admin');
      else if (role === 'officer') navigate('/officer');
      else navigate('/');
    } else {
      // Check for "account not found" to show redirect CTA
      if (result.notFound) {
        setIsNotFound(true);
        setError(t('login_error_not_found'));
        toast.error(t('login_error_not_found'));
      } else {
        setError(result.message || t('login_error_invalid_credentials'));
        toast.error(t('login_failed'), { description: result.message });
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 gov-gradient-light relative">
      <div className="absolute top-4 right-4 z-10">
        <LanguageSwitcher variant="dark" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl gov-gradient mx-auto flex items-center justify-center shadow-lg mb-4">
            <FileText className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-heading font-bold text-foreground">{t('app_name')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('app_tagline')}</p>
        </div>

        <Card className="shadow-xl border-0">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-lg font-heading">{t('login_title')}</CardTitle>
            <CardDescription>{t('login_subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">{t('email')}</label>
                <Input
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError(''); setIsNotFound(false); }}
                  placeholder={t('email_placeholder')}
                  autoComplete="email"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">{t('password')}</label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(''); }}
                    placeholder={t('password_placeholder')}
                    autoComplete="current-password"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex justify-end mt-1">
                  <Link
                    to="/forgot-password"
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    {t('forgot_password_link')}
                  </Link>
                </div>
              </div>

              {/* Error display */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`flex items-start gap-2 p-3 rounded-lg text-xs ${isNotFound
                      ? 'bg-orange-50 border border-orange-200 text-orange-800'
                      : 'bg-destructive/10 border border-destructive/20 text-destructive'
                      }`}
                  >
                    {isNotFound ? <UserX className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <Button type="submit" className="w-full gap-2" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('login_signing_in')}
                  </>
                ) : t('login_btn')}
              </Button>
            </form>

            {/* Register redirect CTA — shown prominently when account not found */}
            <AnimatePresence>
              {isNotFound && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-4"
                >
                  <Link
                    to="/register"
                    className="block w-full text-center py-2.5 px-4 rounded-lg border-2 border-primary text-primary text-sm font-medium hover:bg-primary hover:text-primary-foreground transition-colors"
                  >
                    {t('create_new_account')}
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-5 text-center text-sm">
              <span className="text-muted-foreground">{t('login_no_account')}</span>
              <Link to="/register" className="text-primary hover:underline font-medium">
                {t('nav_register')}
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div >
  );
}
