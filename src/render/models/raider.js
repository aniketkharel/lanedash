import { createColoredGeometryBuilder } from './coloredGeometry.js';
import { createBuggyParts } from './buggy.js';

// Repack the shared chassis with each enemy's own proportions and paint.
// The barrier pool applies the final width, height and depth from config.
export function createRaiderGeometry(kind) {
  const builder = createColoredGeometryBuilder();
  for (const part of createBuggyParts(kind)) {
    builder.add(part.geometry, part.color);
  }
  return builder.build({ compact: true });
}
