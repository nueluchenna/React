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
  setPreJoinConfig: (config: PreJoinConfig) => void;
  setActiveRoomName: (name: string | null) => void;
  requestLeaveActiveRoom: () => void;
  clearPreJoinConfig: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  preJoinConfig: null,
  activeRoomName: null,
  leaveRequestedAt: null,
  setPreJoinConfig: (config) => set({ preJoinConfig: config }),
  setActiveRoomName: (name) => set({ activeRoomName: name }),
  requestLeaveActiveRoom: () => set({ leaveRequestedAt: Date.now() }),
  clearPreJoinConfig: () =>
    set({ preJoinConfig: null, activeRoomName: null, leaveRequestedAt: null }),
}));
