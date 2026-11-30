import { createRock, delta, H, W, wrap, type Rock } from "./entities";

const CLEAR_ZONE = 150;
const MAX_LARGE = 8;

/** 6, 9, 12… tres gemas más por nivel. */
export const quotaFor = (level: number) => 3 + level * 3;

interface Spot {
  x: number;
  y: number;
  heading: number;
}

// Cada disposición reparte `count` puntos con su dirección de deriva.
function ring(count: number): Spot[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return {
      x: W / 2 + Math.cos(a) * 230,
      y: H / 2 + Math.sin(a) * 230,
      heading: a + Math.PI / 2,
    };
  });
}

function spiral(count: number): Spot[] {
  return Array.from({ length: count }, (_, i) => {
    const a = i * 1.25;
    const r = 210 + (i / count) * 130;
    return {
      x: W / 2 + Math.cos(a) * r,
      y: H / 2 + Math.sin(a) * r * 0.75,
      heading: a + Math.PI * 0.7,
    };
  });
}

function doubleBelt(count: number): Spot[] {
  const top = Math.ceil(count / 2);
  return Array.from({ length: count }, (_, i) => {
    const upper = i < top;
    const index = upper ? i : i - top;
    const inBelt = upper ? top : count - top;
    return {
      x: ((index + 0.5) / inBelt) * W,
      y: upper ? 80 : H - 80,
      heading: upper ? 0 : Math.PI,
    };
  });
}

const LAYOUTS = [ring, spiral, doubleBelt];

export function layoutFor(
  level: number,
  drone: { x: number; y: number },
): Rock[] {
  const large = Math.min(2 + level, MAX_LARGE);
  const unstable = Math.min(1 + Math.floor(level / 2), 4);
  const total = large + unstable;
  const spots = LAYOUTS[(level - 1) % LAYOUTS.length](total);

  return spots.map((s, i) => {
    // Intercala exactamente `unstable` rocas rojas entre las grandes.
    const isUnstable =
      Math.floor(((i + 1) * unstable) / total) >
      Math.floor((i * unstable) / total);
    const rock = createRock(
      isUnstable ? "unstable" : "large",
      s.x,
      s.y,
      s.heading,
    );

    const d = delta(drone, rock);
    const min = CLEAR_ZONE + rock.radius;
    if (d.dist < min) {
      const a = d.dist > 0 ? Math.atan2(d.dy, d.dx) : s.heading;
      rock.x = wrap(drone.x + Math.cos(a) * min, W);
      rock.y = wrap(drone.y + Math.sin(a) * min, H);
    }
    return rock;
  });
}
