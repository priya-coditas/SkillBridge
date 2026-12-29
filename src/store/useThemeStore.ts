import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { safeStorage } from '../services/safeStorage'

interface ThemeState {
  theme: 'light' | 'dark'
  toggleTheme: () => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'dark',
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
    }),
    // An older name, kept so people do not lose their saved light or dark choice.
    { name: 'la-ai-agents', storage: safeStorage(), partialize: ({ theme }) => ({ theme }) },
  ),
)
