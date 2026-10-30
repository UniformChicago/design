// Property detail pages: one per record in the shared example dataset (site/data/draftline.json), filled into
// the property-detail pattern (patterns/property-detail.html). The pattern holds the page's structure and its
// fixed words; this file holds what depends on a record: the photo mosaic, the floor plan, the tour clips, the
// costs, the price history, the similar homes and the structured data. Nothing here invents a listing: figures
// the dataset lacks (association dues, taxes) are labelled illustrative.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const usd = (n) => `$${whole.format(n)}`;
const day = (iso) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
const media = (path) => `/${path}`;

const KIND = {
  bungalow: "House",
  courtyard: "House",
  condo: "Condo",
  greystone: "Two-flat",
  townhouse: "Townhouse",
};
const TONE = {
  Active: "ok",
  Pending: "warn",
  "Under contract": "info",
  "Coming soon": "info",
  Sold: "neutral",
};
const AVAILABILITY = {
  Active: "https://schema.org/InStock",
  "Coming soon": "https://schema.org/PreOrder",
  Pending: "https://schema.org/LimitedAvailability",
  "Under contract": "https://schema.org/LimitedAvailability",
  Sold: "https://schema.org/SoldOut",
};
// Illustrative figures for the Costs section: the dataset has no dues. Taxes follow the price.
const DUES = { bungalow: 0, courtyard: 0, condo: 430, greystone: 0, townhouse: 165 };
const ROOM_NAMES = {
  porch: "Front porch",
  living: "Living room",
  dining: "Dining room",
  kitchen: "Kitchen",
  "bedroom-2": "Bedroom 2",
  "bedroom-3": "Bedroom 3",
  hall: "Hall",
  laundry: "Laundry",
  "hall-bath": "Hall bath",
  "primary-bedroom": "Primary bedroom",
  "primary-bath": "Primary bath",
};

const slug = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const img = (photo, { sizes, width = 960, height = 640, eager = false, widths = ["480", "960"] }) =>
  `<img src="${media(photo.fallback)}" srcset="${widths.map((w) => `${media(photo.webp[w])} ${w}w`).join(", ")}" sizes="${sizes}" alt="${esc(photo.alt)}" width="${width}" height="${height}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`;

function mosaic(property) {
  const photos = property.media.photos.slice(0, 5);
  return photos
    .map(
      (photo, at) =>
        `<figure><a class="u-gallery__open" href="${media(photo.webp["1600"])}">${img(photo, {
          sizes: at ? "(min-width: 48em) 20vw, 50vw" : "(min-width: 80em) 40vw, 100vw",
          widths: at ? ["480", "960"] : ["960", "1600"],
          eager: at === 0,
        })}</a><figcaption class="u-sr">${esc(photo.caption)}</figcaption></figure>`,
    )
    .join("\n      ");
}

function rooms(property) {
  const photos = property.media.photos;
  if (photos.length <= 5) return "";
  const groups = new Map();
  for (const photo of photos) groups.set(photo.room, [...(groups.get(photo.room) ?? []), photo]);
  const body = [...groups]
    .map(([room, items]) => {
      const id = `photos-room-${slug(room)}`;
      return `<div class="u-gallery__group" id="${id}" role="group" aria-labelledby="${id}-name">
          <h3 class="u-gallery__heading"><span id="${id}-name">${esc(room)}</span> <span class="u-gallery__count">${plural(items.length, "photo")}</span></h3>
          <div class="u-gallery__photos">
${items
  .map(
    (photo) =>
      `            <figure><a class="u-gallery__open" href="${media(photo.webp["1600"])}" data-u-plan-room="${photo.planRoom ?? ""}">${img(photo, { sizes: "(min-width: 48em) 20vw, 60vw" })}</a><figcaption>${esc(photo.caption)}</figcaption></figure>`,
  )
  .join("\n")}
          </div>
        </div>`;
    })
    .join("\n        ");
  return `<details class="u-listing__rooms">
      <summary>All ${photos.length} photos by room</summary>
      <div class="u-gallery u-gallery--rooms" data-u-viewer="photo-viewer">
        ${body}
      </div>
    </details>`;
}

function facts(property, kind) {
  const f = property.facts;
  const row = (term, value, state) =>
    `<dt>${term}</dt>\n      <dd${state ? ` data-u-state="${state}"` : ""}>${value}</dd>`;
  return [
    row("Type", kind),
    row("Status", esc(property.status)),
    row("Bedrooms", f.beds),
    row("Bathrooms", f.baths),
    row("Interior", `${whole.format(f.sqft)} sq ft`),
    f.lotSqft
      ? row("Lot", `${whole.format(f.lotSqft)} sq ft`)
      : row("Lot", "Not applicable", "not-applicable"),
    row("Year built", f.yearBuilt),
    row(
      "Price per sq ft",
      `${usd(Math.round(property.price / f.sqft))} <span class="u-facts__note">from list price and interior size</span>`,
    ),
    row("Neighborhood", esc(property.neighborhoodLabel)),
  ].join("\n      ");
}

function plan(property, root) {
  const spec = property.media.plan;
  if (!spec) return { nav: "", section: "" };
  const svg = readFileSync(join(root, "site", spec.src), "utf8");
  const byRoom = new Map();
  for (const photo of property.media.photos)
    if (photo.planRoom) byRoom.set(photo.planRoom, [...(byRoom.get(photo.planRoom) ?? []), photo]);
  const linked = [...byRoom.keys()];
  const label = (room) => `${ROOM_NAMES[room] ?? room}, ${plural(byRoom.get(room).length, "photo")}`;
  const drawn = svg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<svg\b([^>]*)>/,
      `<svg$1 class="u-plan__svg" role="group" aria-label="${esc(spec.alt)}" focusable="false">`,
    )
    .replace(/<g id="room-([a-z0-9-]+)">/g, (open, room) =>
      byRoom.has(room)
        ? `<a class="u-plan__room" href="${media(byRoom.get(room)[0].webp["1600"])}" data-u-plan-room="${room}" aria-label="${esc(label(room))}" tabindex="-1">${open}`
        : open,
    )
    .replace(/(<g id="room-([a-z0-9-]+)">[\s\S]*?<\/g>)/g, (match, group, room) =>
      byRoom.has(room) ? `${group}</a>` : group,
    )
    .replace(/\n\s*\n/g, "\n");
  const legend = linked
    .map(
      (room) =>
        `<li><a href="${media(byRoom.get(room)[0].webp["1600"])}" data-u-plan-room="${room}">${esc(ROOM_NAMES[room] ?? room)} <span class="u-gallery__count">${plural(byRoom.get(room).length, "photo")}</span></a>${property.media.panoramas?.some((p) => p.id.endsWith(`-${room}`)) ? ` <a href="#look-${esc(property.media.panoramas.find((p) => p.id.endsWith(`-${room}`)).id)}">Look around ${esc(ROOM_NAMES[room] ?? room)}</a>` : ""}</li>`,
    )
    .join("\n          ");
  return {
    nav: '<li><a href="#plan">Floor plan</a></li>',
    section: `<section class="u-listing__section" id="plan" aria-labelledby="plan-title">
    <h2 class="u-section-heading" id="plan-title">Floor plan</h2>
    <figure class="u-plan" data-u-plan>
      <div class="u-plan__art">${drawn}</div>
      <figcaption>
        <p class="u-hint">${esc(spec.caption)}. Choose a room to see its photos.</p>
        <ul class="u-plan__legend">
          ${legend}
        </ul>
      </figcaption>
    </figure>
  </section>`,
  };
}

function tour(property) {
  const stops = property.media.tour;
  if (!stops?.length) return { nav: "", section: "" };
  const figures = stops
    .map((stop, at) => {
      const clip = media(stop.video);
      const name = stop.caption.replace(/^Stop \d+: /, "").replace(/ \(.*\)$/, "");
      return `<figure class="u-tour">
        <div class="u-tour__frame">
          <img class="u-tour__poster" src="${media(stop.poster.fallback)}" alt="" width="960" height="640" loading="lazy" />
          <a class="u-tour__load" href="${clip}" data-u-tour="${clip}" data-u-tour-title="${esc(stop.alt)}">
            <span class="u-tour__label"><span class="u-tour__play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg></span>Play stop ${at + 1}: ${esc(name)}</span>
          </a>
        </div>
        <figcaption class="u-tour__note">Stop ${at + 1} of ${stops.length}. The clip loads only when you start it. <a href="${clip}">Open it on its own</a>.</figcaption>
      </figure>`;
    })
    .join("\n      ");
  return {
    nav: '<li><a href="#tour">Tour</a></li>',
    section: `<section class="u-listing__section" id="tour" aria-labelledby="tour-title">
    <h2 class="u-section-heading" id="tour-title">Tour</h2>
    <div class="u-listing__tour">
      ${figures}
    </div>
  </section>`,
  };
}

// Panorama rooms use the same image src convention as the theme media switcher.
function panorama(property) {
  const rooms = property.media.panoramas;
  if (!rooms?.length) return { nav: "", section: "" };
  const links = rooms
    .map((room) => `<a class="u-button u-button--quiet" href="#look-${esc(room.id)}">${esc(room.room)}</a>`)
    .join("\n");
  const strips = rooms
    .map(
      (room) => `<figure class="u-panorama__room" id="look-${esc(room.id)}">
      <div class="u-panorama__strip" role="region" aria-label="${esc(room.room)} panorama; scroll horizontally" tabindex="0">
        <img src="${media(room.webp["2048"] ?? room.fallback)}" alt="${esc(room.alt)}" width="2048" height="1024" />
      </div>
      <figcaption>${esc(room.room)}</figcaption>
    </figure>`,
    )
    .join("\n");
  return {
    nav: '<li><a href="#look-around">Look around</a></li>',
    section: `<section class="u-listing__section" id="look-around" aria-labelledby="look-around-title">
    <h2 class="u-section-heading" id="look-around-title">Look around</h2>
    <figure class="u-panorama" aria-label="Look around ${esc(property.name)}">
      <nav class="u-panorama__rooms" aria-label="Choose a room">${links}</nav>
      ${strips}
      <figcaption class="u-hint">Drag to look around or use the arrow keys; Home resets the view. Without the interactive view, scroll each room image horizontally.</figcaption>
    </figure>
  </section>`,
  };
}

// A drawing of the neighborhood, not a map: blocks, a waterway and one pin, shifted per record.
function drawnMap(property, index) {
  const shift = (index * 37) % 60;
  return `<svg class="u-listing__drawing" viewBox="0 0 640 320" role="img" aria-label="Drawing of ${esc(property.neighborhoodLabel)}, a fictional neighborhood. It is not a real map.">
        <path class="u-listing__block" d="M24 24h140v96H24zM188 24h170v96H188zM382 24h100v96H382zM24 144h140v152H24zM188 144h170v70H188zM188 238h170v58H188zM382 144h100v152H382z" />
        <path class="u-listing__water" d="M${520 + shift} -10Q${470 + shift} 120 ${540 + shift} 200T${510 + shift} 340" />
        <g class="u-listing__pin" transform="translate(${250 + (index % 3) * 20} ${130 + (index % 2) * 20})">
          <path d="M0 0c-14-18-22-27-22-40a22 22 0 0 1 44 0c0 13-8 22-22 40z" />
          <circle cy="-40" r="8" />
        </g>
      </svg>`;
}

function costs(property) {
  const dues = DUES[property.id];
  const tax = Math.round((property.price * 0.0165) / 100) * 100;
  return [
    `<dt>Association dues</dt>\n      <dd${dues ? "" : ' data-u-state="not-applicable"'}>${dues ? `${usd(dues)} a month <span class="u-facts__note">illustrative</span>` : "None"}</dd>`,
    `<dt>Property taxes</dt>\n      <dd>About ${usd(tax)} a year <span class="u-facts__note">illustrative, from the price</span></dd>`,
  ].join("\n      ");
}

function history(property, deal) {
  const rows = [];
  const add = (event, amount) =>
    rows.push(`<tr><th scope="row">${esc(event)}</th><td class="u-table__num">${usd(amount)}</td></tr>`);
  add(property.status === "Coming soon" ? "Planned list price" : "List price", deal.listPrice);
  for (const step of deal.thread ?? []) if (step.amount) add(`${step.label}, ${day(step.at)}`, step.amount);
  if (property.status === "Sold" && deal.closingDate) add(`Sold, ${day(deal.closingDate)}`, deal.value);
  else if (property.status === "Under contract" && deal.value !== deal.listPrice)
    add(`Under contract, closing ${day(deal.closingDate)}`, deal.value);
  return rows.join("\n          ");
}

function similar(property, all) {
  return all
    .filter((other) => other.id !== property.id)
    .sort((a, b) => Math.abs(a.price - property.price) - Math.abs(b.price - property.price))
    .slice(0, 3)
    .map((other) => {
      const photo = other.media.photos[0];
      const tone = TONE[other.status] ? ` u-tag--${TONE[other.status]}` : "";
      const f = other.facts;
      return `<article class="u-card">
        <div class="u-card__media">${img(photo, { sizes: "(min-width: 48em) 30vw, 90vw" })}</div>
        <div class="u-card__body">
          <div class="u-card__head"><p class="u-card__price">${usd(other.price)}</p><span class="u-tag u-card__status${tone}">${esc(other.status)}</span></div>
          <ul class="u-card__facts"><li>${f.beds} <abbr title="bedrooms">bd</abbr></li><li>${f.baths} <abbr title="bathrooms">ba</abbr></li><li>${whole.format(f.sqft)} sq ft</li></ul>
          <h3 class="u-card__title"><a class="u-card__link" href="property-${other.id}.html">${esc(other.name)}</a></h3>
          <p class="u-card__meta">${esc(other.neighborhoodLabel.replace(/ \(Fictional\)$/, ""))}</p>
        </div>
      </article>`;
    })
    .join("\n      ");
}

function structuredData(property, agent, siteUrl) {
  const f = property.facts;
  const url = `${siteUrl}/workflows/property-${property.id}.html`;
  const data = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.name,
    description: `Fictional sample listing in ${property.neighborhoodLabel}. Example data with AI-generated photos; not a real home or address.`,
    url,
    image: property.media.photos.slice(0, 5).map((photo) => `${siteUrl}/${photo.webp["1600"]}`),
    about: {
      "@type": "Place",
      name: property.neighborhoodLabel,
      description: "A fictional neighborhood in sample data. No real address.",
      additionalProperty: [
        { "@type": "PropertyValue", name: "Bedrooms", value: f.beds },
        { "@type": "PropertyValue", name: "Bathrooms", value: f.baths },
        { "@type": "PropertyValue", name: "Interior size", value: f.sqft, unitText: "sq ft" },
        { "@type": "PropertyValue", name: "Year built", value: f.yearBuilt },
        { "@type": "PropertyValue", name: "Sample data", value: "Fictional listing, not a real property" },
      ],
    },
    offers: {
      "@type": "Offer",
      price: property.price,
      priceCurrency: "USD",
      availability: AVAILABILITY[property.status],
      url,
      seller: { "@type": "RealEstateAgent", name: `${agent.name} (fictional), Draftline Realty (fictional)` },
    },
  };
  return JSON.stringify(data, null, 2).replace(/</g, "\\u003c");
}

/** One entry per property: its id, title, description, social image and the filled pattern body. */
export function propertyPages(root, siteUrl) {
  const data = JSON.parse(readFileSync(join(root, "site/data/draftline.json"), "utf8"));
  const template = readFileSync(join(root, "patterns/property-detail.html"), "utf8");
  return data.properties.map((property, index) => {
    const deal = data.deals.find((item) => item.id === property.dealId);
    const agent = data.people.find((person) => person.id === deal.agentId);
    const floor = plan(property, root);
    const walkthrough = tour(property);
    const lookAround = panorama(property);
    const f = property.facts;
    const slots = {
      mosaic: mosaic(property),
      rooms: rooms(property),
      facts: facts(property, KIND[property.id]),
      "nav-plan": floor.nav,
      "nav-tour": walkthrough.nav,
      "nav-panorama": lookAround.nav,
      plan: floor.section,
      tour: walkthrough.section,
      panorama: lookAround.section,
      map: drawnMap(property, index),
      costs: costs(property),
      history: history(property, deal),
      similar: similar(property, data.properties),
    };
    const tokens = {
      id: property.id,
      name: esc(property.name),
      price: usd(property.price),
      status: esc(property.status),
      statusClass: TONE[property.status] ? `u-tag--${TONE[property.status]}` : "",
      beds: f.beds,
      baths: f.baths,
      sqft: whole.format(f.sqft),
      photoCount: Math.min(5, property.media.photos.length),
      neighborhood: esc(property.neighborhoodLabel.replace(/ \(Fictional\)$/, "")),
      neighborhoodLabel: esc(property.neighborhoodLabel),
      agentName: esc(agent.name),
      agentInitials: esc(agent.initials),
      agentRole: esc(agent.role),
      jsonld: structuredData(property, agent, siteUrl),
    };
    const body = template
      .replace(/<!--slot:([a-z-]+)-->/g, (_, name) => slots[name] ?? "")
      .replace(/\{\{([A-Za-z]+)\}\}/g, (_, name) => {
        if (!(name in tokens)) throw new Error(`property-detail: unknown token ${name}`);
        return tokens[name];
      });
    const first = property.media.photos[0];
    return {
      id: property.id,
      title: property.name,
      price: usd(property.price),
      description: `${property.name} · ${usd(property.price)}. Fictional listing with AI-generated sample photos.`,
      image: first.fallback,
      imageAlt: `${property.name} · AI-generated sample photo`,
      body,
    };
  });
}
