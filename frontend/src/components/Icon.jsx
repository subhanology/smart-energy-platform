/**
 * Small inline-SVG icon set (24×24, 1.75 stroke). No dependency; inherits `currentColor`.
 * Each entry is a list of [tag, attributes] primitives.
 */
const p = (d) => ['path', { d }];
const ICONS = {
  bolt: [['polygon', { points: '13 2 3 14 12 14 11 22 21 10 12 10 13 2' }]],
  dashboard: [['rect', { x: 3, y: 3, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 14, y: 3, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 14, y: 14, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 3, y: 14, width: 7, height: 7, rx: 1.5 }]],
  organization: [['rect', { x: 2, y: 7, width: 20, height: 14, rx: 2 }], p('M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16')],
  building: [p('M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z'), p('M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2'), p('M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2'), p('M10 6h4'), p('M10 10h4'), p('M10 14h4'), p('M10 18h4')],
  departments: [['polygon', { points: '12 2 2 7 12 12 22 7 12 2' }], ['polyline', { points: '2 17 12 22 22 17' }], ['polyline', { points: '2 12 12 17 22 12' }]],
  users: [p('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'), ['circle', { cx: 9, cy: 7, r: 4 }], p('M22 21v-2a4 4 0 0 0-3-3.87'), p('M16 3.13a4 4 0 0 1 0 7.75')],
  meter: [p('m12 14 4-4'), p('M3.34 19a10 10 0 1 1 17.32 0')],
  readings: [p('M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'), ['polyline', { points: '14 2 14 8 20 8' }], p('M16 13H8'), p('M16 17H8'), p('M10 9H8')],
  monitoring: [['polyline', { points: '22 12 18 12 15 21 9 3 6 12 2 12' }]],
  ai: [p('m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z')],
  billing: [p('M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z'), p('M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8'), p('M12 17.5v-11')],
  budget: [p('M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1'), p('M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4')],
  alerts: [p('M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'), p('M10.3 21a1.94 1.94 0 0 0 3.4 0')],
  analytics: [p('M3 3v18h18'), p('M18 17V9'), p('M13 17V5'), p('M8 17v-3')],
  efficiency: [p('M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z'), p('M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12')],
  trend: [['polyline', { points: '22 7 13.5 15.5 8.5 10.5 2 17' }], ['polyline', { points: '16 7 22 7 22 13' }]],
  currency: [['rect', { x: 2, y: 6, width: 20, height: 12, rx: 2 }], ['circle', { cx: 12, cy: 12, r: 2 }], p('M6 12h.01'), p('M18 12h.01')],
  warning: [p('m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3'), p('M12 9v4'), p('M12 17h.01')],
  check: [['polyline', { points: '20 6 9 17 4 12' }]],
  refresh: [p('M21 12a9 9 0 1 1-3-6.7L21 8'), p('M21 3v5h-5')],
  menu: [p('M4 6h16'), p('M4 12h16'), p('M4 18h16')],
  close: [p('M18 6 6 18'), p('m6 6 12 12')],
  panel: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], p('M9 3v18')],
  chevronRight: [p('m9 18 6-6-6-6')],
  chevronDown: [p('m6 9 6 6 6-6')],
  logout: [p('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4'), ['polyline', { points: '16 17 21 12 16 7' }], p('M21 12H9')],
  arrowRight: [p('M5 12h14'), p('m12 5 7 7-7 7')],
};

export function Icon({ name, size = 18, className = '' }) {
  const parts = ICONS[name] ?? ICONS.bolt;
  return (
    <svg
      className={`icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {parts.map(([Tag, attrs], i) => <Tag key={i} {...attrs} />)}
    </svg>
  );
}
