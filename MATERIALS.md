# ORBITAL surface rendering

The ten original worlds share sphere geometry and use per-body shader variants.
The camera sees a denser mesh within 25 body radii. All lighting directions
are computed in local coordinates. The Sun stays at the world origin, and
changing the illustrated radius leaves the position of the terminator alone.
Light is evaluated in linear RGB, with hardware sRGB decoding for color maps.
Cloud opacity, terrain and water masks stay in linear data space. A highlight
shoulder keeps bright clouds and ice from losing their texture. Extra fill
light helps distinguish very distant planets against the sky.

## Texture budget

[S0-07 measurements and reproduction steps](docs/s0-07/README.md) cover the
economy budget, local decoder, KTX2 color maps, image fallbacks and Pages paths.
Low uses the economy set. The sky uses 2K on Low, 4K on Medium and High,
and the original 8K panorama on Ultra. Minor bodies load their own small
maps only on selection or close approach.

Among the ten original worlds, only the selected world, or the largest nearby apparent disk during free
flight, requests a detailed texture set. The persistent overview set is
decoded to 1,024 pixels wide. Each layer retains a small procedural fallback
until its local file succeeds. Focus changes cancel outstanding requests and
release the previous close-up textures, including their ImageBitmap storage.
Layers decode in sequence to limit temporary allocations.

| Preset | Main surface | Earth clouds | Earth night and terrain | Moon and Mars normal maps |
| --- | ---: | ---: | ---: | ---: |
| Low | 1K | 1K | 1K | 1K |
| Medium | 2K | 2K | 2K | 2K |
| High | up to 4K | 4K | 2K | 4K |
| Ultra | up to 8K | 4K | 4K | 4K |

Uranus and Neptune are capped at 2K. The Sun, Venus, Jupiter and Saturn
are capped at 4K. Saturn’s radial opacity and ice-color profile reaches
8,192 × 500 on Ultra. File sizes are distinct from GPU memory use. For
example, an uncompressed 8,192 × 4,096 RGBA8 texture with a full mip chain
requires roughly 171 MiB. High is the more economical choice on shared GPUs.

## What the simulations represent

- Earth uses a packed water mask for Fresnel-weighted ocean highlights and
  normals for terrain shading. Cloud texture coordinates drift in simulated
  time. Eye and sunlight rays intersect a nominal cloud altitude of 10 km,
  approximating parallax and displaced shadows. A thin scattering shell,
  wavelength-dependent extinction and phase terms approximate the sky.
  The city layer fades in on the dark side. Weather and lights are static
  source mosaics with artistic animation, independent of the calendar.
- The Moon and Mars use distinct laser-altimeter elevation grids. To derive
  the normals, resample heights in meters onto the target cylindrical grid,
  offset the Mars longitudes by half a revolution to align zero longitude,
  then take centered east and north differences. Longitude spacing scales
  with the cosine of latitude. Encode the first two components of the
  normalized local vector (−east slope, −north slope, 1) in red and green.
  The shaders emphasize slopes for readability. Terrain affects illumination
  only. Mercury uses a brightness-gradient bump approximation.
- Atmospheric bands drift by a limited amount with latitude to preserve
  cloud features. Jupiter’s Great Red Spot is part of the underlying map.
  Saturn’s shadow on the rings comes from the closest approach to the
  globe along the light ray. On Saturn, the reverse ray intersects the
  ring plane and samples the opacity map with an angle correction.
  Uranus and Neptune have schematic, faint ring strands.
- The photosphere combines the source Sun texture, advected granulation,
  local noise and limb darkening. The additive corona uses the apparent
  solar radius for projection, animated rays, loops and a brief flare.
  This is artistic solar activity. It provides no live observations,
  weather forecasts, spectral measurements or plasma physics.

Source credits and licenses are in [client/public/textures/credits.txt](client/public/textures/credits.txt).
See [ASTRONOMY.md](ASTRONOMY.md) for orbital assumptions and the added objects.
