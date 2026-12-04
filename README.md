# CBRE Immersive Property Explorer

A MetaDigi Labs demonstration of two Charlotte office properties. The executive introduction links to John Christenbury’s verified CBRE profile. The explorer uses JavaScript, React, Vite, Tailwind CSS, CesiumJS, React Three Fiber, Three.js, Drei, GSAP and SunCalc.

## Run locally

```sh
npm ci
npm run dev
```

The default local URL is http://127.0.0.1:5173/. Vite serves the original Three Resource Square photo, amenity and enquiry experience at `/?view=details`.

## Esri map and models

The globe and the flat neighbourhood view use Esri World Imagery through Cesium’s ArcGIS MapServer imagery provider. The current public imagery endpoint requires no browser key. Cesium displays the service attribution. The model overlays use county address-point coordinates, approximate headings, and a flat WGS84 ellipsoid ground surface. The base imagery retains its captured lighting. Time changes still drive the scene clock and the dedicated exterior and interior lighting.

Visitors can select a building or its map label, then explore the property and interior. The flat neighbourhood map shows an adjustable radius and sourced facility markers. If the imagery service cannot load, the globe can still show the georeferenced models. If WebGL cannot start, the explorer offers the separate exterior viewer.

## Source and verification

```sh
npm test
npm run model
npm run build
```

`public/data/properties.json` is loaded at runtime. To add a property, add its verified record and referenced assets, including a separate building-only overlay if the exterior model includes surroundings, and publish those static files. Client code changes are unnecessary. Coordinates use county address points. Exterior models have estimated headings and dimensions, and the walkable interior is a reusable conceptual office with no surveyed geometry.

- [Executive research](research/john-christenbury.md)
- [Property inventory](research/property-inventory.md)
- [Geospatial and property sources](research/property-sources.md)
- [Architectural references](research/architectural-references.md)
- [Modelling status](research/modelling-status.md)
