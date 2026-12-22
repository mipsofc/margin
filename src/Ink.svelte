<script>
  import { afterUpdate, onDestroy } from "svelte";
  import { recognize } from "./shapes.js";

  let timer, anchor, points, freehand;
  onDestroy(() => clearTimeout(timer));
  export let note, mode, width, color, change;
  let drawing = null,
    start,
    undo = [],
    redo = [],
    surface,
    layer;
  export let inkHeight = 0;
  // Keep stored paths relative to the original text origin.
  const inset = 24;
  afterUpdate(() => {
    const bounds = layer.getBBox();
    inkHeight = Math.ceil(inset + bounds.y + bounds.height + 96);
  });
  function begin(e) {
    if (e.button !== 0 || drawing !== null) return;
    surface.setPointerCapture(e.pointerId);
    start = note.ink;
    drawing = e.pointerId;
    if (mode === "pen") {
      points = [];
      anchor = null;
      freehand = "";
      note.ink = [...start, { color, width, d: "" }];
    }
    move(e);
  }
  function move(e) {
    if (e.pointerId !== drawing) return;
    const rect = surface.getBoundingClientRect();
    // Pointer capture continues outside the paper. End at the edge so a
    // return trip can't draw a line across the page or affect the shape fit.
    const outside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    const x =
      ((e.clientX - rect.left) * surface.clientWidth) / rect.width - inset;
    const y =
      ((e.clientY - rect.top) * surface.clientHeight) / rect.height - inset;
    if (outside) {
      const i = note.ink.length - 1;
      if (mode === "pen" && points.length && note.ink[i].d === freehand) {
        const [u, v] = points.at(-1);
        const t = Math.min(
          x === u
            ? Infinity
            : ((x < u ? 0 : surface.clientWidth) - inset - u) / (x - u),
          y === v
            ? Infinity
            : ((y < v ? 0 : surface.clientHeight) - inset - v) / (y - v),
        );
        note.ink[i].d +=
          ` L${(u + t * (x - u)).toFixed(1)} ${(v + t * (y - v)).toFixed(1)}`;
      }
      finish(e);
      return;
    }
    if (mode === "erase") {
      const paths = Array.from(layer.children);
      note.ink = note.ink.filter((line, i) => keep(paths[i], line, x, y));
    } else if (mode === "pen") {
      const i = note.ink.length - 1;
      // Measure drift from a fixed screen position so slow drawing resets the hold.
      const still =
        anchor && Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) <= 5;
      if (still && note.ink[i].d !== freehand) return;
      points.push([x, y]);
      const p = x.toFixed(1) + " " + y.toFixed(1);
      freehand += freehand ? " L" + p : "M" + p + "l.01 0";
      note.ink[i].d = freehand;
      if (still) return;
      clearTimeout(timer);
      anchor = { x: e.clientX, y: e.clientY };
      const end = points.length;
      timer = setTimeout(() => {
        if (mode !== "pen") return;
        const shape = recognize(points.slice(0, end));
        if (shape) note.ink[i].d = shape;
      }, 1200);
    }
  }
  function keep(path, line, x, y) {
    path.setAttribute("stroke-width", 14);
    const hit = path.isPointInStroke(new DOMPoint(x, y));
    path.setAttribute("stroke-width", line.width);
    return !hit;
  }
  function finish(e) {
    if (e.pointerId !== drawing) return;
    clearTimeout(timer);
    points = freehand = null;
    drawing = null;
    if (note.ink.length === start.length) return;
    undo = [...undo.slice(-49), start];
    redo = [];
    change();
  }
  export function history(forward) {
    if (drawing !== null || (forward ? !redo.length : !undo.length)) return;
    if (forward) {
      undo = [...undo, note.ink];
      note.ink = redo.pop();
      redo = redo;
    } else {
      redo = [...redo, note.ink];
      note.ink = undo.pop();
      undo = undo;
    }
    change();
  }
  export let canUndo = false,
    canRedo = false;
  $: canUndo = undo.length > 0;
  $: canRedo = redo.length > 0;
</script>

<svg
  bind:this={surface}
  class:enabled={mode !== "type"}
  class:erase={mode === "erase"}
  aria-hidden="true"
  on:pointerdown={begin}
  on:pointermove={move}
  on:lostpointercapture={finish}
>
  <g bind:this={layer} transform="translate({inset} {inset})">
    {#each note.ink as stroke}
      <path d={stroke.d} stroke={stroke.color} stroke-width={stroke.width} />
    {/each}
  </g>
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
    pointer-events: none;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .enabled {
    pointer-events: auto;
    touch-action: none;
    cursor: crosshair;
  }
  .erase {
    cursor: cell;
  }
</style>
