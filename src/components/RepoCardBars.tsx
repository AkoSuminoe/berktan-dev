/* The shape of a repository card before its words are here. Drawn by the
   placeholder, and again under each real card while the two change over, so
   both have to stay the same height as ProjectCard's lines. */
export default function RepoCardBars() {
  return (
    <div aria-hidden className="flex h-full flex-col">
      <div className="h-5 w-2/5 rounded-full bg-white/[0.07]" />
      <div className="mt-5 h-3 w-11/12 rounded-full bg-white/[0.045]" />
      <div className="mt-3 h-3 w-3/5 rounded-full bg-white/[0.045]" />
      <div className="mt-7 h-3 w-1/3 rounded-full bg-white/[0.045]" />
      <div className="mt-auto h-3 w-20 rounded-full bg-white/[0.045]" />
    </div>
  );
}
