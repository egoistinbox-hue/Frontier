const P: Record<string, string> = {
  play: 'M6 4.5v11l9-5.5z',
  pause: 'M6 4.5v11M13.5 4.5v11',
  dice: 'M4 4h12v12H4zM7.4 7.4h.01M12.6 12.6h.01M12.6 7.4h.01M7.4 12.6h.01',
  film: 'M3 6h9.5v8H3zM12.5 9l4.5-2.6v7.2L12.5 11',
  follow: 'M10 3v3M10 14v3M3 10h3M14 10h3M10 7.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  fly: 'M10 3l2.4 2.6M10 3L7.6 5.6M10 3v14M3 10l2.6-2.4M3 10l2.6 2.4M3 10h14M17 10l-2.6-2.4M17 10l-2.6 2.4',
  jaw: 'M3 8.5C6 4.5 14 4.5 17 8.5M3 11.5c3 4 11 4 14 0M6 7l1 2.4L8.2 6.4M11.8 6.4L13 9.4 14 7',
  hangar: 'M3 16V8.5L10 4l7 4.5V16M6.5 16v-5h7v5',
  eye: 'M2.5 10S5.2 5.4 10 5.4 17.5 10 17.5 10 14.8 14.6 10 14.6 2.5 10 2.5 10zM10 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z',
  sonar: 'M10 16.5a6.5 6.5 0 1 0-6.5-6.5M10 13.2A3.2 3.2 0 1 0 6.8 10M10 10l5-4.4',
  tag: 'M3.5 9.8V4h5.8l7.2 7.2-5.8 5.8zM6.6 7.1h.01',
  ear: 'M6.4 8a3.6 3.6 0 1 1 7.2 0c0 2.6-2.8 3-2.8 5.4a2.1 2.1 0 0 1-3.9 1.1M8.7 8.2a1.3 1.3 0 0 1 2.6 0',
  race: 'M5 17V3.5M5 4.5h10l-2.4 3.2L15 11H5',
  map: 'M4.5 6.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM15.5 11.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM4.5 17.1a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM6.3 5.4l7.4 3.8M6.3 14.6l7.4-3.8',
  view: 'M4 6h7M15 6h1M4 14h1M9 14h7M13 4v4M7 12v4',
  close: 'M5 5l10 10M15 5L5 15',
  help: 'M7.4 7.6a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.1.9-1.1 1.8M10 14.8h.01',
  list: 'M4 5.5h12M4 10h12M4 14.5h12',
};
export function Icon({ n, size = 18 }: { n: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill={n === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={n === 'pause' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={P[n]} />
    </svg>
  );
}
