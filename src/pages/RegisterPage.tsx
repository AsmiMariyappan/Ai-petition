import { useState, useEffect } from 'react';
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

    // OTP verification fields
    const [step, setStep] = useState<1 | 2>(1);
    const [registeredEmail, setRegisteredEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [countdown, setCountdown] = useState(600); // 10 minutes
    const [canResend, setCanResend] = useState(false);

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
    } = useForm<RegisterFormValues>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            languagePref: 'en',
        },
    });

    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (step === 2 && countdown > 0) {
            timer = setInterval(() => {
                setCountdown((prev) => {
                    if (prev <= 1) {
                        setCanResend(true);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [step, countdown]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const password = watch('password', '');

    const calculatePasswordStrength = (pass: string) => {
        if (!pass) return 0;
        let score = 0;
        if (pass.length >= 8) score++;
        if (/[A-Z]/.test(pass)) score++;
        if (/[a-z]/.test(pass)) score++;
        if (/[0-9]/.test(pass) || /[^A-Za-z0-9]/.test(pass)) score++;
        return score;
    };

    const strength = calculatePasswordStrength(password);
    const strengthLabels = [
        '',
        t('strength_weak'),
        t('strength_fair'),
        t('strength_good'),
        t('strength_strong')
    ];
    const strengthColors = [
        'bg-muted',
        'bg-destructive',
        'bg-orange-500',
        'bg-yellow-500',
        'bg-green-500'
    ];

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

            toast.success(result.message || t('registration_success'));
            setRegisteredEmail(data.email);
            setStep(2);
        } catch (err: any) {
            setServerError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyOtp = async () => {
        if (!otp || otp.length !== 6) {
            setServerError(t('invalid_otp', 'Please enter a valid 6-digit OTP'));
            return;
        }

        setIsSubmitting(true);
        setServerError('');
        try {
            const response = await fetch('/api/verify-registration', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: registeredEmail, otp }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to verify OTP');
            }

            toast.success(t('verification_success', 'Email verified successfully! Please login.'));
            navigate('/login');
        } catch (err: any) {
            setServerError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendOtp = async () => {
        setIsSubmitting(true);
        setServerError('');
        try {
            const response = await fetch('/api/resend-registration-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: registeredEmail }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to resend OTP');
            }

            toast.success(t('otp_resent_success', 'A new OTP has been sent to your email.'));
            setCountdown(600);
            setCanResend(false);
            setOtp('');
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
                        <CardTitle className="text-lg font-heading">
                            {step === 1 ? t('register_title') : t('verify_email_title', 'Verify Your Email')}
                        </CardTitle>
                        <CardDescription>
                            {step === 1 ? t('register_subtitle') : t('verify_email_subtitle', 'Enter the OTP sent to your email')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {step === 1 ? (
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
                                    {password && (
                                        <div className="mt-2 space-y-1">
                                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                                                <span className="text-muted-foreground">{t('password_strength')}</span>
                                                <span className={strength === 1 ? 'text-destructive' : strength === 2 ? 'text-orange-500' : strength === 3 ? 'text-yellow-600' : 'text-green-600'}>
                                                    {strengthLabels[strength]}
                                                </span>
                                            </div>
                                            <div className="flex gap-1 h-1">
                                                {[1, 2, 3, 4].map((i) => (
                                                    <div
                                                        key={i}
                                                        className={`h-full flex-1 rounded-full transition-all duration-300 ${i <= strength ? strengthColors[strength] : 'bg-muted'}`}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}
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
                        ) : (
                            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
                                <div className="text-center text-sm text-muted-foreground mb-4">
                                    <p>{t('otp_sent_to', 'An OTP has been sent to')}</p>
                                    <p className="font-medium text-foreground mt-1">{registeredEmail}</p>
                                </div>
                                <div>
                                    <Input
                                        type="text"
                                        placeholder="000000"
                                        value={otp}
                                        onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                                        className="text-center text-2xl tracking-widest h-14"
                                    />
                                    <div className="text-center mt-3 text-sm flex flex-col items-center gap-2">
                                        {countdown > 0 ? (
                                            <span className="text-muted-foreground">
                                                {t('otp_expires_in', 'Code expires in')} <span className="font-semibold text-primary">{formatTime(countdown)}</span>
                                            </span>
                                        ) : (
                                            <span className="text-destructive font-medium">
                                                {t('otp_expired', 'Code expired')}
                                            </span>
                                        )}
                                        {canResend && (
                                            <Button
                                                variant="link"
                                                size="sm"
                                                onClick={handleResendOtp}
                                                disabled={isSubmitting}
                                                className="text-primary h-auto p-0"
                                            >
                                                {isSubmitting ? t('resending_loader', 'Resending...') : t('resend_otp_btn', 'Resend Code')}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                                {serverError && <p className="text-xs text-destructive text-center">{serverError}</p>}
                                <Button onClick={handleVerifyOtp} className="w-full h-12" disabled={isSubmitting || otp.length !== 6 || countdown === 0}>
                                    {isSubmitting ? t('verifying_loader', 'Verifying...') : t('verify_btn', 'Verify Email')}
                                </Button>
                            </div>
                        )}

                        {step === 1 && (
                            <div className="mt-6 text-center text-sm">
                                <span className="text-muted-foreground">{t('already_account')}</span>
                                <Link to="/login" className="text-primary hover:underline font-medium ml-1">
                                    {t('login_btn')}
                                </Link>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}
