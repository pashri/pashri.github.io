// @ts-check

const SVG = "http://www.w3.org/2000/svg";
const REACH = 24; // chart units from the pointer to a dot
const GAP = 16; // chart units from a dot to its label
const STEP = 12; // chart units between the places tried for a label
const PADDING = 6; // chart units around a label's text
const DOT_COST = 12; // extra distance worth going to avoid covering a dot
const LABEL_COST = 2000; // the same, to avoid a label that's always there
const MOVES = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };

/**
 * An area: across, down, name, minutes to Town Hall and median price.
 * @typedef {[number, number, string, number, number]} Area
 */

/**
 * Left, top, right and bottom.
 * @typedef {[number, number, number, number]} Box
 */

/**
 * Where everything is on the chart, in the picture's own units.
 * @typedef {object} Chart
 * @property {[number, number]} size The picture's width and height.
 * @property {Box} plot The part with dots.
 * @property {Box[]} labels Labels that are part of the picture.
 * @property {Area[]} areas Every area, quickest trip first.
 */

/**
 * The layer drawn over the picture.
 * @typedef {object} View
 * @property {Chart} chart
 * @property {SVGSVGElement} svg
 * @property {Record<string, any>} parts The highlight's elements, by tag.
 * @property {number} current The highlighted area's place in the list.
 */

/**
 * Name the area under the pointer on a chart that's already a picture.
 * @param {HTMLElement} mount The element holding the picture.
 * @param {string} dataUrl URL of the chart's positions as JSON.
 * @returns {Promise<void>} Resolves once the chart responds.
 * @throws {Error} If the positions or the styles can't be loaded.
 */
export default async function draw(mount, dataUrl) {
  const [chart] = await Promise.all([
    loadChart(dataUrl),
    loadStyles(new URL("area-chart.css", import.meta.url).href),
  ]);
  const view = createView(chart);
  mount.classList.add("area-chart");
  mount.append(view.svg);
  connect(view);
}

/**
 * Fetch the chart's positions.
 * @param {string} url
 * @returns {Promise<Chart>}
 */
async function loadChart(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  return response.json();
}

/**
 * Load a stylesheet.
 * @param {string} href
 */
function loadStyles(href) {
  const link = document.createElement("link");
  Object.assign(link, { rel: "stylesheet", href });
  return new Promise((resolve, reject) => {
    link.addEventListener("load", resolve);
    link.addEventListener("error", () => reject(new Error("Load failed")));
    document.head.append(link);
  });
}

/**
 * Make an SVG element.
 * @param {string} tag
 * @param {Record<string, string | number>} [attributes]
 * @returns {any}
 */
function svgElement(tag, attributes = {}) {
  const node = document.createElementNS(SVG, tag);
  setAll(node, attributes);
  return node;
}

/**
 * Set several attributes.
 * @param {Element} node
 * @param {Record<string, string | number>} attributes
 */
function setAll(node, attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, String(value));
  }
}

/**
 * Build the layer that goes over the picture.
 * @param {Chart} chart
 * @returns {View}
 */
function createView(chart) {
  const svg = svgElement("svg", {
    viewBox: `0 0 ${chart.size.join(" ")}`,
    tabindex: 0,
    role: "slider",
    "aria-label": "Areas on the chart, quickest trip first",
    "aria-valuemin": 1,
    "aria-valuemax": chart.areas.length,
  });
  const tags = ["g", "line", "circle", "rect", "text"];
  const parts = Object.fromEntries(tags.map((tag) => [tag, svgElement(tag)]));
  const { g, line, circle, rect, text } = parts;
  g.append(line, circle, rect, text);
  svg.append(g);
  const view = { chart, svg, parts, current: 0 };
  clear(view);
  return view;
}

/**
 * Respond to the pointer and the keyboard.
 * @param {View} view
 */
function connect(view) {
  const { svg } = view;
  for (const type of ["pointermove", "pointerdown"]) {
    svg.addEventListener(type, (event) => {
      point(view, /** @type {PointerEvent} */ (event));
    });
  }
  svg.addEventListener("pointerleave", ({ pointerType }) => {
    if (pointerType === "mouse") {
      clear(view);
    }
  });
  svg.addEventListener("keydown", (event) => move(view, event));
  svg.addEventListener("blur", () => clear(view));
}

/**
 * Hide the highlight.
 * @param {View} view
 */
function clear({ svg, parts }) {
  parts.g.classList.add("idle");
  setAll(svg, { "aria-valuenow": 1, "aria-valuetext": "None chosen" });
}

/**
 * Highlight the area nearest the pointer.
 * @param {View} view
 * @param {PointerEvent} event
 */
function point(view, { clientX, clientY }) {
  const matrix = view.svg.getScreenCTM()?.inverse();
  const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(matrix);
  const distances = view.chart.areas.map(
    ([across, down]) => Math.hypot(across - x, down - y),
  );
  const nearest = distances.reduce(
    (best, distance, place) => (distance < distances[best] ? place : best),
    0,
  );
  if (distances[nearest] <= REACH) {
    highlight(view, nearest);
  } else {
    clear(view);
  }
}

/**
 * Step through the areas with the arrow keys.
 * @param {View} view
 * @param {KeyboardEvent} event
 */
function move(view, event) {
  const step = MOVES[event.key];
  if (event.key === "Escape") {
    clear(view);
  } else if (step) {
    const last = view.chart.areas.length - 1;
    const hidden = view.parts.g.classList.contains("idle");
    const next = view.current + (hidden ? 0 : step);
    event.preventDefault();
    highlight(view, Math.min(Math.max(next, 0), last));
  }
}

/**
 * Format a price as, for example, $850k or $1.25M.
 * @param {number} price
 */
function formatPrice(price) {
  return price >= 999_500
    ? `$${(price / 1e6).toFixed(2)}M`
    : `$${Math.round(price / 1e3)}k`;
}

/**
 * Mark an area and name it.
 * @param {View} view
 * @param {number} place
 */
function highlight(view, place) {
  const { svg, parts, chart } = view;
  const shown = !parts.g.classList.contains("idle");
  if (shown && place === view.current) {
    return;
  }
  const [x, y, name, minutes, price] = chart.areas[place];
  const words = `${name}, ${minutes} min, ${formatPrice(price)}`;
  view.current = place;
  parts.text.textContent = words;
  setAll(parts.circle, { cx: x, cy: y, r: 5 });
  setAll(svg, { "aria-valuenow": place + 1, "aria-valuetext": words });
  drawLabel(view, findSpace(view, x, y));
  parts.g.classList.remove("idle");
}

/**
 * Draw the label's box, words and line.
 * @param {View} view
 * @param {Box} box
 */
function drawLabel({ parts, chart, current }, box) {
  const [x, y] = chart.areas[current];
  const [left, top, right, bottom] = box;
  const [endX, endY] = nearestPoint(box, x, y);
  setAll(parts.line, { x1: x, y1: y, x2: endX, y2: endY });
  setAll(parts.rect, {
    x: left, y: top, width: right - left, height: bottom - top,
  });
  setAll(parts.text, { x: left + PADDING, y: (top + bottom) / 2 });
}

/**
 * Find the point in a box that's nearest to a dot.
 * @param {Box} box
 * @param {number} x
 * @param {number} y
 */
function nearestPoint([left, top, right, bottom], x, y) {
  return [
    Math.min(Math.max(x, left), right),
    Math.min(Math.max(y, top), bottom),
  ];
}

/**
 * Pick the best place for the current label: close, and covering little.
 * @param {View} view
 * @param {number} x
 * @param {number} y
 * @returns {Box}
 */
function findSpace({ parts, chart }, x, y) {
  const { width, height } = parts.text.getBBox();
  const boxes = listBoxes(
    chart.plot,
    width + 2 * PADDING,
    height + PADDING,
  );
  const costs = boxes.map((box) => costOf(box, chart, x, y));
  return boxes[costs.indexOf(Math.min(...costs))];
}

/**
 * List the places a label could go.
 * @param {Box} plot
 * @param {number} width
 * @param {number} height
 * @returns {Box[]}
 */
function listBoxes([left, top, right, bottom], width, height) {
  const boxes = [];
  for (let x = left + 2; x + width <= right; x += STEP) {
    for (let y = top + 2; y + height <= bottom; y += STEP) {
      boxes.push(/** @type {Box} */ ([x, y, x + width, y + height]));
    }
  }
  return boxes;
}

/**
 * Score a place for a label. Lower is better.
 * @param {Box} box
 * @param {Chart} chart
 * @param {number} x
 * @param {number} y
 */
function costOf(box, { areas, labels }, x, y) {
  const [endX, endY] = nearestPoint(box, x, y);
  const distance = Math.hypot(endX - x, endY - y);
  const [left, top, right, bottom] = box;
  const dots = areas.filter(([across, down]) => (
    across > left - 4 && across < right + 4
    && down > top - 4 && down < bottom + 4
  )).length;
  const clashes = labels.filter((label) => (
    label[0] < right && label[2] > left && label[1] < bottom && label[3] > top
  )).length;
  return distance < GAP
    ? Infinity
    : distance + dots * DOT_COST + clashes * LABEL_COST;
}
