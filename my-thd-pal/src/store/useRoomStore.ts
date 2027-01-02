import { create } from 'zustand';

export interface PreJoinConfig {
  roomSlug: string;
  goal: string;
  courseTag: string;
  cameraEnabled: boolean;
  backgroundBlur: boolean;
  videoDeviceId?: string;
  returnToRoomSlug?: string;
  returnToRoomName?: string;
}

interface RoomStoreState {
  preJoinConfig: PreJoinConfig | null;
  activeRoomName: string | null;
  leaveRequestedAt: number | null;
  isPiPSupported: boolean;
  isPiPActive: boolean;
  openPiPHandler: (() => Promise<boolean>) | null;
  setPreJoinConfig: (config: PreJoinConfig) => void;
  setActiveRoomName: (name: string | null) => void;
  setPiPStatus: (status: {
    isSupported: boolean;
    isActive: boolean;
    openPiP: (() => Promise<boolean>) | null;
  }) => void;
  requestLeaveActiveRoom: () => void;
  clearPreJoinConfig: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  preJoinConfig: null,
  activeRoomName: null,
  leaveRequestedAt: null,
  isPiPSupported: false,
  isPiPActive: false,
  openPiPHandler: null,
  setPreJoinConfig: (config) => set({ preJoinConfig: config }),
  setActiveRoomName: (name) => set({ activeRoomName: name }),
  setPiPStatus: ({ isSupported, isActive, openPiP }) =>
    set({
      isPiPSupported: isSupported,
      isPiPActive: isActive,
      openPiPHandler: openPiP,
    }),
  requestLeaveActiveRoom: () => set({ leaveRequestedAt: Date.now() }),
  clearPreJoinConfig: () =>
    set({
      preJoinConfig: null,
      activeRoomName: null,
      leaveRequestedAt: null,
      isPiPActive: false,
      openPiPHandler: null,
    }),
}));
