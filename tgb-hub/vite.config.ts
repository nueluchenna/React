import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

interface BuildCommit {
  sha: string;
  date: string;
  message: string;
  files: string[];
}

function readRecentGitCommits(limit = 10): BuildCommit[] {
  try {
    const raw = execSync(
      `git log -n ${limit} --pretty=format:"__COMMIT__%H|%cI|%s" --name-only`,
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );

    const commits: BuildCommit[] = [];
    for (const block of raw.split('__COMMIT__')) {
      const lines = block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length === 0) continue;

      const [header, ...files] = lines;
      const [sha, date, ...msgParts] = header.split('|');
      const message = msgParts.join('|').trim();
      if (!sha || !date || !message) continue;

      commits.push({
        sha,
        date,
        message,
        files,
      });
    }
    return commits;
  } catch {
    return [];
  }
}

function recentCommitsPlugin(): Plugin {
  const virtualId = 'virtual:recent-commits';
  const resolvedId = `\0${virtualId}`;

  return {
    name: 'tgb-recent-commits',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      const commits = readRecentGitCommits(10);
      return `export const BUILD_COMMITS = ${JSON.stringify(commits)};`;
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), recentCommitsPlugin()],
});
