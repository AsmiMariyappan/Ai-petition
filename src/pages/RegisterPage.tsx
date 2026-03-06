import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FileText, Globe, Eye, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

const registerSchema = z.object({
    fullName: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
    languagePref: z.enum(['en', 'ta', 'te', 'ml', 'hi', 'kn']),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [serverError, setServerError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterFormValues>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            languagePref: 'en',
        },
    });

    const onSubmit = async (data: RegisterFormValues) => {
        setIsSubmitting(true);
        setServerError('');
        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fullName: data.fullName,
                    email: data.email,
                    password: data.password,
                    languagePref: data.languagePref,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to register');
            }

            toast.success(t('registration_success'));
            navigate('/login');
        } catch (err: any) {
            setServerError(err.message);
        } finally {
            setIsSubmitting(false);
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
                <div className="text-center mb-8">
                    <div className="w-16 h-16 rounded-2xl gov-gradient mx-auto flex items-center justify-center shadow-lg mb-4">
                        <FileText className="w-8 h-8 text-primary-foreground" />
                    </div>
                    <h1 className="text-2xl font-heading font-bold text-foreground">{t('app_name')}</h1>
                    <p className="text-sm text-muted-foreground mt-1">{t('app_tagline')}</p>
                </div>

                <Card className="shadow-xl border-0">
                    <CardHeader className="text-center pb-2">
                        <CardTitle className="text-lg font-heading">{t('register_title')}</CardTitle>
                        <CardDescription>{t('register_subtitle')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    {t('full_name')}
                                </label>
                                <Input type="text" {...register('fullName')} placeholder="John Doe" />
                                {errors.fullName && <p className="text-xs text-destructive mt-1">{errors.fullName.message}</p>}
                            </div>

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    {t('email')}
                                </label>
                                <Input type="email" {...register('email')} placeholder="you@example.com" />
                                {errors.email && <p className="text-xs text-destructive mt-1">{errors.email.message}</p>}
                            </div>

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    {t('password')}
                                </label>
                                <div className="relative">
                                    <Input
                                        type={showPassword ? "text" : "password"}
                                        {...register('password')}
                                        placeholder="••••••••"
                                        className="pr-10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.password && <p className="text-xs text-destructive mt-1">{errors.password.message}</p>}
                            </div>

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    {t('confirm_password')}
                                </label>
                                <div className="relative">
                                    <Input
                                        type={showConfirmPassword ? "text" : "password"}
                                        {...register('confirmPassword')}
                                        placeholder="••••••••"
                                        className="pr-10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.confirmPassword && <p className="text-xs text-destructive mt-1">{errors.confirmPassword.message}</p>}
                            </div>

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    {t('language_preference')}
                                </label>
                                <div className="p-3 rounded-md border border-input bg-muted/30 flex items-center justify-between">
                                    <span className="text-sm font-medium">{t('language_preference_info', 'Selection will apply globally')}</span>
                                    <LanguageSwitcher variant="dark" />
                                </div>
                                {errors.languagePref && <p className="text-xs text-destructive mt-1">{errors.languagePref.message}</p>}
                            </div>

                            {serverError && <p className="text-xs text-destructive text-center">{serverError}</p>}

                            <Button type="submit" className="w-full" disabled={isSubmitting}>
                                {isSubmitting ? t('registering_loader') : t('register_btn')}
                            </Button>
                        </form>

                        <div className="mt-6 text-center text-sm">
                            <span className="text-muted-foreground">{t('already_account')}</span>
                            <Link to="/login" className="text-primary hover:underline font-medium ml-1">
                                {t('login_btn')}
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}
