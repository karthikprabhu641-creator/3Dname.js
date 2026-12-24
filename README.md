# Orbital 3D Gallery

A selectable 3D model gallery built on Three.js. It currently includes a full-screen animated solar system and a wind-driven outdoor tree scene with detailed foliage, physically based ground and stone materials, a photographic sky, and animated grass.

## Commands

```bash
npm install     # Install dependencies
npm run dev     # Start local dev server
npm run build   # Type-check and build for production
npm run preview # Preview production build
```

Choose a model from the opening gallery. In a model, drag to orbit and scroll to zoom; use **All models** or press **Escape** to return to the gallery.

When viewing the Wind Tree, use the **Tree Graphics** controls in the upper-right to switch between Low, Mid, High, and Ultra. The setting adjusts grass density, texture filtering, render resolution, and shadow quality.

## Adding a model

Implement the `SceneModel` interface, import it in `src/main.ts`, and add a `ModelOption` to `MODEL_CATALOG` with its name, category, description, and factory. The gallery cards are generated from that catalog.

## Texture credits

Planet, cloud, and Saturn ring maps are from Solar System Scope's texture pack, based on NASA elevation and imagery data and provided under CC BY 4.0: https://www.solarsystemscope.com/textures/

Earth's normal map is from the Three.js example planet textures: https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets

The Wind Tree model, realistic grass clumps, sunflower-field sky HDRI, grass ground, and stone PBR maps are CC0 assets from Poly Haven: https://polyhaven.com/license
