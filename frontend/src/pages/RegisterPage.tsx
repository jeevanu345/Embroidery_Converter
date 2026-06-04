import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiPost } from '@/api/client';
import { useAppStore } from '@/store/useAppStore';
import type { User } from '@/types';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { setUser } = useAppStore();

  const strength = password.length >= 12 ? 'strong' : password.length >= 8 ? 'medium' : 'weak';
  const strengthColor = strength === 'strong' ? 'bg-success' : strength === 'medium' ? 'bg-accent' : 'bg-danger';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      const data = await apiPost<{ user: User }>('/auth/register', { email, password, fullName });
      setUser(data.user);
      navigate('/digitize', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="bg-surface border border-border-subtle rounded-xl p-8 w-full max-w-md">
        <h1 className="font-display font-bold text-2xl text-center mb-1">Create account</h1>
        <p className="text-muted text-sm text-center mb-6">Start digitizing in seconds</p>
        {error && (
          <div className="bg-danger/10 text-danger border border-danger/20 rounded-lg p-3 text-sm mb-4">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm mb-1 text-muted">Full Name</label>
            <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent" />
          </div>
          <div>
            <label className="block text-sm mb-1 text-muted">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent" placeholder="you@example.com" />
          </div>
          <div>
            <label className="block text-sm mb-1 text-muted">Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent" placeholder="Min 8 characters" />
            {password && <div className="mt-1 h-1 rounded-full bg-elevated"><div className={`h-full rounded-full ${strengthColor} transition-all`} style={{ width: strength === 'strong' ? '100%' : strength === 'medium' ? '66%' : '33%' }} /></div>}
          </div>
          <div>
            <label className="block text-sm mb-1 text-muted">Confirm Password</label>
            <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent" />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-accent hover:bg-accent-light text-black font-medium rounded-lg py-2.5 transition-colors disabled:opacity-50">
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="text-sm text-muted text-center mt-4">
          Already have an account? <a href="/login" className="text-accent hover:underline">Sign in</a>
        </p>
      </div>
    </div>
  );
}
