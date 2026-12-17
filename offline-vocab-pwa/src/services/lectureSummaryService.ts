import { LectureSummary, LectureTranscriptEntry } from '../types/flashcard';
import {
  BAVARIAN_AND_TECH_LEXICON,
  classifyGermanToken,
  getStoredGroqKey,
  stripPunctuation
} from './translationService';

function formatTranscriptForPrompt(entries: LectureTranscriptEntry[]): string {
  return entries
    .map((e) => `[${e.timeLabel}] DE: ${e.german}${e.english ? ` | EN: ${e.english}` : ''}`)
    .join('\n');
}

/**
 * Smart offline/fallback lecture summary extractor when offline or no GROQ_API_KEY is set.
 * Detects key technical/Bavarian terms, potential to-dos/deadlines, and highlights.
 */
function buildLocalFallbackSummary(
  entries: LectureTranscriptEntry[],
  dateLabel: string
): LectureSummary {
  const keyTermsMap = new Map<string, string>();
  const actionItems: string[] = [];

  const todoPattern =
    /\b(hausaufgabe|übung|klausur|prüfung|abgabe|nächste woche|morgen|lesen|kapitel|blatt|aufgabe|homework|exam|deadline|assignment|read|chapter|exercise|submit|due|next week)\b/i;

  for (const entry of entries) {
    const combined = `${entry.german} ${entry.english}`;
    if (todoPattern.test(combined) && actionItems.length < 5) {
      actionItems.push(`[${entry.timeLabel}] ${entry.english || entry.german}`);
    }

    for (const rawWord of entry.german.split(/\s+/)) {
      const clean = stripPunctuation(rawWord);
      if (!clean || clean.length < 3) continue;
      const lower = clean.toLowerCase();
      if (keyTermsMap.has(lower)) continue;

      const tokenType = classifyGermanToken(clean);
      const dict = BAVARIAN_AND_TECH_LEXICON[lower];
      if (dict) {
        keyTermsMap.set(lower, `${clean}|||${dict.translation}`);
      } else if (tokenType === 'tech' && keyTermsMap.size < 6) {
        keyTermsMap.set(lower, `${clean}|||Technical term from lecture`);
      }
    }
  }

  const keyTerms = Array.from(keyTermsMap.values())
    .slice(0, 6)
    .map((val) => {
      const [term, meaning] = val.split('|||');
      return { term, meaning };
    });

  const inferredTitle =
    keyTerms.length > 0
      ? `${keyTerms
          .slice(0, 2)
          .map((k) => k.term)
          .join(' & ')} Lecture`
      : `Lecture Notes · ${dateLabel}`;

  const keyPoints = entries
    .slice(0, 5)
    .map((e) => e.english || e.german)
    .filter(Boolean);

  const overview =
    entries.length > 0
      ? `Captured ${entries.length} timestamped ${
          entries.length === 1 ? 'segment' : 'segments'
        } on ${dateLabel}. ${entries[0].english || entries[0].german}`
      : `Lecture recorded on ${dateLabel}.`;

  return {
    title: inferredTitle,
    overview,
    keyPoints,
    actionItems,
    keyTerms,
    generatedAt: new Date(),
    source: 'local'
  };
}

export async function generateLectureSummary(
  entries: LectureTranscriptEntry[],
  createdAt: Date
): Promise<LectureSummary> {
  const dateLabel = createdAt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const formattedTranscript = formatTranscriptForPrompt(entries);

  // 1. Try server-side AI summary endpoint (/api/summarize-lecture)
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      const res = await fetch('/api/summarize-lecture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: formattedTranscript, dateLabel })
      });

      if (res.ok) {
        const data = await res.json();
        return {
          title: data.title || `Lecture · ${dateLabel}`,
          overview: data.overview || '',
          keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
          actionItems: Array.isArray(data.actionItems) ? data.actionItems : [],
          keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
          generatedAt: new Date(),
          source: 'ai'
        };
      }
    } catch {
      // Fall through to client Groq key or local summary
    }

    // 2. If user entered a custom Groq key in Advanced Options, use it directly
    const customGroqKey = getStoredGroqKey();
    if (customGroqKey) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${customGroqKey}`
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'Summarize this German/English university lecture like Google Meet notes. Return JSON with keys: "title" (inferred topic), "overview" (2-3 sentences), "keyPoints" (string[]), "actionItems" (string[] of to-dos/deadlines, [] if none), "keyTerms" ({term, meaning}[]).'
              },
              {
                role: 'user',
                content: `Date: ${dateLabel}\n\n${formattedTranscript.slice(0, 18000)}`
              }
            ]
          })
        });

        if (res.ok) {
          const data = await res.json();
          const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
          return {
            title: String(parsed.title || `Lecture · ${dateLabel}`).trim(),
            overview: String(parsed.overview || '').trim(),
            keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
            actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
            keyTerms: Array.isArray(parsed.keyTerms) ? parsed.keyTerms : [],
            generatedAt: new Date(),
            source: 'ai'
          };
        }
      } catch {
        // Fall back to local summary
      }
    }
  }

  // 3. Offline / fallback local summary
  return buildLocalFallbackSummary(entries, dateLabel);
}
