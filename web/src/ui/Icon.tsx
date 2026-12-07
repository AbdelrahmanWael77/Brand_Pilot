import { ICONS } from './icons.ts';

/** The same SVG as the old page's ic(name, size): 24-unit stroke icons; "next" and "out" flip in RTL. */
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      className={'i' + (name === 'next' || name === 'out' ? ' flip' : '')}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }}
    />
  );
}
