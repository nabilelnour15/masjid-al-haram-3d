// Single source of truth for dimensions. Units: metres. World: x = east, z = south, y = up,
// so true north is -Z. Origin: centre of the Kaaba at mataf floor level.
// Evidence and confidence for every value: reference/REFERENCE.md
export const SITE = { lat: 21.42252, lon: 39.82618, utcOffset: 3 };

export const KAABA = {
  // side lengths, Saudipedia (official): door wall, Hijr wall, rear wall, wall between Yemeni & Black Stone corners
  sideNE: 11.68, sideNW: 9.9, sideSW: 12.04, sideSE: 10.18,
  // azimuth of the door wall running from the Black Stone corner to the Iraqi corner (from OSM footprint)
  doorWallDir: { x: -0.5505, z: -0.8348 },
  height: 13.1,          // masonry to roof (published)
  parapet: 0.45,         // parapet under the cloth: top edge measured at 13.5-13.6 (tools/wall.py)
};
export const SHADHARWAN = { // Ibrahim Rif'at's survey, per side: height, projection
  NW: { h: 0.5, d: 0.39 }, SW: { h: 0.27, d: 0.8 }, SE: { h: 0.24, d: 0.87 }, NE: { h: 0.22, d: 0.66 }, rings: 60,
};
export const DOOR = { h: 3.18, w: 1.71, sill: 2.22, fromCorner: 3.07, depth: 0.5 };
export const SITARA = { h: 6.35, w: 3.33 };
export const HIZAM = { h: 0.97, y: 9.23 };
export const MIZAB = { length: 2.58, inWall: 0.55, w: 0.26, side: 0.23, arch: 0 };
export const HIJR = { h: 1.32, thick: 1.5, centre: 2.41, outer: 6.05 }; // semicircle centre 2.41 m off the wall, outer radius 6.05 => reach 8.46 (OSM/satellite)
export const MAQAM = { x: 15.2, z: -10.85, h: 3.92, scale: 1.33 };
