"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, ScanBarcode, X } from "lucide-react";

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: {
      formats?: string[];
    }) => BarcodeDetectorLike;
  }
}

export function BarcodeScannerModal({
  open,
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!open) return;

    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startCamera() {
      setError(null);

      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError(
          "Camera access is unavailable in this browser. Enter the EAN or article code below."
        );
        return;
      }

      if (!window.BarcodeDetector) {
        setError(
          "Live barcode detection is not supported on this browser yet (try Chrome/Android). You can enter the EAN or shoe-box article code below."
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const detector = new window.BarcodeDetector({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"],
        });

        setScanning(true);

        const tick = async () => {
          if (!active || !videoRef.current) return;
          try {
            const results = await detector.detect(videoRef.current);
            const code = results.find((r) => r.rawValue)?.rawValue;
            if (code) {
              onDetected(code);
              onClose();
              return;
            }
          } catch {
            // Ignore transient frame decode errors
          }
          rafId = window.requestAnimationFrame(() => {
            void tick();
          });
        };

        rafId = window.requestAnimationFrame(() => {
          void tick();
        });
      } catch {
        setError(
          "Camera permission was denied or no rear camera was found. Enter the code manually below."
        );
      }
    }

    void startCamera();

    return () => {
      active = false;
      setScanning(false);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan barcode or article tag"
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <ScanBarcode className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0B1221]">
                Scan Barcode or EAN
              </h2>
              <p className="text-xs text-[#526077]">
                Point at the box label or price tag barcode
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera viewport or fallback notice */}
        {error ? (
          <div className="bg-[#FEF3C7] text-[#B45309] rounded-2xl p-4 flex items-start gap-3 text-xs font-medium leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl bg-[#F4F6F9] aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-6 border-2 border-[#2563EB]/80 rounded-2xl" />
            {scanning && (
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 text-[#0B1221] text-xs font-semibold">
                <Camera className="w-3.5 h-3.5 text-[#2563EB]" />
                Scanning for EAN / UPC...
              </span>
            )}
          </div>
        )}

        {/* Quick manual fallback inside modal */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualCode.trim()) {
              onDetected(manualCode.trim());
              setManualCode("");
              onClose();
            }
          }}
          className="space-y-2.5"
        >
          <label
            htmlFor="manual-barcode"
            className="text-xs font-semibold uppercase tracking-wider text-[#526077]"
          >
            Or type article code / EAN
          </label>
          <div className="flex items-center gap-2">
            <input
              id="manual-barcode"
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. IG1963 or 4066759123456"
              className="flex-1 bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] tabular-nums focus:outline-none transition"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white font-semibold text-sm transition cursor-pointer"
            >
              Use code
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
