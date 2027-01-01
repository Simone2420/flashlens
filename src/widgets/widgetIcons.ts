"use no memo";

const svgWrap = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none">${inner}</svg>`;

export function boltSvg(color: string): string {
  return svgWrap(
    `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="${color}" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function flameSvg(color: string): string {
  return svgWrap(
    `<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" fill="${color}" stroke="${color}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function heartSvg(color: string, filled: boolean = true): string {
  const fill = filled ? color : 'none';
  return svgWrap(
    `<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="${fill}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function volumeSvg(color: string): string {
  return svgWrap(
    `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="${color}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="${color}" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
  );
}

export function eyeSvg(color: string): string {
  return svgWrap(
    `<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="12" cy="12" r="3" fill="${color}"/>`
  );
}

export function arrowRightSvg(color: string): string {
  return svgWrap(
    `<path d="M5 12h14" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M13 6l6 6-6 6" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function rotateCcwSvg(color: string): string {
  return svgWrap(
    `<path d="M3 12a9 9 0 1 0 3-6.7L3 8" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M3 3v5h5" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function checkSvg(color: string): string {
  return svgWrap(
    `<path d="M20 6 9 17l-5-5" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function trophySvg(color: string): string {
  return svgWrap(
    `<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M4 22h16" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" fill="${color}" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function alertSvg(color: string): string {
  return svgWrap(
    `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M12 9v4" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>` +
      `<circle cx="12" cy="17" r="1" fill="${color}"/>`
  );
}

export function bookOpenSvg(color: string): string {
  return svgWrap(
    `<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function sunSvg(color: string): string {
  return svgWrap(
    `<circle cx="12" cy="12" r="4" stroke="${color}" stroke-width="2.1"/>` +
      `<path d="M12 2v2" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="M12 20v2" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="m4.93 4.93 1.41 1.41" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="m17.66 17.66 1.41 1.41" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="M2 12h2" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="M20 12h2" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="m6.34 17.66-1.41 1.41" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>` +
      `<path d="m19.07 4.93-1.41 1.41" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>`
  );
}

export function moonSvg(color: string): string {
  return svgWrap(
    `<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" fill="${color}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function contrastSvg(color: string): string {
  return svgWrap(
    `<circle cx="12" cy="12" r="9" stroke="${color}" stroke-width="2.1"/>` +
      `<path d="M12 3a9 9 0 0 1 0 18z" fill="${color}"/>`
  );
}

export function refreshSvg(color: string): string {
  return svgWrap(
    `<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M3 3v5h5" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M16 16h5v5" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function starSvg(color: string): string {
  return svgWrap(
    `<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="${color}" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function bulbSvg(color: string): string {
  return svgWrap(
    `<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M9 18h6" stroke="${color}" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="M10 22h4" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
  );
}

export function lockSvg(color: string): string {
  return svgWrap(
    `<rect width="18" height="11" x="3" y="11" rx="2" ry="2" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function plusCircleSvg(color: string): string {
  return svgWrap(
    `<circle cx="12" cy="12" r="10" stroke="${color}" stroke-width="2"/>` +
      `<path d="M8 12h8" stroke="${color}" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="M12 8v8" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
  );
}

export function cameraSvg(color: string): string {
  return svgWrap(
    `<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="12" cy="13" r="3.2" stroke="${color}" stroke-width="2"/>`
  );
}

export function briefcaseSvg(color: string): string {
  return svgWrap(
    `<rect width="20" height="14" x="2" y="7" rx="2" ry="2" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function messageSquareSvg(color: string): string {
  return svgWrap(
    `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function minimizeSvg(color: string): string {
  return svgWrap(
    `<path d="M4 14h6v6" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M20 10h-6V4" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M14 10l7-7" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M3 21l7-7" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function imageSvg(color: string): string {
  return svgWrap(
    `<rect width="18" height="18" x="3" y="3" rx="2" ry="2" stroke="${color}" stroke-width="2"/>` +
      `<circle cx="9" cy="9" r="2" fill="${color}"/>` +
      `<path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

export function layersSvg(color: string): string {
  return svgWrap(
    `<polygon points="12 2 2 7 12 12 22 7 12 2" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>` +
      `<polyline points="2 12 12 17 22 12" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<polyline points="2 17 12 22 22 17" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}
