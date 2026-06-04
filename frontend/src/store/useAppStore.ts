import { create } from 'zustand';
import type { User } from '@/types';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AppState {
  user: User | null;
  authStatus: AuthStatus;
  activeJobId: string | null;
  setUser: (user: User | null) => void;
  setAuthStatus: (status: AuthStatus) => void;
  setActiveJobId: (id: string | null) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  authStatus: 'loading',
  activeJobId: null,
  setUser: (user) => set({ user, authStatus: user ? 'authenticated' : 'unauthenticated' }),
  setAuthStatus: (authStatus) => set({ authStatus }),
  setActiveJobId: (activeJobId) => set({ activeJobId }),
  logout: () => set({ user: null, authStatus: 'unauthenticated' }),
}));
