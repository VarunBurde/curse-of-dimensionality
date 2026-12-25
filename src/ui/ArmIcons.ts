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
  'M7 20v-4c-2-1-3-3-3-5V8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v-.5a2 2 0 0 1 4 0V7a2 2 0 0 1 4 0v5c0 3-1 4-3 5v3zM8 8v3M12 6v5M16 7v4', // a bare fist
  'M14 4c4 0 6.5 2.5 6.5 6S17 17 12.5 17c-1.5 0-2.5 1-4 2.5M14 4C9.5 4 7 7 7 11.5c0 1.5-1 2.5-2.5 4M8.5 19.5a2 2 0 1 1-3-1 2 2 0 1 1-1-3M15 8.5a2 2 0 1 0 .01 0', // meat on the bone
  'M8 3l1.5 3h5L16 3l4 3-2 4 1 4 2 3-4 1-1 3H8l-1-3-4-1 2-3 1-4-2-4z', // a hide
  'M12 21V9M12 12c-3 0-4-2-4-4 3 0 4 2 4 4zM12 12c3 0 4-2 4-4-3 0-4 2-4 4zM12 17c-3 0-4-2-4-4 3 0 4 2 4 4zM12 17c3 0 4-2 4-4-3 0-4 2-4 4zM12 8c-1.5-2-1.5-4 0-6 1.5 2 1.5 4 0 6z', // grain
  'M5 19C4 10 10 4 20 4c0 10-6 16-15 15zM5 19L14 10M9 15v-4M9 15h4', // a leaf
  'M14 7c3 0 4 2 4 4 0 6-6 10-14 10 6-3 6-6 6-9 0-3 1.5-5 4-5zM14 7c0-2 1-4 4-4', // a chilli
  'M3 11h18c0 5-3 9-7 9h-4c-4 0-7-4-7-9zM8 8c-1.5-2 1.5-3 0-5M12 8c-1.5-2 1.5-3 0-5M16 8c-1.5-2 1.5-3 0-5', // a bowl, steaming
  'M9 3h6M10 3v6l-5 8c-1 2 0 4 2 4h10c2 0 3-2 2-4l-5-8V3M7.5 14h9', // a flask
  'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.5 14.5c0 1.5 1 2.5 2.5 2.5', // a drop
  'M12 3a9 9 0 1 0 .01 0M12 8.5l3.5 3.5-3.5 3.5L8.5 12z', // a coin
  'M4 12c0-4 4-6 8-6s8 2 8 6v5c0 1-1 2-2 2H6c-1 0-2-1-2-2zM8 10l2 3M12 9l2 3M16 10l1 2', // a crust
  'M4 12a8 8 0 0 1 14-5.3M18 2.5v4.5h-4.5M20 12a8 8 0 0 1-14 5.3M6 21.5V17h4.5', // turned over
  'M12 12.5c3 0 5.5 2.7 5.5 5.2 0 2-1.6 2.8-3 2.8-1 0-1.6-.5-2.5-.5s-1.5.5-2.5.5c-1.4 0-3-.8-3-2.8 0-2.5 2.5-5.2 5.5-5.2zM5 9.5a1.8 2.3 0 1 0 .01 0M9.3 4.5a1.8 2.5 0 1 0 .01 0M14.7 4.5a1.8 2.5 0 1 0 .01 0M19 9.5a1.8 2.3 0 1 0 .01 0', // a paw
];
export const POWER = 6,
  TUNE = 7,
  FIST = 8,
  COIN = 17,
  PAW = 20;
export function armIcon(kind: number): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = svg.appendChild(document.createElementNS(svg.namespaceURI, 'path'));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', PATHS[kind]);
  return svg as SVGSVGElement;
}
