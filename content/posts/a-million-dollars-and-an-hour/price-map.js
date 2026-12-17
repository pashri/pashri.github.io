// @ts-check

const LIBRARY = "https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl";
const TOWN_HALL = [151.2069, -33.8736];
const SYDNEY = [[150.65, -34.12], [151.36, -33.62]];
const DECILES = [20, 30, 40, 50, 60, 70, 80, 90];
const OVERLAYS = ["councils", "lines", "stations", "others"];
const BREAKS = {
  reach: [-70, -50, -30, -10, 0],
  minutes: [20, 30, 40, 50, 60],
  price: [600_000, 800_000, 1_000_000, 1_500_000, 2_500_000],
};
const LEGENDS = {
  reach: ["90%+", "70%+", "50%+", "30%+", "20%+", "Under 20%"],
  minutes: ["Under 20 min", "20-29", "30-39", "40-49", "50-59", "60+"],
  price: ["Under $600k", "$600k+", "$800k+", "$1M+", "$1.5M+", "$2.5M+"],
};
const MARKUP = `
  <div class="panel">
    <form class="controls" aria-label="Map choices">
      <fieldset>
        <legend>Type of home</legend>
        <div class="switch">
          <label><input type="radio" name="kind" value="house">Houses</label>
          <label><input type="radio" name="kind" value="unit" checked>Units
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Colour by</legend>
        <div class="switch">
          <label><input type="radio" name="colour" value="minutes" checked>
            Commute</label>
          <label><input type="radio" name="colour" value="price">Price</label>
          <label><input type="radio" name="colour" value="reach">
            In budget</label>
        </div>
      </fieldset>
      <label class="field"><span>Budget</span>
        <output data-part="price"></output>
        <input name="price" type="range"
          aria-label="Budget in A$ million"
          min="0.4" max="4" step="0.05" value="1"></label>
      <label class="field"><span>Longest commute</span>
        <output data-part="minutes"></output>
        <input name="minutes" type="range"
          aria-label="Longest commute in minutes"
          min="10" max="120" step="5" value="60"></label>
      <details class="more">
        <summary>More options</summary>
        <div>
          <label class="field"><span>Sales within budget</span>
            <output data-part="share"></output>
            <input name="share" type="range"
              aria-label="Percent of sales within budget"
              min="20" max="90" step="10" value="50"></label>
          <small>50% is the median. Go lower to find areas where only the
            cheaper homes are within budget.</small>
          <fieldset class="checks">
            <legend>Show</legend>
            <label><input type="checkbox" name="lines" checked>
              Train and metro lines</label>
            <label><input type="checkbox" name="stations" checked>
              Stations</label>
            <label><input type="checkbox" name="councils">
              Council boundaries</label>
            <label><input type="checkbox" name="others" checked>
              Areas that don't fit, in grey</label>
          </fieldset>
        </div>
      </details>
    </form>
    <strong data-part="count" role="status"></strong>
    <ul class="key" data-part="key" aria-label="Colour key"></ul>
    <details>
      <summary>List the areas that fit</summary>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Area</th>
              <th scope="col" data-part="heading"></th>
              <th scope="col">Trip</th>
            </tr>
          </thead>
          <tbody data-part="matches"></tbody>
        </table>
      </div>
    </details>
  </div>
  <div class="map" role="region" aria-label="Map of Sydney"></div>
`;

/**
 * Everything the figure's functions share.
 * @typedef {object} View
 * @property {HTMLElement} root The figure's outer element.
 * @property {HTMLFormElement} form The map choices.
 * @property {any} data The map's layers, by name.
 * @property {any} map The MapLibre map.
 * @property {any} popup The details box.
 */

/**
 * Draw the interactive map of prices and commutes.
 * @param {HTMLElement} mount Where the map goes.
 * @param {string} dataUrl URL of the map's layers as JSON.
 * @returns {Promise<void>} Resolves once the controls work.
 * @throws {Error} If the map library or the data can't be loaded.
 */
export default async function draw(mount, dataUrl) {
  const [data] = await Promise.all([
    loadData(dataUrl),
    loadScript(`${LIBRARY}.js`),
    loadStyles(`${LIBRARY}.css`),
    loadStyles(new URL("price-map.css", import.meta.url).href),
  ]);
  const root = document.createElement("div");
  root.className = "price-map";
  root.innerHTML = MARKUP;
  mount.replaceChildren(root);
  connect(createView(root, data));
}

/**
 * Fetch the map's layers.
 * @param {string} url
 */
async function loadData(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  return response.json();
}

/**
 * Add an element to the page's head and wait for it to load.
 * @param {HTMLElement} node
 */
function loadElement(node) {
  return new Promise((resolve, reject) => {
    node.addEventListener("load", resolve);
    node.addEventListener("error", () => reject(new Error("Load failed")));
    document.head.append(node);
  });
}

/**
 * Load a classic script.
 * @param {string} src
 */
function loadScript(src) {
  return loadElement(
    Object.assign(document.createElement("script"), { src }),
  );
}

/**
 * Load a stylesheet.
 * @param {string} href
 */
function loadStyles(href) {
  const link = document.createElement("link");
  return loadElement(Object.assign(link, { rel: "stylesheet", href }));
}

/**
 * Create the map and gather what the other functions need.
 * @param {HTMLElement} root
 * @param {any} data
 * @returns {View}
 */
function createView(root, data) {
  const { maplibregl } = /** @type {any} */ (window);
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const style = dark ? "dark" : "positron";
  const map = new maplibregl.Map({
    container: root.querySelector(".map"),
    style: `https://tiles.openfreemap.org/styles/${style}`,
    bounds: SYDNEY,
    cooperativeGestures: true,
    attributionControl: { compact: true },
  });
  const popup = new maplibregl.Popup({
    closeButton: false,
    closeOnClick: false,
  });
  return { root, form: root.querySelector("form"), data, map, popup };
}

/**
 * Connect the controls to the map.
 * @param {View} view
 */
function connect(view) {
  const { root, form, map } = view;
  addButtons(root, map);
  addPointerEvents(view);
  map.on("load", () => start(view));
  form.addEventListener("input", () => update(view));
  form.addEventListener("submit", (event) => event.preventDefault());
  update(view);
}

/**
 * Add the zoom and full screen buttons.
 * @param {HTMLElement} root
 * @param {any} map
 */
function addButtons(root, map) {
  const { maplibregl } = /** @type {any} */ (window);
  const full = new maplibregl.FullscreenControl({ container: root });
  full.on("fullscreenstart", () => map.cooperativeGestures.disable());
  full.on("fullscreenend", () => map.cooperativeGestures.enable());
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
  map.addControl(full);
}

/**
 * Open an area's details when it is pointed at or tapped. A tap anywhere
 * closes them first, so this listener has to come before the areas' own.
 * @param {View} view
 */
function addPointerEvents(view) {
  view.map.on("click", () => view.popup.remove());
  for (const layer of ["fits", "others"]) {
    for (const type of ["mousemove", "click"]) {
      view.map.on(type, layer, ({ features, lngLat }) => {
        showDetails(view, features[0].properties, lngLat);
      });
    }
    view.map.on("mouseleave", layer, () => view.popup.remove());
  }
}

/**
 * Find one of the figure's changing parts.
 * @param {View} view
 * @param {string} name
 */
function part({ root }, name) {
  return root.querySelector(`[data-part="${name}"]`);
}

/**
 * Read a colour from the stylesheets.
 * @param {View} view
 * @param {string} name
 */
function token({ root }, name) {
  return getComputedStyle(root).getPropertyValue(`--${name}`).trim();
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
 * Read the current choices from the form.
 * @param {View} view
 */
function readFilters({ form }) {
  const values = new FormData(form);
  return {
    kind: String(values.get("kind")),
    colour: String(values.get("colour")),
    price: Math.round(Number(values.get("price")) * 1e6),
    minutes: Number(values.get("minutes")),
    share: Number(values.get("share")),
  };
}

/**
 * Build the map rule for areas with a price for this type of home.
 * @param {{kind: string}} filters
 */
function pricedRule({ kind }) {
  return ["!=", ["get", `${kind}_p50`], null];
}

/**
 * Build the map rule for areas within both limits.
 * @param {ReturnType<typeof readFilters>} filters
 */
function fitRule({ kind, price, minutes, share }) {
  return [
    "all",
    pricedRule({ kind }),
    ["<=", ["to-number", ["get", `${kind}_p${share}`]], price],
    ["<=", ["get", "minutes"], minutes],
  ];
}

/**
 * Build the map rule for the value that sets an area's colour. The share in
 * budget is negative, so that better areas are lighter, as for the others.
 * @param {ReturnType<typeof readFilters>} filters
 */
function colourValue({ kind, colour, price, share }) {
  const field = colour === "price" ? `${kind}_p${share}` : "minutes";
  const within = DECILES.map((decile) => [
    "case",
    ["<=", ["to-number", ["get", `${kind}_p${decile}`]], price], -10, 0,
  ]);
  return colour === "reach"
    ? ["+", ...within]
    : ["to-number", ["get", field]];
}

/**
 * Build the map rule that picks a colour step.
 * @param {View} view
 * @param {ReturnType<typeof readFilters>} filters
 */
function colourRule(view, filters) {
  const steps = BREAKS[filters.colour].flatMap(
    (limit, index) => [limit, token(view, `step-${index + 2}`)],
  );
  return ["step", colourValue(filters), token(view, "step-1"), ...steps];
}

/**
 * List the areas within both limits, cheapest first.
 * @param {View} view
 * @param {ReturnType<typeof readFilters>} filters
 */
function findMatches({ data }, { kind, price, minutes, share }) {
  const field = `${kind}_p${share}`;
  return data.areas.features
    .filter(({ properties: area }) => (
      area[field] !== null && area[field] <= price && area.minutes <= minutes
    ))
    .sort((a, b) => a.properties[field] - b.properties[field]);
}

/**
 * Make an element holding plain text.
 * @param {string} tag
 * @param {string} text
 */
function textElement(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

/**
 * Describe one type of home in an area.
 * @param {Record<string, any>} area
 * @param {string} kind
 */
function describeKind(area, kind) {
  const label = kind === "unit" ? "Units" : "Houses";
  const price = area[`${kind}_p50`];
  const sales = area[`${kind}_sales`];
  return price
    ? `${label}: ${formatPrice(price)} median, ${sales} sales`
    : `${label}: too few sales (${sales})`;
}

/**
 * Build the table of prices that each share of sales went under.
 * @param {Record<string, any>} area
 * @param {ReturnType<typeof readFilters>} filters
 */
function buildSpread(area, { kind, price }) {
  const table = document.createElement("table");
  for (const share of DECILES) {
    const limit = area[`${kind}_p${share}`];
    const row = table.insertRow();
    const heading = textElement("th", `${share}% sold under`);
    row.classList.toggle("within", limit <= price);
    row.append(heading, textElement("td", formatPrice(limit)));
  }
  return table;
}

/**
 * Open the details of an area.
 * @param {View} view
 * @param {Record<string, any>} area
 * @param {any} position
 */
function showDetails(view, area, position) {
  const filters = readFilters(view);
  const content = document.createElement("div");
  content.append(
    textElement("strong", `${area.suburb}, ${area.minutes} min`),
    textElement("div", describeKind(area, "house")),
    textElement("div", describeKind(area, "unit")),
    ...(area[`${filters.kind}_p50`] ? [buildSpread(area, filters)] : []),
  );
  view.popup.setLngLat(position).setDOMContent(content).addTo(view.map);
}

/**
 * Move the map to an area and open its details.
 * @param {View} view
 * @param {any} feature
 */
function goTo(view, feature) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const corners = feature.geometry.coordinates[0].slice(1);
  const centre = [0, 1].map((axis) => (
    corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length
  ));
  view.map.flyTo({ center: centre, zoom: 12.5, animate: !still });
  showDetails(view, feature.properties, centre);
}

/**
 * Build one row of the list.
 * @param {View} view
 * @param {any} feature
 * @param {string} field
 */
function buildRow(view, feature, field) {
  const { suburb, minutes, [field]: price } = feature.properties;
  const button = textElement("button", suburb);
  const row = document.createElement("tr");
  button.addEventListener("click", () => goTo(view, feature));
  row.insertCell().append(button);
  row.append(
    textElement("td", formatPrice(price)),
    textElement("td", `${minutes} min`),
  );
  return row;
}

/**
 * Update the words beside the controls.
 * @param {View} view
 * @param {ReturnType<typeof readFilters>} filters
 */
function updateText(view, { price, minutes, share }) {
  const heading = share === 50 ? "Median" : `${share}% sold under`;
  part(view, "price").textContent = formatPrice(price);
  part(view, "minutes").textContent = `${minutes} min`;
  part(view, "share").textContent = `at least ${share}%`;
  part(view, "heading").textContent = heading;
}

/**
 * Update the count, the list and the colour key.
 * @param {View} view
 * @param {ReturnType<typeof readFilters>} filters
 */
function updateMatches(view, filters) {
  const { kind, share, colour } = filters;
  const matches = findMatches(view, filters);
  const total = view.data.areas.features
    .filter(({ properties }) => properties[`${kind}_p50`] !== null).length;
  part(view, "count").textContent = `${matches.length.toLocaleString("en")} of `
    + `${total.toLocaleString("en")} areas fit`;
  part(view, "matches").replaceChildren(
    ...matches.map((area) => buildRow(view, area, `${kind}_p${share}`)),
  );
  part(view, "key").replaceChildren(
    ...LEGENDS[colour].map((text) => textElement("li", text)),
  );
}

/**
 * Show or hide a layer and its names.
 * @param {View} view
 * @param {string} name
 */
function updateOverlay({ form, map }, name) {
  const box = /** @type {HTMLInputElement} */ (form.elements[name]);
  const visibility = box.checked ? "visible" : "none";
  [name, `${name}-names`]
    .filter((id) => map.getLayer(id))
    .forEach((id) => map.setLayoutProperty(id, "visibility", visibility));
}

/**
 * Update what the map shows.
 * @param {View} view
 * @param {ReturnType<typeof readFilters>} filters
 */
function updateMap(view, filters) {
  const { map } = view;
  const fits = fitRule(filters);
  map.setFilter("fits", fits);
  map.setFilter("others", ["all", pricedRule(filters), ["!", fits]]);
  map.setPaintProperty("fits", "fill-color", colourRule(view, filters));
  OVERLAYS.forEach((name) => updateOverlay(view, name));
}

/**
 * Apply the form's choices everywhere.
 * @param {View} view
 */
function update(view) {
  const filters = readFilters(view);
  updateText(view, filters);
  updateMatches(view, filters);
  if (view.map.getLayer("stations-names")) {
    updateMap(view, filters);
  }
}

/**
 * Find the lowest layer of place names on the background map.
 * @param {any} map
 */
function firstNames(map) {
  return map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
}

/**
 * Recolour the background to match the site, with rivers above the areas.
 * @param {View} view
 */
function matchBackground(view) {
  const { map } = view;
  map.setPaintProperty("background", "background-color", token(view, "paper"));
  map.setPaintProperty("water", "fill-color", token(view, "water"));
  map.setPaintProperty("waterway", "line-color", token(view, "river"));
  map.setPaintProperty("waterway", "line-width", zoomRule(0.8, 2.5));
  map.moveLayer("waterway", firstNames(map));
}

/**
 * Add the areas beneath the background map's place names.
 * @param {View} view
 */
function addAreas(view) {
  const below = firstNames(view.map);
  const paints = {
    others: { "fill-color": token(view, "misfit"), "fill-opacity": 0.22 },
    fits: { "fill-opacity": 0.8, "fill-outline-color": token(view, "paper") },
  };
  for (const [id, paint] of Object.entries(paints)) {
    view.map.addLayer({ id, type: "fill", source: "areas", paint }, below);
  }
}

/**
 * Build a rule that scales with zoom and, optionally, position.
 * @param {number} far
 * @param {number} near
 * @param {any} [factor]
 */
function zoomRule(far, near, factor = 1) {
  return [
    "interpolate", ["linear"], ["zoom"],
    9, ["*", far, factor],
    14, ["*", near, factor],
  ];
}

/**
 * Add train and metro lines, side by side where they share track.
 * @param {View} view
 */
function addLines({ map }) {
  map.addLayer({
    id: "lines",
    type: "line",
    source: "lines",
    layout: { "line-join": "round", "line-cap": "round" },
    paint: {
      "line-color": ["get", "colour"],
      "line-width": zoomRule(1.4, 5),
      "line-offset": zoomRule(1.4, 5, ["get", "place"]),
    },
  });
}

/**
 * Add the names of the lines along the track.
 * @param {View} view
 */
function addLineNames({ map }) {
  map.addLayer({
    id: "lines-names",
    type: "symbol",
    source: "lines",
    minzoom: 10,
    layout: {
      "symbol-placement": "line",
      "symbol-spacing": 220,
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Bold"],
      "text-size": 11,
      "text-rotation-alignment": "viewport",
    },
    paint: {
      "text-color": "#ffffff",
      "text-halo-color": ["get", "colour"],
      "text-halo-width": 3,
    },
  });
}

/**
 * Add names for a layer's features.
 * @param {View} view
 * @param {string} source
 * @param {object} layout
 * @param {number} minzoom
 */
function addNames(view, source, layout, minzoom) {
  view.map.addLayer({
    id: `${source}-names`,
    type: "symbol",
    source,
    minzoom,
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      ...layout,
    },
    paint: {
      "text-color": token(view, "ink"),
      "text-halo-color": token(view, "paper"),
      "text-halo-width": 1.5,
    },
  });
}

/**
 * Add council boundaries and their names.
 * @param {View} view
 */
function addCouncils(view) {
  view.map.addLayer({
    id: "councils",
    type: "line",
    source: "councils",
    paint: { "line-color": token(view, "ink"), "line-width": 1.2 },
  });
  addNames(view, "councils", { "text-size": 12 }, 9.5);
}

/**
 * Add stations and their names.
 * @param {View} view
 */
function addStations(view) {
  view.map.addLayer({
    id: "stations",
    type: "circle",
    source: "stations",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.3, 14, 5],
      "circle-color": token(view, "ink"),
      "circle-stroke-color": token(view, "paper"),
      "circle-stroke-width": zoomRule(0.4, 1),
    },
  });
  const below = { "text-offset": [0, 0.8], "text-anchor": "top" };
  addNames(view, "stations", { "text-size": 11, ...below }, 12);
}

/**
 * Mark Town Hall.
 * @param {View} view
 */
function addTownHall(view) {
  const { maplibregl } = /** @type {any} */ (window);
  const marker = new maplibregl.Marker({
    color: token(view, "ink"),
    scale: 0.8,
  });
  marker.setLngLat(TOWN_HALL).addTo(view.map);
  marker.getElement().setAttribute("aria-label", "Town Hall");
}

/**
 * Add everything to the map once its background has loaded.
 * @param {View} view
 */
function start(view) {
  for (const [name, layer] of Object.entries(view.data)) {
    view.map.addSource(name, { type: "geojson", data: layer });
  }
  const steps = [
    addAreas,
    matchBackground,
    addCouncils,
    addLines,
    addLineNames,
    addStations,
    addTownHall,
    update,
  ];
  steps.forEach((step) => step(view));
}
