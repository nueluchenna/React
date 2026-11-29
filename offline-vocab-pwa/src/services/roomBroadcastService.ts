export interface BroadcastSentenceMessage {
  id: string;
  rawText: string;
  translatedText: string;
  timestamp: number;
}

const TOPIC_PREFIX = 'techvocab-bav-room-';

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function broadcastLectureSentence(
  roomCode: string,
  rawText: string,
  translatedText: string
): Promise<void> {
  const cleanCode = roomCode.trim().toUpperCase();
  if (!cleanCode || !rawText.trim()) return;

  const payload: BroadcastSentenceMessage = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    rawText: rawText.trim(),
    translatedText: translatedText.trim(),
    timestamp: Date.now()
  };

  // 1. Local tab broadcast (instant if testing in two browser tabs)
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(`${TOPIC_PREFIX}${cleanCode}`);
      bc.postMessage(payload);
      bc.close();
    } catch {}
  }

  // 2. Cross-device live room broadcast over HTTPS (works through university eduroam Wi-Fi & 4G/5G)
  try {
    await fetch(`https://ntfy.sh/${TOPIC_PREFIX}${cleanCode}`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.warn('[RoomBroadcast] Failed to publish sentence:', err);
  }
}

export function subscribeToLectureRoom(
  roomCode: string,
  onSentence: (msg: BroadcastSentenceMessage) => void,
  onStatusChange?: (connected: boolean) => void
): () => void {
  const cleanCode = roomCode.trim().toUpperCase();
  const seenIds = new Set<string>();

  const handleIncoming = (data: BroadcastSentenceMessage) => {
    if (!data || !data.id || !data.rawText) return;
    if (seenIds.has(data.id)) return;
    seenIds.add(data.id);
    onSentence(data);
  };

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(`${TOPIC_PREFIX}${cleanCode}`);
      bc.onmessage = (e) => handleIncoming(e.data);
    } catch {}
  }

  const es = new EventSource(`https://ntfy.sh/${TOPIC_PREFIX}${cleanCode}/sse`);

  es.onopen = () => {
    onStatusChange?.(true);
  };

  es.onerror = () => {
    onStatusChange?.(false);
  };

  es.onmessage = (event) => {
    try {
      const wrapper = JSON.parse(event.data);
      if (wrapper?.event === 'message' && wrapper?.message) {
        const payload: BroadcastSentenceMessage = JSON.parse(wrapper.message);
        handleIncoming(payload);
      }
    } catch {}
  };

  return () => {
    es.close();
    bc?.close();
    onStatusChange?.(false);
  };
}
