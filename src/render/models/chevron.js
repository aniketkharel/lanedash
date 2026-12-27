import { COLORS } from '../../core/config.js';
import { createColoredGeometryBuilder } from './coloredGeometry.js';

export function createChevronGeometry(direction) {
  const { box, face, panel, build } = createColoredGeometryBuilder();
  const ink = COLORS.barrierDark;
  const right = direction === 'right';
  const sign = right ? 1 : -1;
  const color = right ? COLORS.barrierBlue : COLORS.barrierRed;
  const points = [[-0.55, 0.443], [0.09, 0.443], [0.55, 0], [0.09, -0.443], [-0.55, -0.443], [-0.09, 0]];

  // Keep the existing road mount beneath the supplied low-poly sign face.
  for (const side of [-1, 1]) {
    box(ink, 0.16, 0.8, 0.16, side * 1.1, -0.64, 0);
    box(COLORS.barrierSteel, 0.32, 0.12, 1.1, side * 1.1, -1, 0);
  }
  box(ink, 3.42, 0.98, 0.16, 0, 0, 0);
  for (const side of [-1, 1]) {
    panel(COLORS.barrierWhite, 3.33, 0.89, 0, 0, side * 0.088, side < 0);
    for (let i = -1; i <= 1; i += 1) {
      face(color, points.map(([x, y]) => [x * sign, y]), i * 1.1, 0, side * 0.096, side < 0);
    }
  }
  return build({ compact: true });
}
