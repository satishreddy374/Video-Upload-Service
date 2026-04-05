import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../../../utils/cn';

const registerSchema = z
  .object({
    firstName: z.string().min(1, 'First name required').max(64),
    lastName: z.string().min(1, 'Last name required').max(64),
    email: z.string().email('Valid email required'),
    password: z
      .string()
      .min(8, 'Minimum 8 characters')
      .regex(/[A-Z]/, 'Must include uppercase letter')
      .regex(/[a-z]/, 'Must include lowercase letter')
      .regex(/\d/, 'Must include a digit'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export function RegisterForm() {
  const { register: registerUser } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (data: RegisterFormData) => {
    await registerUser(data.email, data.password, data.firstName, data.lastName);
  };

  const inputClass = (hasError: boolean) =>
    cn(
      'w-full px-4 py-3 rounded-xl bg-surface-tertiary border text-white placeholder-slate-500',
      'focus:outline-none focus:ring-2 focus:ring-brand-500 transition',
      hasError ? 'border-red-500' : 'border-slate-600',
    );

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white">Create Account</h1>
          <p className="text-slate-400 mt-2">Join Video Platform today</p>
        </div>

        <div className="bg-surface-secondary rounded-2xl p-8 shadow-xl border border-slate-700">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">First name</label>
                <input {...register('firstName')} placeholder="John" className={inputClass(!!errors.firstName)} />
                {errors.firstName && <p className="mt-1 text-sm text-red-400">{errors.firstName.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Last name</label>
                <input {...register('lastName')} placeholder="Doe" className={inputClass(!!errors.lastName)} />
                {errors.lastName && <p className="mt-1 text-sm text-red-400">{errors.lastName.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Email address</label>
              <input {...register('email')} type="email" placeholder="you@example.com" className={inputClass(!!errors.email)} />
              {errors.email && <p className="mt-1 text-sm text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Password</label>
              <input {...register('password')} type="password" placeholder="Min 8 chars, upper, lower, digit" className={inputClass(!!errors.password)} />
              {errors.password && <p className="mt-1 text-sm text-red-400">{errors.password.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Confirm password</label>
              <input {...register('confirmPassword')} type="password" placeholder="••••••••" className={inputClass(!!errors.confirmPassword)} />
              {errors.confirmPassword && <p className="mt-1 text-sm text-red-400">{errors.confirmPassword.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                'w-full py-3 px-6 rounded-xl font-semibold text-white transition mt-2',
                'bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500',
                isSubmitting && 'opacity-60 cursor-not-allowed',
              )}
            >
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-400 hover:text-brand-300 font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
