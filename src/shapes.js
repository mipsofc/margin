const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
const pair = (x, y) => x.toFixed(1) + " " + y.toFixed(1);
const count = 64;

// Equal spacing makes the fit independent of pen speed and event frequency.
function sample(d) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  const length = path.getTotalLength();
  const points = Array.from({ length: count }, (_, i) => {
    const { x, y } = path.getPointAtLength((length * i) / count);
    return [x, y];
  });
  return { length, points };
}

// Compare complete contours in either direction, starting anywhere on the loop.
function error(points, candidate) {
  let best = Infinity;
  for (const direction of [-1, 1]) {
    for (let start = 0; start < count; start++) {
      let sum = 0;
      for (let i = 0; i < count && sum < best; i++) {
        const [x, y] = points[i];
        const [u, v] = candidate[(start + count + direction * i) % count];
        sum += (x - u) ** 2 + (y - v) ** 2;
      }
      best = Math.min(best, sum);
    }
  }
  return Math.sqrt(best / count);
}

function triangle(points) {
  // The longest chord gives two corners. Maximize area for the third.
  let a,
    b,
    longest = 0;
  for (const p of points)
    for (const q of points) {
      const d = distance(p, q);
      if (d > longest) {
        longest = d;
        a = p;
        b = q;
      }
    }
  const area = ([x, y]) =>
    Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0]));
  const c = points.reduce((p, q) => (area(p) > area(q) ? p : q));
  return "M" + pair(...a) + " L" + pair(...b) + " L" + pair(...c) + " Z";
}

export function recognize(points) {
  if (points.length < 3) return;
  const first = points[0],
    last = points.at(-1);
  const gap = distance(first, last);
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity,
    length = 0,
    deviation = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    if (i) length += distance(points[i - 1], points[i]);
    deviation = Math.max(
      deviation,
      Math.abs(
        (x - first[0]) * (last[1] - first[1]) -
          (y - first[1]) * (last[0] - first[0]),
      ),
    );
  }
  if (
    gap >= 18 &&
    length < gap * 1.35 &&
    deviation / gap <= Math.max(3, gap * 0.105)
  )
    return "M" + pair(...first) + " L" + pair(...last);

  const w = right - left,
    h = bottom - top,
    minor = Math.min(w, h),
    major = Math.max(w, h);
  if (
    minor < 12 ||
    major < 20 ||
    gap > Math.min(major * 0.32, minor * 0.65) ||
    length > 2.5 * (w + h)
  )
    return;
  const loop = sample("M" + points.map((p) => pair(...p)).join(" L") + " Z");
  const p = (x, y) => pair(left + x * w, top + y * h);
  const rx = w / 2,
    ry = h / 2,
    r = minor / 2;
  const arc = " A" + pair(rx, ry) + " 0 0 1 ";
  const ellipse = "M" + p(0, 0.5) + arc + p(1, 0.5) + arc + p(0, 0.5) + " Z";
  const rect = `M${p(0, 0)} H${right} V${bottom} H${left} Z`;
  // Compare in a unit box so tall hearts and wide boxes get equal weight
  // on both axes. A bowed edge or a small overshoot can skew the bounds.
  const unit = sample(
    "M" +
      points
        .map(([x, y]) => pair((100 * (x - left)) / w, (100 * (y - top)) / h))
        .join(" L") +
      " Z",
  );
  const corners = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  const misses = corners.map((corner) =>
    Math.min(...unit.points.map((point) => distance(point, corner))),
  );
  if (
    unit.length > 355 &&
    Math.max(...misses) < 26 &&
    misses.reduce((a, b) => a + b) < 46 &&
    error(unit.points, sample("M0 0 H100 V100 H0 Z").points) < 16
  )
    return rect;
  const heart = [
    `M${p(0.5, 1)}`,
    `C${p(0.38, 0.85)} ${p(0, 0.57)} ${p(0, 0.29)}`,
    `C${p(0, -0.04)} ${p(0.34, -0.1)} ${p(0.5, 0.18)}`,
    `C${p(0.66, -0.1)} ${p(1, -0.04)} ${p(1, 0.29)}`,
    `C${p(1, 0.57)} ${p(0.62, 0.85)} ${p(0.5, 1)} Z`,
  ].join(" ");
  // Deep, narrow clefts add substantial path length. Match them separately
  // while keeping the same clean heart for the finished stroke.
  for (const depth of [40, 55]) {
    const template = sample(
      `M50 100 C30 84 0 48 0 20 C0 -10 40 -10 50 ${depth} ` +
        `C60 -10 100 -10 100 20 C100 48 70 84 50 100 Z`,
    );
    if (error(unit.points, template.points) < 11) return heart;
  }
  const cap = `A${pair(r, r)} 0 0 1`;
  const pill =
    w > h
      ? `M${pair(left + r, top)} H${right - r} ${cap} ${pair(right - r, bottom)} H${left + r} ${cap} ${pair(left + r, top)} Z`
      : `M${pair(right, top + r)} V${bottom - r} ${cap} ${pair(left, bottom - r)} V${top + r} ${cap} ${pair(right, top + r)} Z`;

  // Reject ambiguous contours with large RMS error relative to the drawing.
  let best = 0.075 * Math.sqrt(w * h),
    result;
  for (const d of [ellipse, rect, heart, pill, triangle(loop.points)]) {
    const fit = sample(d);
    if (loop.length > fit.length * 1.3) continue;
    const score = error(loop.points, fit.points);
    if (score < best) {
      best = score;
      result = d;
    }
  }
  if (result === ellipse && minor / major > 0.88) {
    const radius = (rx + ry) / 2,
      cx = left + rx,
      cy = top + ry;
    const circleArc = " A" + pair(radius, radius) + " 0 0 1 ";
    return (
      "M" +
      pair(cx - radius, cy) +
      circleArc +
      pair(cx + radius, cy) +
      circleArc +
      pair(cx - radius, cy) +
      " Z"
    );
  }
  return result;
}
