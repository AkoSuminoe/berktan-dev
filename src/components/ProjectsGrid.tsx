'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { GitHubRepo } from '@/lib/github';
import PillTabs from './ui/PillTabs';
import SearchField from './ui/SearchField';
import ProjectCard from './ProjectCard';

type SortMode = 'featured' | 'stars' | 'recent';

const SORTS: { value: SortMode; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'stars', label: 'Stars' },
  { value: 'recent', label: 'Recent' },
];

/* Asymmetric rhythm: wide, narrow / narrow, wide */
const spanFor = (index: number) => {
  const mod = index % 4;
  return mod === 0 || mod === 3 ? 'lg:col-span-2' : 'lg:col-span-1';
};

/*
 * The live GitHub feed, below the curated case studies. Client component only
 * because of the sort and search state; everything above it in the section is server
 * rendered. Repos that already have a case study page are filtered out by
 * RepoFeed.tsx before they get here.
 */
export default function ProjectsGrid({
  repos,
  username,
  error,
}: {
  repos: GitHubRepo[];
  username: string;
  error: string | null;
}) {
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');

  const sortedRepos = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const arr = repos.filter((repo) => {
      const text = [repo.name, repo.description, repo.language, ...repo.topics]
        .join(' ')
        .toLowerCase();
      return words.every((word) => text.includes(word));
    });
    switch (sortMode) {
      case 'stars':
        return arr.sort((a, b) => b.stargazers_count - a.stargazers_count);
      case 'recent':
        return arr.sort(
          (a, b) =>
            new Date(b.updated_at).getTime() -
            new Date(a.updated_at).getTime()
        );
      default:
        return arr.sort((a, b) => {
          const af = a.topics.includes('featured') ? 1 : 0;
          const bf = b.topics.includes('featured') ? 1 : 0;
          if (af !== bf) return bf - af;
          return b.stargazers_count - a.stargazers_count;
        });
    }
  }, [repos, sortMode, query]);

  // Nothing left to show once the case studies are filtered out, and no error
  // to report: render nothing rather than an empty shell.
  if (!error && repos.length === 0) return null;

  return (
    <div className="mt-20 pt-14 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <motion.h3
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="text-xl font-semibold tracking-tight text-ink"
        >
          More on GitHub
          <span className="ml-3 font-mono text-xs font-normal text-ink-faint">
            @{username}
          </span>
        </motion.h3>
        <div className="relative w-max pr-12">
          <div inert={searching} className={`transition-opacity duration-200 ease-out-strong ${searching ? 'opacity-0' : ''}`}>
            <PillTabs
              label="Sort projects"
              options={SORTS}
              value={sortMode}
              onChange={setSortMode}
            />
          </div>
          <SearchField
            open={searching}
            onOpenChange={setSearching}
            value={query}
            onChange={setQuery}
            label="Search repositories"
          />
        </div>
      </div>

      {error && (
        <div className="bezel">
          <div className="bezel-core p-8 text-center text-sm text-ink-dim">
            {error}
          </div>
        </div>
      )}

      <p role="status" className="sr-only">
        {query && `${sortedRepos.length} of ${repos.length} repositories`}
      </p>
      {query && sortedRepos.length === 0 && (
        <p className="py-10 text-sm text-ink-dim">
          Nothing here matches &ldquo;{query}&rdquo;.
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {sortedRepos.map((repo, index) => (
          <ProjectCard
            key={repo.id}
            repo={repo}
            index={index}
            username={username}
            className={spanFor(index)}
          />
        ))}
      </div>
    </div>
  );
}
