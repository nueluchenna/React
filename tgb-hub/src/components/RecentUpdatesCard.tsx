import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, GitCommitHorizontal } from 'lucide-react';
import { BUILD_COMMITS, type BuildCommit } from 'virtual:recent-commits';

const GITHUB_REPO = 'nueluchenna/React';

interface ProjectMeta {
  name: string;
  url?: string;
}

const FOLDER_TO_PROJECT: Record<string, ProjectMeta> = {
  'my-thd-pal': { name: 'THD StudyRoom', url: 'https://study.tgbuilds.de/' },
  'is-it-worth-it': { name: 'Worth It', url: 'https://worthit.tgbuilds.de/' },
  'offline-vocab-pwa': { name: 'Klar', url: 'https://klar.tgbuilds.de/' },
  'local-budget-app': { name: 'Manni', url: 'https://manni.tgbuilds.de/' },
  'uni-room-finder': {
    name: 'THD Room Finder',
    url: 'https://myunirooms.tgbuilds.de/',
  },
  'wg-poster-app': { name: 'WG-Kompass', url: 'https://wg.tgbuilds.de/' },
  'snap-it': { name: 'Workspace Snap' },
  'tgb-hub': { name: 'TGB Hub', url: 'https://tgbuilds.de/' },
};

type CommitKind = 'Feature' | 'Fix' | 'Update';

interface FormattedUpdate {
  sha: string;
  shortSha: string;
  date: string;
  kind: CommitKind;
  summary: string;
  project: ProjectMeta | null;
  commitUrl: string;
}

interface GitHubCommitApiItem {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    committer?: { date?: string };
    author?: { date?: string };
  };
}

function detectProject(message: string, files: string[]): ProjectMeta | null {
  // 1. Check conventional commit scope: feat(my-thd-pal): ...
  const scopeMatch = message.match(/^[a-z]+\(([^)]+)\):/i);
  if (scopeMatch) {
    const scope = scopeMatch[1].trim().toLowerCase();
    if (FOLDER_TO_PROJECT[scope]) return FOLDER_TO_PROJECT[scope];
  }

  // 2. Check touched file paths from build-time git log
  const folderCounts = new Map<string, number>();
  for (const file of files) {
    const topFolder = file.split('/')[0];
    if (FOLDER_TO_PROJECT[topFolder]) {
      folderCounts.set(topFolder, (folderCounts.get(topFolder) ?? 0) + 1);
    }
  }
  if (folderCounts.size === 1) {
    const [onlyFolder] = folderCounts.keys();
    return FOLDER_TO_PROJECT[onlyFolder];
  }
  if (folderCounts.size > 1) {
    return { name: 'All Tools', url: 'https://tgbuilds.de/' };
  }

  // 3. Fallback keyword check in commit message
  const lower = message.toLowerCase();
  for (const [folder, meta] of Object.entries(FOLDER_TO_PROJECT)) {
    if (lower.includes(folder) || lower.includes(meta.name.toLowerCase())) {
      return meta;
    }
  }

  return null;
}

function parseCommit(commit: BuildCommit): FormattedUpdate {
  const firstLine = commit.message.split('\n')[0].trim();
  const project = detectProject(firstLine, commit.files);

  let kind: CommitKind = 'Update';
  let summary = firstLine;

  const conventional = firstLine.match(/^([a-z]+)(?:\([^)]+\))?:\s*(.+)$/i);
  if (conventional) {
    const type = conventional[1].toLowerCase();
    summary = conventional[2].trim();
    if (type === 'feat') kind = 'Feature';
    else if (type === 'fix') kind = 'Fix';
    else kind = 'Update';
  }

  // Capitalize first character for clean editorial copy
  if (summary.length > 0) {
    summary = summary.charAt(0).toUpperCase() + summary.slice(1);
  }

  return {
    sha: commit.sha,
    shortSha: commit.sha.slice(0, 7),
    date: commit.date,
    kind,
    summary,
    project,
    commitUrl: `https://github.com/${GITHUB_REPO}/commit/${commit.sha}`,
  };
}

function formatRelativeDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';

  const diffMs = Date.now() - parsed.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

const KIND_STYLES: Record<CommitKind, string> = {
  Feature: 'bg-[#F0FDFA] text-[#0F766E]',
  Fix: 'bg-[#FEF3C7] text-[#B45309]',
  Update: 'bg-[#F4F6F9] text-[#526077]',
};

export function RecentUpdatesCard() {
  const [commits, setCommits] = useState<BuildCommit[]>(() =>
    BUILD_COMMITS.slice(0, 6)
  );
  const [isLiveSynced, setIsLiveSynced] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchLatestCommits() {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${GITHUB_REPO}/commits?per_page=8`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/vnd.github+json' },
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as GitHubCommitApiItem[];
        if (!Array.isArray(data) || data.length === 0) return;

        const mapped: BuildCommit[] = data.slice(0, 6).map((item) => ({
          sha: item.sha,
          date:
            item.commit.committer?.date ||
            item.commit.author?.date ||
            new Date().toISOString(),
          message: item.commit.message,
          files: [],
        }));

        setCommits(mapped);
        setIsLiveSynced(true);
      } catch {
        // Keep build-time commits silently if offline or rate-limited
      }
    }

    void fetchLatestCommits();
    return () => controller.abort();
  }, []);

  const updates = useMemo(() => commits.map(parseCommit), [commits]);

  if (updates.length === 0) return null;

  return (
    <section id="updates" className="space-y-4 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Changelog
          </p>
          <h2 className="mt-1 text-2xl font-display font-extrabold text-[#0B1221]">
            Recent updates
          </h2>
        </div>

        <a
          href={`https://github.com/${GITHUB_REPO}/commits/main`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] px-4 py-2 text-xs font-semibold text-[#0B1221] transition"
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isLiveSynced ? 'bg-[#0D9488]' : 'bg-[#2563EB]'
            }`}
          />
          <span>Full commit log</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#526077]" />
        </a>
      </div>

      <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2.5">
        {updates.map((item) => (
          <div
            key={item.sha}
            className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {item.project &&
                  (item.project.url ? (
                    <a
                      href={item.project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition"
                    >
                      {item.project.name}
                    </a>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                      {item.project.name}
                    </span>
                  ))}

                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${KIND_STYLES[item.kind]}`}
                >
                  {item.kind}
                </span>
              </div>

              <p className="text-sm font-medium text-[#0B1221] leading-snug">
                {item.summary}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0 text-xs text-[#7C8BA1]">
              <span className="tabular-nums font-medium">
                {formatRelativeDate(item.date)}
              </span>
              <a
                href={item.commitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-[#F4F6F9] hover:bg-[#EBF0F5] px-2.5 py-1 font-mono text-[11px] text-[#526077] hover:text-[#0B1221] transition"
                title={`View commit ${item.shortSha} on GitHub`}
              >
                <GitCommitHorizontal className="w-3.5 h-3.5" />
                <span>{item.shortSha}</span>
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
