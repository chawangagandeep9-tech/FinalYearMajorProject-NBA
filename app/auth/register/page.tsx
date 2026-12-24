'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Building2, AlertCircle, Loader2, CheckCircle2, ChevronDown } from 'lucide-react';
import { useAuth, type UserRole, ROLE_LABELS } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const registerSchema = z.object({
  first_name: z.string().min(2, 'First name must be at least 2 characters'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirm_password: z.string(),
  role: z.enum(['faculty', 'student'] as const, { required_error: 'Select an account type' }),
  invitation_code: z.string().optional(),
  college_name: z.string().optional(),
  employee_id: z.string().optional(),
  designation: z.string().optional(),
}).refine((data) => data.password === data.confirm_password, {
  message: 'Passwords do not match',
  path: ['confirm_password'],
});

type RegisterForm = z.infer<typeof registerSchema>;

const REGISTERABLE_ROLES: { value: 'faculty' | 'student'; label: string; desc: string }[] = [
  { value: 'faculty', label: 'Faculty Member', desc: 'Default faculty access (or claim an admin invitation code below)' },
  { value: 'student', label: 'Student', desc: 'View personal academic & attainment data' },
];

export default function RegisterPage() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const selectedRole = watch('role');

  const onSubmit = async (data: RegisterForm) => {
    setAuthError(null);
    const { error } = await signUp({
      email: data.email,
      password: data.password,
      first_name: data.first_name,
      last_name: data.last_name,
      role: data.role,
      invitation_code: data.invitation_code?.trim() || undefined,
      designation: data.designation,
      employee_id: data.employee_id,
    });

    if (error) {
      setAuthError(error);
      return;
    }
    setSuccess(true);
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-8 shadow-2xl text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20">
            <CheckCircle2 className="h-8 w-8 text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Account Created!</h2>
          <p className="text-slate-400 mb-6">
            Please check your email and click the verification link to activate your account.
          </p>
          <Button
            onClick={() => router.push('/auth/login')}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white"
          >
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500">
            <Building2 className="h-7 w-7 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold text-white">NBA AMS</span>
            <p className="text-blue-300 text-sm">Create your account</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-8 shadow-2xl">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-white">Register</h2>
            <p className="mt-1 text-slate-400">
              Create an account to access the NBA Accreditation Management System
            </p>
          </div>

          {authError && (
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <p className="text-sm text-red-300">{authError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Name row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-slate-300 text-sm">First Name</Label>
                <Input
                  placeholder="John"
                  {...register('first_name')}
                  className="h-11 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-blue-500"
                />
                {errors.first_name && (
                  <p className="text-xs text-red-400">{errors.first_name.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300 text-sm">Last Name</Label>
                <Input
                  placeholder="Smith"
                  {...register('last_name')}
                  className="h-11 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-blue-500"
                />
                {errors.last_name && (
                  <p className="text-xs text-red-400">{errors.last_name.message}</p>
                )}
              </div>
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label className="text-slate-300 text-sm">Email Address</Label>
              <Input
                type="email"
                placeholder="you@college.edu"
                {...register('email')}
                className="h-11 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-blue-500"
              />
              {errors.email && (
                <p className="text-xs text-red-400">{errors.email.message}</p>
              )}
            </div>

            {/* Account Type & Optional Invitation Code */}
            <div className="space-y-2">
              <Label className="text-slate-300 text-sm">Account Type</Label>
              <Select onValueChange={(val) => setValue('role', val as 'faculty' | 'student')}>
                <SelectTrigger className="h-11 border-white/10 bg-white/5 text-white focus:border-blue-500">
                  <SelectValue placeholder="Select Faculty or Student" />
                </SelectTrigger>
                <SelectContent>
                  {REGISTERABLE_ROLES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{r.label}</span>
                        <span className="text-xs text-muted-foreground">{r.desc}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-400">
                College Admin, NBA Coordinator, HOD, and Auditor roles are granted only via an administrator invitation.
              </p>
              {errors.role && (
                <p className="text-xs text-red-400">{errors.role.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-slate-300 text-sm">Institution Invitation Code (Optional)</Label>
              <Input
                placeholder="Paste admin-issued invite code if you received one"
                {...register('invitation_code')}
                className="h-11 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-blue-500"
              />
            </div>

            {/* Conditional fields */}
            {selectedRole && selectedRole !== 'student' && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-300 text-sm">Employee ID</Label>
                  <Input
                    placeholder="EMP001"
                    {...register('employee_id')}
                    className="h-11 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-blue-500"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300 text-sm">Designation</Label>
                  <Input
                    placeholder="Professor, Asst. Professor..."
                    {...register('designation')}
                    className="h-11 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* Passwords */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-slate-300 text-sm">Password</Label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Min. 8 characters"
                    {...register('password')}
                    className="h-11 border-white/10 bg-white/5 pr-10 text-white placeholder:text-slate-500 focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-400">{errors.password.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300 text-sm">Confirm Password</Label>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Repeat password"
                    {...register('confirm_password')}
                    className="h-11 border-white/10 bg-white/5 pr-10 text-white placeholder:text-slate-500 focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-300"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {errors.confirm_password && (
                  <p className="text-xs text-red-400">{errors.confirm_password.message}</p>
                )}
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating account…
                </>
              ) : (
                'Create Account'
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-slate-400">
              Already have an account?{' '}
              <Link href="/auth/login" className="text-blue-400 hover:text-blue-300 font-medium">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
