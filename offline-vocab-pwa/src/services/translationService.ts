import { ClozePayload } from '../types/worker';
import { getAuthAccessToken } from './authService';

const SONIOX_KEY_STORAGE = 'techvocab_soniox_api_key';
const SONIOX_MODEL_STORAGE = 'techvocab_soniox_model';
const GROQ_KEY_STORAGE = 'techvocab_groq_api_key';
const COURSE_TOPIC_STORAGE = 'techvocab_course_topic';

export function getStoredSonioxKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(SONIOX_KEY_STORAGE) || '';
}

export function setStoredSonioxKey(key: string): void {
  if (typeof window === 'undefined') return;
  if (key.trim()) {
    localStorage.setItem(SONIOX_KEY_STORAGE, key.trim());
  } else {
    localStorage.removeItem(SONIOX_KEY_STORAGE);
  }
}

export function getStoredSonioxModel(): string {
  if (typeof window === 'undefined') return 'stt-rt-preview';
  return localStorage.getItem(SONIOX_MODEL_STORAGE) || 'stt-rt-preview';
}

export function setStoredSonioxModel(model: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SONIOX_MODEL_STORAGE, model.trim() || 'stt-rt-preview');
}

export interface TemporaryKeyResult {
  apiKey: string | null;
  remainingSeconds?: number;
  dailyLimitSeconds?: number;
  limitReached?: boolean;
  limitMessage?: string;
}

/**
 * Fetches a single-use, quota-checked temporary Soniox WebSocket key from /api/soniox-token.
 */
export async function fetchTemporarySonioxKey(): Promise<TemporaryKeyResult> {
  try {
    const token = await getAuthAccessToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch('/api/soniox-token', {
      method: 'POST',
      headers,
      signal: controller.signal
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));

    if (res.status === 429) {
      return {
        apiKey: null,
        remainingSeconds: 0,
        dailyLimitSeconds: data?.dailyLimitSeconds,
        limitReached: true,
        limitMessage:
          data?.error ||
          'Daily free cloud pool is full — switched to local mode so you can keep translating.'
      };
    }

    if (!res.ok) return { apiKey: null };

    return {
      apiKey: typeof data?.apiKey === 'string' && data.apiKey.trim() ? data.apiKey.trim() : null,
      remainingSeconds:
        typeof data?.remainingSeconds === 'number' ? data.remainingSeconds : undefined,
      dailyLimitSeconds:
        typeof data?.dailyLimitSeconds === 'number' ? data.dailyLimitSeconds : undefined
    };
  } catch {
    return { apiKey: null };
  }
}

export interface HeartbeatResult {
  allowed: boolean;
  remainingSeconds?: number;
  message?: string;
}

/**
 * Deducts active streaming seconds (default 60s) from guest & global daily Redis counters.
 */
export async function sendCloudHeartbeat(
  seconds = 60,
  isFinal = false
): Promise<HeartbeatResult> {
  try {
    const token = await getAuthAccessToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch('/api/soniox-heartbeat', {
      method: 'POST',
      headers,
      keepalive: isFinal,
      body: JSON.stringify({ seconds: Math.max(1, Math.round(seconds)), final: isFinal })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 429 || data?.allowed === false) {
      return {
        allowed: false,
        remainingSeconds: 0,
        message:
          data?.message ||
          'Daily free cloud limit reached — switched to local mode so you can keep translating.'
      };
    }
    return {
      allowed: true,
      remainingSeconds:
        typeof data?.remainingSeconds === 'number' ? data.remainingSeconds : undefined
    };
  } catch {
    return { allowed: true };
  }
}

export function getStoredGroqKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(GROQ_KEY_STORAGE) || '';
}

export function setStoredGroqKey(key: string): void {
  if (typeof window === 'undefined') return;
  if (key.trim()) {
    localStorage.setItem(GROQ_KEY_STORAGE, key.trim());
  } else {
    localStorage.removeItem(GROQ_KEY_STORAGE);
  }
}

export function getStoredCourseTopic(): string {
  if (typeof window === 'undefined') {
    return 'Regelungstechnik, Maschinenbau, Elektrotechnik, Informatik';
  }
  return (
    localStorage.getItem(COURSE_TOPIC_STORAGE) ||
    'Regelungstechnik, Maschinenbau, Elektrotechnik, Informatik'
  );
}

export function setStoredCourseTopic(topic: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(COURSE_TOPIC_STORAGE, topic.trim());
}

export async function verifyGroqApiKey(
  key: string
): Promise<{ valid: boolean; message: string }> {
  const cleanKey = key.trim();
  if (!cleanKey) {
    return { valid: false, message: 'Please paste a Groq API key (starts with gsk_).' };
  }
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${cleanKey}` }
    });
    if (res.ok) {
      return {
        valid: true,
        message: 'Groq Key Verified!'
      };
    }
    return { valid: false, message: `Invalid Groq key (HTTP ${res.status}).` };
  } catch (err: any) {
    return { valid: false, message: err?.message || 'Network error while verifying key.' };
  }
}

/**
 * Built-in Offline Dictionary for common Bavarian dialect expressions & German technical university terms.
 */
export const BAVARIAN_AND_TECH_LEXICON: Record<
  string,
  { translation: string; hochdeutsch?: string; isTech?: boolean; isBavarian?: boolean }
> = {
  // Bavarian Dialect & Spoken Southern German
  ned: { translation: 'not (nicht)', hochdeutsch: 'nicht', isBavarian: true },
  net: { translation: 'not (nicht)', hochdeutsch: 'nicht', isBavarian: true },
  fei: {
    translation: 'really / mind you (Bavarian emphasis particle)',
    hochdeutsch: 'übrigens / wirklich',
    isBavarian: true
  },
  ebbs: { translation: 'something (etwas)', hochdeutsch: 'etwas', isBavarian: true },
  eppes: { translation: 'something (etwas)', hochdeutsch: 'etwas', isBavarian: true },
  bissl: { translation: 'a little bit (ein bisschen)', hochdeutsch: 'ein bisschen', isBavarian: true },
  bisserl: { translation: 'a little bit (ein bisschen)', hochdeutsch: 'ein bisschen', isBavarian: true },
  gsagt: { translation: 'said (gesagt)', hochdeutsch: 'gesagt', isBavarian: true },
  gmacht: { translation: 'made / done (gemacht)', hochdeutsch: 'gemacht', isBavarian: true },
  schaug: { translation: 'look (schau)', hochdeutsch: 'schau', isBavarian: true },
  schaugn: { translation: 'to look (schauen)', hochdeutsch: 'schauen', isBavarian: true },
  heuer: { translation: 'this year (dieses Jahr)', hochdeutsch: 'dieses Jahr', isBavarian: true },
  eh: { translation: 'anyway / of course (ohnehin)', hochdeutsch: 'ohnehin / sowieso', isBavarian: true },
  servus: { translation: 'hello / goodbye', hochdeutsch: 'Hallo / Auf Wiedersehen', isBavarian: true },
  habediehre: { translation: 'pleased to meet you / wow', hochdeutsch: 'Habe die Ehre', isBavarian: true },
  passt: { translation: 'all good / fine (passt schon)', hochdeutsch: 'in Ordnung', isBavarian: true },
  freilich: { translation: 'of course / certainly', hochdeutsch: 'natürlich / selbstverständlich', isBavarian: true },
  schmarrn: { translation: 'nonsense / rubbish', hochdeutsch: 'Unsinn', isBavarian: true },
  gaudi: { translation: 'fun / enjoyment', hochdeutsch: 'Spaß', isBavarian: true },
  dahoam: { translation: 'at home (daheim)', hochdeutsch: 'zu Hause / daheim', isBavarian: true },
  mia: { translation: 'we / us (wir / mir)', hochdeutsch: 'wir / mir', isBavarian: true },
  enk: { translation: 'you plural (euch)', hochdeutsch: 'euch', isBavarian: true },
  ois: { translation: 'everything (alles)', hochdeutsch: 'alles', isBavarian: true },
  koana: { translation: 'nobody (keiner)', hochdeutsch: 'keiner', isBavarian: true },
  san: { translation: 'are (sind)', hochdeutsch: 'sind', isBavarian: true },
  ham: { translation: 'have (haben)', hochdeutsch: 'haben', isBavarian: true },
  des: { translation: 'that / the (das)', hochdeutsch: 'das', isBavarian: true },
  koa: { translation: 'no / none (kein)', hochdeutsch: 'kein', isBavarian: true },

  // Engineering & University Technical Terms
  regelungstechnik: { translation: 'control engineering', isTech: true },
  regelkreis: { translation: 'control loop', isTech: true },
  rückkopplung: { translation: 'feedback (control loop)', isTech: true },
  übertragungsfunktion: { translation: 'transfer function', isTech: true },
  führungsgröße: { translation: 'reference variable / setpoint', isTech: true },
  stellgröße: { translation: 'manipulated variable / control output', isTech: true },
  störgröße: { translation: 'disturbance variable', isTech: true },
  regelgröße: { translation: 'controlled variable', isTech: true },
  totzeit: { translation: 'dead time / delay time', isTech: true },
  kennlinie: { translation: 'characteristic curve', isTech: true },
  wirkungsgrad: { translation: 'efficiency', isTech: true },
  differentialgleichung: { translation: 'differential equation', isTech: true },
  eigenwert: { translation: 'eigenvalue', isTech: true },
  eigenvektor: { translation: 'eigenvector', isTech: true },
  halbleiter: { translation: 'semiconductor', isTech: true },
  spannung: { translation: 'voltage / mechanical stress', isTech: true },
  stromstärke: { translation: 'electric current intensity', isTech: true },
  widerstand: { translation: 'resistance / resistor', isTech: true },
  kondensator: { translation: 'capacitor', isTech: true },
  spule: { translation: 'inductor / coil', isTech: true },
  verstärker: { translation: 'amplifier', isTech: true },
  abtastung: { translation: 'sampling', isTech: true },
  abtastrate: { translation: 'sampling rate', isTech: true },
  schwingung: { translation: 'oscillation / vibration', isTech: true },
  dämpfung: { translation: 'damping / attenuation', isTech: true },
  drehmoment: { translation: 'torque', isTech: true },
  trägheitsmoment: { translation: 'moment of inertia', isTech: true },
  festigkeitslehre: { translation: 'strength of materials / mechanics of materials', isTech: true },
  strömungsmechanik: { translation: 'fluid mechanics', isTech: true },
  wärmeübertragung: { translation: 'heat transfer', isTech: true },
  thermodynamik: { translation: 'thermodynamics', isTech: true },
  grenzfrequenz: { translation: 'cutoff frequency', isTech: true },
  bandbreite: { translation: 'bandwidth', isTech: true },
  schnittstelle: { translation: 'interface', isTech: true },
  speicher: { translation: 'memory / storage', isTech: true },
  betriebssystem: { translation: 'operating system', isTech: true },
  datenbank: { translation: 'database', isTech: true }
};

const TECH_SUFFIXES = [
  'technik',
  'verfahren',
  'gleichung',
  'funktion',
  'größe',
  'system',
  'spannung',
  'strömung',
  'wirkung',
  'frequenz',
  'moment',
  'kreis',
  'lehre',
  'mechanik',
  'dynamik',
  'schaltung',
  'leistung',
  'widerstand',
  'energie'
];

export function stripPunctuation(word: string): string {
  return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').trim();
}

export function classifyGermanToken(rawToken: string): 'bavarian' | 'tech' | 'normal' {
  const clean = stripPunctuation(rawToken).toLowerCase();
  if (!clean) return 'normal';

  const entry = BAVARIAN_AND_TECH_LEXICON[clean];
  if (entry?.isBavarian) return 'bavarian';
  if (entry?.isTech) return 'tech';

  if (clean.length >= 13 && /^[a-zäöüß]+$/i.test(clean)) {
    return 'tech';
  }
  for (const suffix of TECH_SUFFIXES) {
    if (clean.length > suffix.length + 2 && clean.endsWith(suffix)) {
      return 'tech';
    }
  }
  return 'normal';
}

export function buildClozeSentence(sentence: string, targetWord: string): string {
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const boundaryRegex = new RegExp(`(?<=^|[^\\p{L}\\p{N}])(${escaped})(?=$|[^\\p{L}\\p{N}])`, 'giu');
  if (boundaryRegex.test(sentence)) return sentence.replace(boundaryRegex, '[_____]');
  return sentence.replace(new RegExp(escaped, 'gi'), '[_____]');
}

const translationCache = new Map<string, string>();

/**
 * Translates a German/Bavarian sentence or term using Groq Llama-3.3-70B if a Groq key is configured.
 */
async function groqSentenceTranslate(text: string, groqKey: string): Promise<string> {
  const clean = text.trim();
  const cacheKey = `groq:${clean.toLowerCase()}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.1,
        max_tokens: 180,
        messages: [
          {
            role: 'system',
            content:
              'Translate the following German (or Bavarian-accented German) text into natural, accurate English. Output ONLY the English translation without quotes or commentary.'
          },
          {
            role: 'user',
            content: clean
          }
        ]
      })
    });

    if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
    const data = await res.json();
    const translated = (data.choices?.[0]?.message?.content || '').trim();
    if (translated) {
      translationCache.set(cacheKey, translated);
      return translated;
    }
  } finally {
    clearTimeout(timer);
  }
  throw new Error('Groq sentence translation unavailable');
}

async function fastGoogleTranslate(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';

  const cacheKey = `gt:${clean.toLowerCase()}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=en&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.[0])) {
      const translated = data[0]
        .map((part: any) => part?.[0] || '')
        .join('')
        .trim();
      if (translated) {
        translationCache.set(cacheKey, translated);
        return translated;
      }
    }
  } finally {
    clearTimeout(timer);
  }
  throw new Error('Fast translation endpoint unavailable');
}

async function fastMyMemoryTranslate(text: string): Promise<string> {
  const clean = text.trim();
  const cacheKey = `mm:${clean.toLowerCase()}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=de|en`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const translated = data?.responseData?.translatedText?.trim();
    if (translated) {
      translationCache.set(cacheKey, translated);
      return translated;
    }
  } finally {
    clearTimeout(timer);
  }
  throw new Error('Secondary translation endpoint unavailable');
}

async function groqContextualTranslate(
  cleanWord: string,
  sentence: string,
  groqKey: string
): Promise<{ translatedWord: string; translatedSentence: string; backAnswer: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a German/Bavarian technical university vocabulary assistant. Given a German (or Bavarian-accented) sentence and a target word, return JSON with keys: "translatedWord" (concise English meaning in this context), "hochdeutsch" (standard German base form + article der/die/das if noun, or Bavarian->Hochdeutsch mapping if dialect), and "translatedSentence" (natural English translation of the sentence).'
          },
          {
            role: 'user',
            content: `Target word: "${cleanWord}"\nSentence: "${sentence}"`
          }
        ]
      })
    });

    if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
    const data = await res.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    const translatedWord = (parsed.translatedWord || '').trim();
    const hochdeutsch = (parsed.hochdeutsch || cleanWord).trim();
    const translatedSentence = (parsed.translatedSentence || '').trim();

    if (translatedWord && translatedSentence) {
      const backAnswer =
        hochdeutsch && hochdeutsch.toLowerCase() !== cleanWord.toLowerCase()
          ? `${cleanWord} (${hochdeutsch}) - ${translatedWord}`
          : `${cleanWord} - ${translatedWord}`;
      return { translatedWord, translatedSentence, backAnswer };
    }
  } finally {
    clearTimeout(timer);
  }
  throw new Error('Groq contextual translation failed');
}

const WHISPER_HALLUCINATIONS = [
  /^(Untertitel|Vielen Dank|Danke|Tschüss|Bis bald|Musik|Applaus|Thank you|Subtitles).*$/i,
  /^Vorlesung in Bayern.*$/i
];

export async function transcribeWithGroqWhisper(
  audioBlob: Blob,
  groqKey: string
): Promise<string> {
  const topic = getStoredCourseTopic();
  const ext = audioBlob.type.includes('mp4') ? 'mp4' : 'webm';
  const formData = new FormData();
  formData.append('file', audioBlob, `chunk.${ext}`);
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('language', 'de');
  formData.append('temperature', '0');
  formData.append(
    'prompt',
    `Vorlesung in Bayern (Hochdeutsch und Bairisch). Fachbegriffe: ${topic}.`
  );

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqKey}`
    },
    body: formData
  });

  if (!res.ok) {
    throw new Error(`Groq Whisper HTTP ${res.status}`);
  }
  const data = await res.json();
  const raw = (data?.text || '').trim();
  if (!raw) return '';

  for (const pattern of WHISPER_HALLUCINATIONS) {
    if (pattern.test(raw)) return '';
  }
  return raw;
}

export async function translateSingleText(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';

  const lexiconMatch = BAVARIAN_AND_TECH_LEXICON[clean.toLowerCase()];
  if (lexiconMatch) {
    return lexiconMatch.translation;
  }

  const groqKey = getStoredGroqKey();
  if (groqKey) {
    try {
      return await groqSentenceTranslate(clean, groqKey);
    } catch {
      // Fall back to Google/MyMemory below
    }
  }

  try {
    return await fastGoogleTranslate(clean);
  } catch {
    try {
      return await fastMyMemoryTranslate(clean);
    } catch {
      return '';
    }
  }
}

export async function generateClozeCardFast(
  word: string,
  sentence: string,
  existingSentenceTranslation?: string
): Promise<ClozePayload> {
  const cleanWord = stripPunctuation(word);
  if (!cleanWord) {
    throw new Error('Selected token is not a valid German word.');
  }

  const requestId = `cloze-${Date.now()}`;
  const frontCloze = buildClozeSentence(sentence, cleanWord);
  const lexiconEntry = BAVARIAN_AND_TECH_LEXICON[cleanWord.toLowerCase()];
  const groqKey = getStoredGroqKey();

  if (groqKey && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      const groqRes = await groqContextualTranslate(cleanWord, sentence, groqKey);
      return {
        requestId,
        targetWord: cleanWord,
        translatedWord: groqRes.translatedWord,
        originalSentence: sentence,
        translatedSentence: groqRes.translatedSentence,
        frontCloze,
        backAnswer: groqRes.backAnswer
      };
    } catch {
      // Fall back to standard fast translation below
    }
  }

  const [translatedWordRaw, translatedSentence] = await Promise.all([
    lexiconEntry ? Promise.resolve(lexiconEntry.translation) : translateSingleText(cleanWord),
    existingSentenceTranslation
      ? Promise.resolve(existingSentenceTranslation)
      : translateSingleText(sentence)
  ]);

  const translatedWord = stripPunctuation(translatedWordRaw) || translatedWordRaw || cleanWord;
  const backAnswer = lexiconEntry?.hochdeutsch
    ? `${cleanWord} [Hochdeutsch: ${lexiconEntry.hochdeutsch}] - ${translatedWord}`
    : `${cleanWord} - ${translatedWord}`;

  return {
    requestId,
    targetWord: cleanWord,
    translatedWord,
    originalSentence: sentence,
    translatedSentence: translatedSentence || sentence,
    frontCloze,
    backAnswer
  };
}
