# Exterior reconstruction

The concept uses two inspected exterior photographs and the historical brochure context. The recognizable features are four levels, punched windows on masonry-toned end wings, a wider curtain wall on the upper central façade, and a metal canopy between dark entrance piers.

- Node and Three.js generate the GLB from [the parametric source](../scripts/build-model.mjs). Blender was unavailable on the development machine. The GLB can be imported into Blender.
- Named groups separate the four levels, roof, windows, entry, parking and landscaping. The generator batches by material inside each group to keep interactive draw calls low. Material colours, glazing reflections and a small generated environment require no texture downloads.
- Height, depth, façade bay count, rear elevations, terrain, roof details, parking stripes and planted elements are approximate. Dimensions in code are model-space values for composition. The isolated level is an exterior shell; it contains no interior partitions or measured floor-plan geometry.
- An architectural survey, approved floor drawings, verified back and side elevations, and aerial geometry would be required to refine the reconstruction. Historical suite references are linked in the site and research record.
