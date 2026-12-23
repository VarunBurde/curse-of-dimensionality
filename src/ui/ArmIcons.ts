/** Line drawings, 24 by 24 in one stroke, for what is carried: the weapon families in their order, then a power and an instrument. */
const PATHS = [
  'M19 3l-1 5-9 9-2-2 9-9zM5 13l6 6M7 17l-4 4', // sword
  'M3 21L15 9M14 5l7-2-2 7-3 1-3-3zM11 10l3 3', // spear
  'M4 20l8-8M15 4.5a4.5 4.5 0 1 1-.1 0M15 2.5v2M21.5 9h-2M10.4 4.4l1.4 1.4M19.6 13.6l-1.4-1.4', // mace
  'M5 21L15 5M12.5 4c3-2 7-1 8.5 2-3 .5-5 2.5-6 6-2-1-4-2.5-4.5-5z', // axe
  'M6 3c9 1 14 6 15 15M6 3l15 15M3 21L14 10M14 10h-4M14 10v4', // bow
  'M12 4a8 8 0 1 0 .01 0M12 9.5a2.5 2.5 0 1 0 .01 0M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1', // chakra
  'M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z', // a power
  'M4 20L20 4M7 14l3 3M10 11l3 3M13 8l3 3M16 5l3 3', // an instrument
];
export const POWER = 6,
  TUNE = 7;
export function armIcon(kind: number): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = svg.appendChild(document.createElementNS(svg.namespaceURI, 'path'));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', PATHS[kind]);
  return svg as SVGSVGElement;
}
