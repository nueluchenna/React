import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PRIVACY_NOTICE } from '@/lib/constants';

interface LegalPageProps {
  variant: 'impressum' | 'datenschutz';
}

const CONTACT_EMAIL = 'uchennathankgod777@gmail.com';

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
                Angaben gemäß § 5 DDG (Privates, nicht-kommerzielles Studierendenprojekt)
              </p>

              <p>
                <strong className="text-[#0B1221]">Verantwortlich:</strong>
                <br />
                Uchenna Thankgod-Ojali (TGB)
                <br />
                Deggendorf, Deutschland
              </p>

              <p>
                <strong className="text-[#0B1221]">Kontakt:</strong>
                <br />
                E-Mail:{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-[#2563EB] hover:underline font-medium"
                >
                  {CONTACT_EMAIL}
                </a>
                <br />
                Web:{' '}
                <a
                  href="https://tgbuilds.de/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2563EB] hover:underline font-medium"
                >
                  https://tgbuilds.de/
                </a>
              </p>

              <div className="rounded-2xl bg-[#F4F6F9] p-4 text-xs text-[#526077] space-y-1">
                <p className="font-semibold text-[#0B1221]">Hinweis zur Unabhängigkeit</p>
                <p>
                  THD StudyRoom ist ein unabhängiges, nicht-kommerzielles Studierendenprojekt
                  und <strong>kein offizielles Angebot</strong> der Technischen Hochschule
                  Deggendorf (THD).
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#F0FDFA] p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
                <p className="text-sm text-[#0F766E] font-semibold">{PRIVACY_NOTICE}</p>
              </div>

              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-4 text-sm text-[#526077] leading-relaxed">
                <p>
                  <strong className="text-[#0B1221]">1. Verantwortlicher:</strong> Uchenna
                  Thankgod-Ojali (TGB), E-Mail:{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-[#2563EB] hover:underline font-medium"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>

                <p>
                  <strong className="text-[#0B1221]">2. Zweck &amp; Rechtsgrundlage:</strong>{' '}
                  THD StudyRoom ermöglicht Studierenden der Technischen Hochschule Deggendorf (
                  <code>@stud.th-deg.de</code>) gemeinsames digitales Lernen in virtuellen
                  Lernräumen. Die Verarbeitung erfolgt auf Grundlage von Art. 6 Abs. 1 lit.
                  b DSGVO (Bereitstellung des Dienstes) bzw. Art. 6 Abs. 1 lit. f DSGVO
                  (Sicherheit und Missbrauchsprävention).
                </p>

                <p>
                  <strong className="text-[#0B1221]">3. Gespeicherte Daten:</strong> Wir
                  speichern Ihre <code>@stud.th-deg.de</code>-E-Mail-Adresse zur
                  Authentifizierung, Ihren frei gewählten Anzeigenamen, Ihren Studiengang, Ihre
                  Lernziele/Kurs-Tags während einer Session sowie im Bedarfsfall
                  Sicherheitsmeldungen (Reports). Zur Verbesserung der Plattform erfassen wir
                  zudem ohne Tracking-Cookies und ohne Speicherung von IP-Adressen
                  grundlegende Nutzungsereignisse innerhalb der App (z.&nbsp;B. Seitenaufrufe,
                  Einladungs-Klicks oder genutzte Raumfunktionen gemäß Art. 6 Abs. 1 lit. f
                  DSGVO). Nachrichten im Pausen-Chat werden ausschließlich temporär per
                  Broadcast übertragen und{' '}
                  <strong className="text-[#0B1221]">nicht gespeichert</strong>.
                </p>

                <p>
                  <strong className="text-[#0B1221]">
                    4. Live-Video, Audio &amp; Bildschirmfreigabe:
                  </strong>{' '}
                  Kamera-, Mikrofon- und Bildschirmübertragungen erfolgen ausschließlich in
                  Echtzeit über unseren selbst gehosteten WebRTC-Server (LiveKit) bei der{' '}
                  <strong className="text-[#0B1221]">
                    Hetzner Online GmbH in Nürnberg, Deutschland
                  </strong>{' '}
                  und werden{' '}
                  <strong className="text-[#0B1221]">
                    zu keinem Zeitpunkt aufgezeichnet oder gespeichert
                  </strong>
                  . Schriftarten (Inter &amp; Plus Jakarta Sans) werden lokal eingebunden — es
                  erfolgt keine Verbindung zu Google Fonts.
                </p>

                <div className="space-y-2">
                  <p>
                    <strong className="text-[#0B1221]">
                      5. Eingesetzte Dienstleister (Auftragsverarbeiter):
                    </strong>
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                    <li>
                      <strong className="text-[#0B1221]">
                        Hetzner Online GmbH (Deutschland, Standort Nürnberg)
                      </strong>{' '}
                      — Selbst gehostete Echtzeit-Weiterleitung (LiveKit SFU) von Video-,
                      Audio- und Bildschirm-Streams innerhalb Deutschlands (keine Speicherung).
                    </li>
                    <li>
                      <strong className="text-[#0B1221]">Supabase Inc.</strong> —
                      Authentifizierung, PostgreSQL-Datenbank (Profile, Sessions, Reports),
                      Realtime-Kanäle und Edge Functions.
                    </li>
                    <li>
                      <strong className="text-[#0B1221]">Brevo (Sendinblue SAS, EU)</strong> —
                      Versand von Login-Codes und Magic-Link-E-Mails über SMTP.
                    </li>
                    <li>
                      <strong className="text-[#0B1221]">Vercel Inc.</strong> — Hosting der
                      Web-App sowie cookielose, anonymisierte Reichweiten- und
                      Performance-Messung (Vercel Web Analytics &amp; Speed Insights).
                    </li>
                  </ul>
                </div>

                <p>
                  <strong className="text-[#0B1221]">
                    6. Verhaltensregeln &amp; Schutz der Privatsphäre:
                  </strong>{' '}
                  Das Aufzeichnen, Abfilmen oder Erstellen von Screenshots anderer Studierender
                  (§ 201a StGB / KunstUrhG) sowie das Teilen urheberrechtlich geschützter
                  Prüfungsunterlagen oder unangemessener Inhalte ist streng untersagt und führt
                  zur sofortigen Kontosperrung.
                </p>

                <p>
                  <strong className="text-[#0B1221]">7. Ihre Rechte (Art. 15–17 DSGVO):</strong>{' '}
                  Sie haben jederzeit das Recht auf Auskunft, Berichtigung sowie vollständige
                  Löschung Ihres Kontos und aller gespeicherten Profildaten. Schreiben Sie dazu
                  einfach eine kurze E-Mail an{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-[#2563EB] hover:underline font-medium"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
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
