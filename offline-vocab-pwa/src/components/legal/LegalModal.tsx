import React, { useState, useEffect } from 'react';
import { X, Shield, Scale } from 'lucide-react';

export type LegalTab = 'privacy' | 'impressum';

interface LegalModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose
}) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-[#F1F5F9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('privacy')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                tab === 'privacy'
                  ? 'bg-[#0B1221] text-white'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Privacy (Datenschutz)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('impressum')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                tab === 'impressum'
                  ? 'bg-[#0B1221] text-white'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Impressum</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal dialog"
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-[#526077] leading-relaxed">
          {tab === 'privacy' ? (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-extrabold text-[#0B1221]">
                  Datenschutzerklärung / Privacy Policy (DSGVO)
                </h2>
                <p className="text-xs text-[#7C8BA1]">
                  Information pursuant to Art. 13 GDPR (DSGVO) &amp; § 25 TDDDG
                </p>
              </div>

              <div className="bg-[#F4F6F9] rounded-2xl p-4 space-y-1.5">
                <h3 className="font-semibold text-[#0B1221]">1. Controller (Verantwortlicher)</h3>
                <p>
                  See the <strong>Impressum</strong> tab for the operator&apos;s name, postal
                  address, and contact email.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#0B1221]">
                  2. What data klar processes &amp; legal basis
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong className="text-[#0B1221]">Local-first storage (IndexedDB):</strong>{' '}
                    Your flashcards, lecture transcripts, and folders are stored locally on your
                    device. All UI fonts are self-hosted (no external Google Fonts requests).
                  </li>
                  <li>
                    <strong className="text-[#0B1221]">Account &amp; Cloud Sync (Art. 6(1)(b) GDPR):</strong>{' '}
                    If you register via Google OAuth or Email Magic Link (provided by{' '}
                    <strong>Supabase</strong>), we process your email address, user ID, flashcards,
                    and saved lecture notes solely to authenticate you and sync your library across
                    devices.
                  </li>
                  <li>
                    <strong className="text-[#0B1221]">Live Speech-to-Text (Art. 6(1)(b) GDPR):</strong>{' '}
                    When you tap <em>Start Live Captions</em> in Cloud Mode, microphone audio is
                    streamed in real time to <strong>Soniox</strong> for transcription &amp;
                    translation. <strong>klar does not record or store raw audio files.</strong> In
                    Offline/Local Mode, transcription runs locally in your browser.
                  </li>
                  <li>
                    <strong className="text-[#0B1221]">AI Lecture Summaries (Art. 6(1)(b) GDPR):</strong>{' '}
                    When you save or refresh a summary, the text transcript is sent via our Vercel
                    API to <strong>OpenRouter</strong> or <strong>Groq</strong> to generate
                    structured study notes.
                  </li>
                  <li>
                    <strong className="text-[#0B1221]">Shared Notes &amp; Live Class Rooms:</strong>{' '}
                    If you explicitly tap <em>Share notes</em>, a snapshot of that note is stored in
                    Supabase so anyone with the link can view a preview (and full text after signing
                    in). Live Class Rooms relay real-time caption text over{' '}
                    <strong>ntfy.sh</strong> to devices holding your 5-character room code.
                  </li>
                  <li>
                    <strong className="text-[#0B1221]">
                      Abuse Prevention &amp; Daily Quota (Art. 6(1)(f) GDPR &amp; § 25(2) Nr. 2 TDDDG):
                    </strong>{' '}
                    We set one strictly necessary <code>HttpOnly</code> cookie (<code>klar_gid</code>
                    ) and store a salted SHA-256 IP hash and anonymized usage counters in{' '}
                    <strong>Upstash Redis</strong> (auto-deleted after 24h–30 days) to enforce free
                    daily cloud limits and prevent abuse.
                  </li>
                  <li>
                    <strong className="text-[#0B1221]">Cookie-free Analytics:</strong> Hosting and
                    aggregated, cookie-free page-view metrics are provided by{' '}
                    <strong>Vercel</strong> (Vercel Web Analytics).
                  </li>
                </ul>
              </div>

              <div className="bg-[#FEF3C7] text-[#92400E] rounded-2xl p-4 space-y-1">
                <h3 className="font-semibold text-[#78350F]">
                  3. Lecture Recording &amp; Sharing Responsibility (§ 201 StGB)
                </h3>
                <p className="text-xs leading-relaxed">
                  You may only transcribe, save, or share lectures when permitted by your lecturer
                  and university rules. Never share transcripts containing confidential personal
                  data of third parties without their consent.
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#0B1221]">
                  4. Your GDPR Rights (Art. 15–21 DSGVO)
                </h3>
                <p>
                  You have the right to access, rectify, export (Art. 20), and delete (Art. 17) your
                  personal data at any time, as well as the right to lodge a complaint with a German
                  supervisory authority (<em>Datenschutzaufsichtsbehörde</em>). Signed-in users can{' '}
                  <strong>export all data (JSON)</strong> or{' '}
                  <strong>permanently delete their account &amp; cloud data</strong> directly inside{' '}
                  <em>Account → Your klar account</em>.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-extrabold text-[#0B1221]">
                  Impressum
                </h2>
                <p className="text-xs text-[#7C8BA1]">Angaben gemäß § 5 DDG</p>
              </div>

              <div className="bg-[#F4F6F9] rounded-2xl p-4 space-y-2 text-[#0B1221]">
                <p className="font-semibold">Betreiber / Operator:</p>
                <p className="text-sm">
                  Thankgod-Ojali Uchenna Emmanuel
                  <br />
                  Hindenburgstraße 1
                  <br />
                  94469 Deggendorf, Germany
                </p>
                <p className="pt-2 font-semibold">Kontakt / Contact:</p>
                <p className="text-sm">
                  E-Mail:{' '}
                  <a
                    href="mailto:uchennathankgod777@gmail.com"
                    className="text-[#2563EB] hover:underline"
                  >
                    uchennathankgod777@gmail.com
                  </a>
                </p>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#0B1221]">
                  Haftung für Inhalte &amp; Nutzerbeiträge
                </h3>
                <p>
                  klar is a student study tool for live German/English captions and personal lecture
                  notes. Users are solely responsible for ensuring they have the required consent to
                  transcribe or share any lecture content. If you become aware of any copyright or
                  privacy infringement in a shared note, please contact the email above for
                  immediate removal.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
