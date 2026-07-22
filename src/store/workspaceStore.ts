import { Euler, Vector3 } from 'three';
import { create } from 'zustand';
import type { PhotoCard, ProcessingState, WorkspaceStats } from '../types/photo';
import { cloneCard, resetCardsToCloud } from '../features/persistence/layoutSerializer';
import { deletePhotoRecord } from '../features/persistence/indexedDb';
import { clamp } from '../utils/math';

type AppPhase = 'landing' | 'processing' | 'workspace';

interface CardTransformPatch {
  position?: Vector3;
  rotation?: Euler;
  scale?: number;
}

interface WorkspaceStore {
  phase: AppPhase;
  cards: PhotoCard[];
  selectedCardId?: string;
  hoveredCardId?: string;
  processing: ProcessingState;
  stats: WorkspaceStats;
  handTrackingEnabled: boolean;
  sidebarCollapsed: boolean;
  setPhase: (phase: AppPhase) => void;
  setCards: (cards: PhotoCard[]) => void;
  updateCardTransform: (id: string, patch: CardTransformPatch) => void;
  selectCard: (id?: string) => void;
  hoverCard: (id?: string) => void;
  toggleStarCard: (id: string) => void;
  removeCard: (id: string) => void;
  resetLayout: () => void;
  setProcessing: (processing: Partial<ProcessingState>) => void;
  resetProcessing: () => void;
  setStats: (stats: Partial<WorkspaceStats>) => void;
  setHandTrackingEnabled: (enabled: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

const initialProcessing: ProcessingState = {
  step: 'idle',
  total: 0,
  completed: 0,
  previews: [],
  message: '',
};

const initialStats: WorkspaceStats = {
  cardCount: 0,
  textureCount: 0,
  memoryEstimateMb: 0,
};

export const useWorkspaceStore = create<WorkspaceStore>((set) => ({
  phase: 'landing',
  cards: [],
  selectedCardId: undefined,
  hoveredCardId: undefined,
  processing: initialProcessing,
  stats: initialStats,
  handTrackingEnabled: false,
  sidebarCollapsed: false,
  setPhase: (phase) => set({ phase }),
  setCards: (cards) =>
    set({
      cards: cards.map(cloneCard),
      selectedCardId: cards[0]?.id,
      stats: {
        cardCount: cards.length,
        textureCount: cards.length,
        memoryEstimateMb: estimateTextureMemory(cards),
        selectedName: cards[0]?.name,
      },
    }),
  updateCardTransform: (id, patch) =>
    set((state) => {
      const cards = state.cards.map((card) =>
        card.id === id
          ? {
              ...card,
              position: patch.position ? patch.position.clone() : card.position.clone(),
              rotation: patch.rotation
                ? patch.rotation.clone()
                : new Euler(card.rotation.x, card.rotation.y, card.rotation.z, card.rotation.order),
              scale: patch.scale === undefined ? card.scale : clamp(patch.scale, 0.2, 7),
            }
          : card,
      );

      return {
        cards,
        stats: {
          ...state.stats,
          selectedName: cards.find((card) => card.id === state.selectedCardId)?.name,
        },
      };
    }),
  selectCard: (id) =>
    set((state) => ({
      selectedCardId: id,
      stats: {
        ...state.stats,
        selectedName: state.cards.find((card) => card.id === id)?.name,
      },
    })),
  hoverCard: (id) => set({ hoveredCardId: id }),
  toggleStarCard: (id) =>
    set((state) => ({
      cards: state.cards.map((card) =>
        card.id === id ? { ...card, starred: !card.starred } : card
      ),
    })),
  removeCard: (id) => {
    void deletePhotoRecord(id);
    set((state) => {
      const cards = state.cards.filter((card) => card.id !== id);
      const selectedCardId = state.selectedCardId === id ? cards[0]?.id : state.selectedCardId;

      return {
        cards,
        selectedCardId,
        stats: {
          cardCount: cards.length,
          textureCount: cards.length,
          memoryEstimateMb: estimateTextureMemory(cards),
          selectedName: cards.find((card) => card.id === selectedCardId)?.name,
        },
      };
    });
  },
  resetLayout: () =>
    set((state) => ({
      cards: resetCardsToCloud(state.cards),
    })),
  setProcessing: (processing) =>
    set((state) => ({
      processing: { ...state.processing, ...processing },
    })),
  resetProcessing: () => set({ processing: initialProcessing }),
  setStats: (stats) =>
    set((state) => ({
      stats: { ...state.stats, ...stats },
    })),
  setHandTrackingEnabled: (enabled) => set({ handTrackingEnabled: enabled }),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
}));

function estimateTextureMemory(cards: PhotoCard[]): number {
  const bytes = cards.reduce((sum, card) => sum + card.width * card.height * 4, 0);
  return Number((bytes / 1024 / 1024).toFixed(1));
}
