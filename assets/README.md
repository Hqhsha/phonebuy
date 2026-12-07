# Perekup visual asset pack

Reusable art assets for the mobile game prototype.

## Included assets

| File | Purpose |
|---|---|
| `city-background.svg` | City skyline / onboarding and phone wallpaper |
| `character-sanya.svg` | Player character concept |
| `character-mechanic.svg` | Mechanic NPC concept |
| `character-tagir.svg` | Seller NPC concept |
| `car-vaz-2106.svg` | First marketplace vehicle illustration |
| `car-sedan.svg` | Second vehicle listing illustration |
| `taxi-car.svg` | Taxi vehicle illustration |
| `phone-product.svg` | Phone product listing visual |
| `map-dark.svg` | Dark city map texture |
| `garage-interior.svg` | Garage / service station environment concept |

## Use in the prototype

All files are vector SVGs and can be resized without pixelation. The current `index.html` already references the player character, city background, vehicle illustrations, phone product visual and map texture.

## Integration into a real game

- **Unity:** import SVG assets as Vector Graphics sprites, or rasterize to sprites at the required target resolution.
- **Godot:** import SVG files as textures and use them in UI TextureRects / Sprite2D nodes.
- **Web:** use relative paths such as `assets/car-vaz-2106.svg`.

## Important

This is a reusable visual prototype pack. Character and vehicle SVGs are stylized concept illustrations, not rigged 3D models. A production 3D build will still need meshes, materials, UVs, animations, collision shapes and LODs. The UI mockup is implemented in `index.html`; the SVG assets are kept separate so the same art can be replaced later without rewriting screen logic.
