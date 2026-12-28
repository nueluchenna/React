import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PRIVACY_NOTICE } from '@/lib/constants';

interface LegalPageProps {
  variant: 'impressum' | 'datenschutz';
}

export function LegalPage({ variant }: LegalPageProps) {
  const isImpressum = variant === 'impressum';

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-5 sm:px-8 py-10 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to StudyRoom
        </Link>

        <article className="bg-[#F4F6F9] rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Legal &amp; DSGVO
            </p>
            <h1 className="text-3xl font-display font-extrabold text-[#0B1221]">
              {isImpressum ? 'Impressum' : 'Datenschutzerklärung'}
            </h1>
          </div>

          {isImpressum ? (
            <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-4 text-sm text-[#526077] leading-relaxed">
              <p className="text-[#0B1221] font-semibold">
                Angaben gemäß § 5 DDG (Platzhalter für den MVP-Betrieb):
              </p>
              <p>
                THD StudyRoom — Studierendenprojekt an der Technischen Hochschule Deggendorf
                <br />
                Dieter-Görlitz-Platz 1
                <br />
                94469 Deggendorf, Deutschland
              </p>
              <p>
                <strong className="text-[#0B1221]">Kontakt:</strong>
                <br />
                E-Mail: studyroom-placeholder@stud.th-deg.de
              </p>
              <p className="text-xs text-[#7C8BA1]">
                Hinweis: Bitte vor einem öffentlichen Campus-Rollout mit den vollständigen
                Angaben der verantwortlichen Person / studentischen Initiative ergänzen.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#F0FDFA] p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
                <p className="text-sm text-[#0F766E] font-semibold">{PRIVACY_NOTICE}</p>
              </div>
              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-4 text-sm text-[#526077] leading-relaxed">
                <p>
                  <strong className="text-[#0B1221]">1. Zweck der Verarbeitung:</strong> THD
                  StudyRoom ermöglicht immatrikulierten Studierenden der Technischen Hochschule
                  Deggendorf (<code>@stud.th-deg.de</code>) gemeinsames digitales Lernen
                  (Virtual Body-Doubling).
                </p>
                <p>
                  <strong className="text-[#0B1221]">2. Gespeicherte Daten:</strong> Wir
                  speichern ausschließlich Ihre THD-E-Mail-Adresse zur Authentifizierung, Ihren
                  frei gewählten Anzeigenamen, Ihren Studiengang, Ihre aktuellen Lernziele und
                  Kurs-Tags während einer Session sowie im Bedarfsfall Sicherheitsmeldungen
                  (Reports).
                </p>
                <p>
                  <strong className="text-[#0B1221]">3. Video- &amp; Audiodaten:</strong>{' '}
                  Live-Kamera-, Mikrofon- und Bildschirmübertragungen erfolgen ausschließlich in
                  Echtzeit über LiveKit (WebRTC SFU) und werden{' '}
                  <strong className="text-[#0B1221]">nicht aufgezeichnet oder gespeichert</strong>.
                </p>
                <p>
                  <strong className="text-[#0B1221]">4. Ihre Rechte (DSGVO):</strong> Sie haben
                  jederzeit das Recht auf Auskunft, Berichtigung und Löschung Ihrer gespeicherten
                  Profildaten.
                </p>
              </div>
            </div>
          )}
        </article>
      </main>

      <Footer />
    </div>
  );
}
