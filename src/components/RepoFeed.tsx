import { getGitHubRepos, type GitHubRepo } from '@/lib/github';
import { siteConfig } from '@/lib/site-config';
import { caseStudyRepos } from '@/lib/case-studies';
import ProjectsGrid from './ProjectsGrid';

/*
 * The live GitHub feed under the case studies on /work: evidence, not the
 * headline. Server component, so the token and the raw API response never
 * leave the server.
 */
export default async function RepoFeed() {
  const username = process.env.GITHUB_USERNAME || siteConfig.githubUsername;
  let repos: GitHubRepo[] = [];
  let error: string | null = null;

  try {
    repos = await getGitHubRepos(username);
  } catch (e) {
    error = e instanceof Error ? e.message : 'Failed to load projects.';
  }

  /* A repo that already has a full case study should not also appear as a
     card in the feed below it saying less. */
  const feedRepos = repos.filter((repo) => !caseStudyRepos.includes(repo.name));

  return <ProjectsGrid repos={feedRepos} username={username} error={error} />;
}
