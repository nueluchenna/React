/// <reference types="vite/client" />

declare module 'virtual:recent-commits' {
  export interface BuildCommit {
    sha: string;
    date: string;
    message: string;
    files: string[];
  }
  export const BUILD_COMMITS: BuildCommit[];
}
