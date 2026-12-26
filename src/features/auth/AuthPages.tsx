import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { UserRole } from '../../types';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button, InputField } from '../../components/common/UI';

const AuthLayout: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#382747] via-[#49365F] to-[#382747] p-4">
    <div className="grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-[#FAF7ED] shadow-2xl md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-[#49365F] p-10 text-white md:flex">
        <BrandLogo />
        <div className="space-y-3">
          <h2 className="font-display text-3xl font-bold leading-tight">
            Run every lesson, car, and learner with calm clarity.
          </h2>
          <p className="text-sm text-white/75">
            FirstGear unifies scheduling, dual-control fleet dispatch, RTO readiness, digital logbooks, and fee collection inside one refined workspace.
          </p>
        </div>
        <p className="text-xs text-[#E8B94F]">FirstGear Driving School Platform</p>
      </div>
      <div className="flex flex-col justify-center p-7 sm:p-10">
        <div className="mb-6 md:hidden">
          <BrandLogo darkText />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#29242F]">{title}</h1>
        <p className="mt-1 text-xs text-[#77717B]">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  </div>
);

export const LoginPage: React.FC = () => {
  const { login } = useApp();
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole>('owner');
  const [email, setEmail] = useState('alex.morgan@firstgear.edu');
  const [password, setPassword] = useState('••••••••••••');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login(role);
    navigate('/');
  };

  return (
    <AuthLayout title="Sign in to FirstGear" subtitle="Select a workspace role and continue to your dashboard.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {([
            ['owner', 'Owner / Admin'],
            ['staff', 'Front Desk Staff'],
            ['instructor', 'Instructor'],
            ['learner', 'Learner'],
          ] as [UserRole, string][]).map(([r, label]) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRole(r);
                setEmail(
                  r === 'owner'
                    ? 'alex.morgan@firstgear.edu'
                    : r === 'staff'
                      ? 'maya.patel@firstgear.edu'
                      : r === 'instructor'
                        ? 'sarah.j@firstgear.edu'
                        : 'emily.white@mail.com',
                );
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                role === r
                  ? 'border-[#49365F] bg-[#49365F] text-white'
                  : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#F4EFE0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <InputField label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <InputField label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-semibold text-[#49365F] hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="primary" className="w-full h-11">
          Continue to Dashboard <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </AuthLayout>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your account email and we will send a recovery link.">
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-[#DFF2EB] p-4 text-xs text-[#22664E]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Recovery instructions queued for <strong>{email}</strong>. Proceed to set a new password.</span>
          </div>
          <Link to="/reset-password" className="block">
            <Button variant="primary" className="w-full">Open Reset Password</Button>
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="space-y-4"
        >
          <InputField label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" variant="primary" className="w-full">Send Recovery Link</Button>
          <div className="text-center">
            <Link to="/login" className="text-xs font-semibold text-[#49365F] hover:underline">
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  return (
    <AuthLayout title="Choose a new password" subtitle="Use at least 8 characters for strong account protection.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pw.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
          }
          if (pw !== confirm) {
            setError('Passwords do not match.');
            return;
          }
          navigate('/login');
        }}
        className="space-y-4"
      >
        {error && <p className="rounded-xl bg-[#FAE2E0] p-2.5 text-xs text-[#9C3B36]">{error}</p>}
        <InputField label="New Password" type="password" required value={pw} onChange={(e) => setPw(e.target.value)} />
        <InputField label="Confirm Password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button type="submit" variant="primary" className="w-full">Update Password</Button>
      </form>
    </AuthLayout>
  );
};
