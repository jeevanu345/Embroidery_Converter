import { useState, FormEvent } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { apiPatch, apiDelete } from '@/api/client';
import type { User } from '@/types';

export default function SettingsPage() {
  const { user, setUser } = useAppStore();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function handleProfileUpdate(e: FormEvent) {
    e.preventDefault();
    setProfileMsg('');
    setProfileLoading(true);
    try {
      const data = await apiPatch<{ user: User }>('/auth/me', { fullName });
      setUser(data.user);
      setProfileMsg('Profile updated successfully.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setProfileMsg(msg || 'Failed to update profile.');
    } finally {
      setProfileLoading(false);
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPasswordMsg('');
    setPasswordError('');

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }

    setPasswordLoading(true);
    try {
      await apiPatch('/auth/me', { currentPassword, newPassword });
      setPasswordMsg('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setPasswordError(msg || 'Failed to change password.');
    } finally {
      setPasswordLoading(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== 'DELETE') return;
    setDeleteLoading(true);
    try {
      await apiDelete('/auth/me');
      useAppStore.getState().logout();
      window.location.href = '/';
    } catch {} finally {
      setDeleteLoading(false);
    }
  }

  if (!user) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <h1 className="font-display font-bold text-2xl">Settings</h1>

      {/* Profile */}
      <section className="bg-surface border border-border-subtle rounded-xl p-6">
        <h2 className="font-display font-bold text-lg mb-4">Profile</h2>
        <form onSubmit={handleProfileUpdate} className="space-y-4">
          <div>
            <label className="block text-sm mb-1 text-muted">Email</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-muted cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-sm mb-1 text-muted">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={profileLoading}
              className="bg-accent hover:bg-accent-light text-black font-semibold rounded-lg px-5 py-2 text-sm transition-colors disabled:opacity-50"
            >
              {profileLoading ? 'Saving...' : 'Save Changes'}
            </button>
            {profileMsg && (
              <span className={`text-sm ${profileMsg.includes('success') ? 'text-success' : 'text-danger'}`}>
                {profileMsg}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Change Password */}
      <section className="bg-surface border border-border-subtle rounded-xl p-6">
        <h2 className="font-display font-bold text-lg mb-4">Change Password</h2>
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="block text-sm mb-1 text-muted">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-sm mb-1 text-muted">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-sm mb-1 text-muted">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent"
            />
          </div>
          {passwordError && <p className="text-sm text-danger">{passwordError}</p>}
          {passwordMsg && <p className="text-sm text-success">{passwordMsg}</p>}
          <button
            type="submit"
            disabled={passwordLoading}
            className="bg-accent hover:bg-accent-light text-black font-semibold rounded-lg px-5 py-2 text-sm transition-colors disabled:opacity-50"
          >
            {passwordLoading ? 'Changing...' : 'Change Password'}
          </button>
        </form>
      </section>

      {/* Danger Zone */}
      <section className="bg-surface border border-danger/20 rounded-xl p-6">
        <h2 className="font-display font-bold text-lg text-danger mb-4">Danger Zone</h2>
        <p className="text-sm text-muted mb-4">
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        <button
          onClick={() => setShowDeleteModal(true)}
          className="bg-danger/10 text-danger border border-danger/20 hover:bg-danger/20 font-semibold rounded-lg px-5 py-2 text-sm transition-colors"
        >
          Delete Account
        </button>

        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDeleteModal(false)} />
            <div className="relative bg-surface border border-border-subtle rounded-xl p-6 w-full max-w-md">
              <h3 className="font-display font-bold text-lg text-danger mb-2">Delete Account</h3>
              <p className="text-sm text-muted mb-4">
                This will permanently delete your account and all your data. Type <strong>DELETE</strong> to confirm.
              </p>
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Type DELETE"
                className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-white focus:outline-none focus:border-danger mb-4"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirm !== 'DELETE' || deleteLoading}
                  className="flex-1 bg-danger hover:bg-red-600 text-white font-semibold rounded-lg py-2 text-sm transition-colors disabled:opacity-50"
                >
                  {deleteLoading ? 'Deleting...' : 'Delete My Account'}
                </button>
                <button
                  onClick={() => { setShowDeleteModal(false); setDeleteConfirm(''); }}
                  className="flex-1 border border-border-subtle hover:bg-elevated rounded-lg py-2 text-sm transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
