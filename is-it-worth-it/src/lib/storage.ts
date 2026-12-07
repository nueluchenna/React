"use client";

import {
  UserProfileSchema,
  type ScanHistoryEntry,
  type UserProfile,
} from "@/lib/types";

const PROFILE_KEY = "iiwi_user_profile_v1";
const HISTORY_KEY = "iiwi_scan_history_v1";
const MAX_HISTORY_ITEMS = 30;

export const DEFAULT_PROFILE: UserProfile = UserProfileSchema.parse({});

export function loadUserProfile(): UserProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return UserProfileSchema.parse(JSON.parse(raw));
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveUserProfile(profile: UserProfile): UserProfile {
  const valid = UserProfileSchema.parse(profile);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(valid));
  }
  return valid;
}

export function loadScanHistory(): ScanHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScanHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendScanHistory(entry: ScanHistoryEntry): ScanHistoryEntry[] {
  const existing = loadScanHistory();
  const next = [entry, ...existing].slice(0, MAX_HISTORY_ITEMS);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }
  return next;
}

export function deleteScanHistoryEntry(id: string): ScanHistoryEntry[] {
  const next = loadScanHistory().filter((item) => item.id !== id);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }
  return next;
}

export function clearScanHistory(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(HISTORY_KEY);
  }
}
