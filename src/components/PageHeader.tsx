import Breadcrumbs, { type Crumb } from '@/components/Breadcrumbs';

/*
 * The opening of every top-level page: trail, title, one paragraph.
 *
 * Deliberately still. This block is the LCP element on every page that uses
 * it, and an entrance that starts at opacity 0 delays that paint for the sake
 * of motion nobody asked to wait for.
 */
export default function PageHeader({
  crumbs,
  title,
  children,
}: {
  crumbs: Crumb[];
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="pt-28 sm:pt-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Breadcrumbs items={crumbs} />
        <h1 className="mt-8 text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-tighter leading-[1.02] text-ink">
          {title}
        </h1>
        <p className="mt-8 max-w-xl text-base sm:text-lg leading-relaxed text-ink-dim">
          {children}
        </p>
      </div>
    </section>
  );
}
