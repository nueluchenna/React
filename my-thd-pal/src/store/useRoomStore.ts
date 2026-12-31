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
  setPreJoinConfig: (config: PreJoinConfig) => void;
  clearPreJoinConfig: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  preJoinConfig: null,
  setPreJoinConfig: (config) => set({ preJoinConfig: config }),
  clearPreJoinConfig: () => set({ preJoinConfig: null }),
}));
