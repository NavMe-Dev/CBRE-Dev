# CBRE Immersive Property Explorer

A MetaDigi Labs Inc. demonstration of two Charlotte office properties. The executive introduction links to John Christenbury’s verified CBRE profile. The explorer uses JavaScript, React, Vite, Tailwind CSS, CesiumJS, React Three Fiber, Three.js, Drei, GSAP and SunCalc.

## Run locally

```sh
npm ci
npm run dev
```

The default local URL is http://127.0.0.1:5173/. Vite serves the original Three Resource Square photo, amenity and enquiry experience at `/?view=details`.

## Esri map and models

The portfolio opens with an Esri topographic street map and the available listings. Select a card or pin to fly to the front of the editable 3D building and open its property details. Drag on the globe or use the orbit arrows to view other sides. **Explore Building** keeps the model in its satellite surroundings. Selecting a floor highlights that level while the full building remains visible. Switch between **Map** and **Satellite** using the map toolbar. The default Esri services use Cesium’s ArcGIS MapServer imagery provider and require no browser key. Building locations use county address points, approximate headings, and a flat WGS84 ellipsoid ground surface.

**Neighbourhood** shows filtering and facility details beside the same globe. A thin 24-hour slider starts before sunrise and continues through the following pre-dawn, with sunrise and sunset shortcuts. The selected date and location drive the model lighting, twilight sky, and floor interiors. Pre-dawn begins with a blue early-morning sky; small drifting stars and occasional shooting stars appear only in the night scene. The satellite view uses a blue or amber sky grade, while the starting topographic map retains its published colours.

## Source and verification

```sh
npm test
npm run model
npm run build
```

`public/data/properties.json` is loaded at runtime. The Properties navigation includes a locally rendered snapshot of the 13 listings visible on John Christenbury’s CBRE profile on December 5, 2026; the interface warns that availability and terms may have changed. Property listing cards and details stay in this app. Only Three Resource Square and Harris Corners Three currently have map models; Harris amenity pins are explicitly approximate because no surveyed interior positions are available.

To add a modeled property, add its verified record and referenced assets, including a separate building-only overlay if the exterior model includes surroundings, and publish those static files. Client code changes are unnecessary. Coordinates use county address points. Exterior models have estimated headings and dimensions, and the walkable interior is a reusable conceptual office with no surveyed geometry.

- [Executive research](research/john-christenbury.md)
- [Property inventory](research/property-inventory.md)
- [Geospatial and property sources](research/property-sources.md)
- [Architectural references](research/architectural-references.md)
- [Modelling status](research/modelling-status.md)

## Optional Google and Supabase configuration

Copy `.env.example` to `.env.local` and restart Vite or rebuild for hosting. The bundled inventory and Esri imagery work with the variables unset.

- `VITE_GOOGLE_MAPS_API_KEY` is a referrer-restricted browser key. Enable billing and **Map Tiles API** for the photorealistic globe. Enable **Maps JavaScript API** and **Places API (New)** for nearby places. The imagery retains its captured sunlight. Custom architecture and local scenes respond to the simulation.
- `VITE_GOOGLE_MAPS_MAP_ID` enables the separate Google map under **Neighbourhood → Google Places**, where Google Places data and provider attribution are displayed.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` select the optional Supabase Data API catalog. Use a publishable or legacy anon key. The integration reads `public.property_catalog` with an `id` value of `portfolio` and a `payload` JSONB column containing the same shape as `public/data/properties.json`. Enable row-level security and grant browser roles read-only access to the intended catalog row. Unavailable or invalid remote data falls back to the bundled catalog.

The landing portrait is a transparent edit of the design reference supplied with the brief. It is separate from CBRE’s official profile image. Floor plans and geometry remain conceptual where building drawings were unavailable. Documented historical suite-plan links remain in the property panel.
