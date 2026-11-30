import React from 'react';
import { ModelProgressState } from '../../hooks/useAIWorker';
import { DownloadCloud } from 'lucide-react';

interface ModelDownloadBarProps {
  progress: ModelProgressState | null;
  isReady: boolean;
}

export const ModelDownloadBar: React.FC<ModelDownloadBarProps> = ({ progress, isReady }) => {
  if (isReady || !progress) return null;

  return (
    <div className="bg-[#F4F6F9] border-b border-[#E6EAF0] px-5 sm:px-8 py-2.5">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between text-xs text-[#526077] mb-1.5">
          <span className="flex items-center gap-1.5 font-medium">
            <DownloadCloud className="w-4 h-4 text-[#2563EB]" />
            Caching offline model: <code className="text-[#0B1221] font-semibold">{progress.file}</code>
          </span>
          <span className="font-mono font-semibold text-[#0B1221]">{progress.progress}%</span>
        </div>
        <div className="w-full h-1.5 bg-[#DCE3EC] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#2563EB] rounded-full transition-all duration-200"
            style={{ width: `${Math.min(100, Math.max(5, progress.progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
};
