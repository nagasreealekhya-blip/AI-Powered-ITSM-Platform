/**
 * Incident store — Zustand store for incident-related UI state.
 *
 * Manages:
 * - Selected ticket (for detail view)
 * - List filters (status, priority, category, search)
 * - UI flags (creating, editing, refreshing)
 *
 * Designed to be used alongside TanStack Query for server state.
 * This store holds only client/UI state.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ListIncidentsQuery } from '@/types';

interface IncidentFilterState extends ListIncidentsQuery {}

interface IncidentStore {
  // --- UI state ---
  selectedTicketId: string | null;
  isCreating: boolean;
  isEditing: boolean;
  refreshing: boolean;

  // --- Filter state (persisted to localStorage) ---
  filter: IncidentFilterState;

  // --- Actions ---
  setSelectedTicketId: (id: string | null) => void;
  setCreating: (creating: boolean) => void;
  setEditing: (editing: boolean) => void;
  setRefreshing: (refreshing: boolean) => void;
  setFilter: (filter: Partial<IncidentFilterState>) => void;
  resetFilter: () => void;
  clearSelection: () => void;
}

const DEFAULT_FILTER: IncidentFilterState = {
  page: 1,
  limit: 20,
  status: undefined,
  assigneeId: undefined,
  categoryId: undefined,
  priorityId: undefined,
  search: undefined,
  sortBy: 'createdAt',
  sortOrder: 'DESC',
};

export const useIncidentStore = create<IncidentStore>()(
  persist(
    (set) => ({
      // Initial state
      selectedTicketId: null,
      isCreating: false,
      isEditing: false,
      refreshing: false,
      filter: { ...DEFAULT_FILTER },

      // Actions
      setSelectedTicketId: (id) => set({ selectedTicketId: id }),
      clearSelection: () => set({ selectedTicketId: null }),
      setCreating: (creating) => set({ isCreating: creating }),
      setEditing: (editing) => set({ isEditing: editing }),
      setRefreshing: (refreshing) => set({ refreshing }),
      setFilter: (partialFilter) =>
        set((state) => ({ filter: { ...state.filter, ...partialFilter } })),
      resetFilter: () => set({ filter: { ...DEFAULT_FILTER } }),
    }),
    {
      name: 'incident-store',
      partialize: (state) => ({ filter: state.filter }),
    },
  ),
);
