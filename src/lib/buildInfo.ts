import { execFileSync } from 'node:child_process';

type LatestCommit = {
  hash: string;
  message: string;
  date: Date;
};

const runGit = (args: string[]) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};

export function getLatestCommit(): LatestCommit {
  const [gitHash, gitMessage, gitDate] = runGit([
    'log',
    '-1',
    '--format=%h%n%s%n%cI',
  ]).split('\n');

  return {
    hash: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? gitHash ?? 'local',
    message: process.env.VERCEL_GIT_COMMIT_MESSAGE ?? gitMessage ?? 'Local build',
    date: gitDate ? new Date(gitDate) : new Date(),
  };
}

export function formatUpdatedAt(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
