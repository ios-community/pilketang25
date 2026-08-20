import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface Candidate {
  id: string;
  name: string;
  nim: string;
  vision: string;
  mission: string;
  photo_url?: string | null;
}

interface PendingSession {
  voting_token: string;
  candidates: Candidate[];
  expiresAt: number;
}

interface VotingSessionState {
  votingToken: string | null;
  candidates: Candidate[];
  expiresAt: number | null;
  error: string | null;
  isLoading: boolean;
  pendingSession: PendingSession | null;
  setSession: (token: string, candidates: Candidate[], expiresAt: number) => void;
  clearSession: () => void;
  setError: (error: string | null) => void;
  setLoading: (loading: boolean) => void;
  setPendingSession: (session: PendingSession | null) => void;
}

export const useVotingStore = create<VotingSessionState>()(
  persist(
    (set) => ({
      votingToken: null,
      candidates: [],
      expiresAt: null,
      error: null,
      isLoading: false,
      pendingSession: null,
      setSession: (token, candidates, expiresAt) =>
        set({ votingToken: token, candidates, expiresAt, isLoading: false, error: null }),
      clearSession: () =>
        set({
          votingToken: null,
          candidates: [],
          expiresAt: null,
          error: null,
          isLoading: false,
          pendingSession: null,
        }),
      setError: (error) => set({ error, isLoading: false }),
      setLoading: (loading) => set({ isLoading: loading }),
      setPendingSession: (session: PendingSession | null) => set({ pendingSession: session }),
    }),
    { name: 'voting-session-storage', storage: createJSONStorage(() => sessionStorage) }
  )
);
