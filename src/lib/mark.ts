// The logo outside React: as a standalone SVG string (favicon, og card) and as a canvas (3D scenes).
// Both are made from the <svg data-mark> that src/brand/Mark.tsx renders, with the theme's colors filled in.

import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Mark } from "../brand/Mark";

const PAINT = ["fill", "stroke", "stop-color", "opacity", "fill-opacity", "stroke-opacity", "stop-opacity"] as const;

// Copies the computed paint of every element into attributes, so the SVG no longer needs the page's CSS variables.
function inline(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  const own = (src as SVGElement).style;
  for (const p of PAINT) {
    // only what the element sets itself (as an attribute or in style); the rest inherits as before
    if (!src.hasAttribute(p) && !own?.getPropertyValue(p)) continue;
    const v = cs.getPropertyValue(p);
    if (v) dst.setAttribute(p, v.replace(/^url\("(.*)"\)$/, "url($1)"));
  }
  dst.removeAttribute("style");
  dst.removeAttribute("class");
  for (let i = 0; i < src.children.length; i++) inline(src.children[i], dst.children[i]);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A Mark on the page, or one rendered off screen for the occasion.
async function findMark(): Promise<{ svg: SVGSVGElement | null; done: () => void }> {
  const onPage = document.querySelector("svg[data-mark]") as SVGSVGElement | null;
  if (onPage) return { svg: onPage, done: () => {} };
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-9999px;top:0;";
  document.body.appendChild(host);
  const root = createRoot(host);
  root.render(createElement(Mark, { size: 64 }));
  let svg: SVGSVGElement | null = null;
  for (let i = 0; i < 40 && !svg; i++) {
    await wait(25);
    svg = host.querySelector("svg[data-mark]");
  }
  return {
    svg,
    done: () =>
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0),
  };
}

export async function markSvg(size = 64): Promise<string> {
  const { svg, done } = await findMark();
  let out = "";
  if (svg) {
    const copy = svg.cloneNode(true) as SVGSVGElement;
    inline(svg, copy);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", String(size));
    copy.setAttribute("height", String(size));
    copy.removeAttribute("aria-hidden");
    out = new XMLSerializer().serializeToString(copy);
  }
  done();
  return out;
}

// The mark drawn on a square canvas, for textures (the 3D coin face in a hero scene).
export async function markImage(size = 512, background?: string): Promise<HTMLCanvasElement> {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const g = cv.getContext("2d")!;
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, size, size);
  }
  const src = await markSvg(size);
  if (!src) return cv;
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 0, 0, size, size);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  });
  return cv;
}
