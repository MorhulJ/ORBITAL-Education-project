# S0-07 · Planetary texture delivery

Measured locally on 2026-12-28 against the client at `669255810b3395b36396bfc211704c57e7b4567a` on Yaroslav. The two S0-07 limits passed in these tests. Device coverage belongs to S0-08.

## Results

Cold startup on the production Explore URL at **20 Mbit/s**, three fresh browser contexts per row. Times are medians in seconds from navigation. Sizes are decimal bytes. All three runs in each row had identical byte counts. [Request-level trace](cold-cache.csv) includes every same-origin request, its encoded and transfer sizes and all three response end times in milliseconds. Repeated icon requests are counted separately.

| Path | Requests | Encoded images | Total transfer | Last image | Pause responded | Last upload frame | Usable textured view |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original High | 39 | 15,247,077 | 15,623,431 | 6.600 | 3.496 | 6.800 | **6.800** |
| High, KTX2 | 39 | 3,164,729 | 4,110,129 | 1.860 | 2.039 | 2.033 | **2.039** |
| High, JPEG fallback | 37 | 3,448,951 | 3,851,249 | 1.832 | 1.853 | 1.847 | **1.853** |
| Automatic Low, KTX2 | 39 | 2,897,869 | 3,843,269 | 1.755 | 1.938 | 1.932 | **1.938** |

- The original controls already responded within five seconds. The original loading overlay had a 3.2 s timeout. Maps were still arriving well after it disappeared. We also evaluated a stricter five-second goal that includes the textured overview.
- For each run, wait for a canvas with width, navigation and no loading overlay. Click Pause and observe the title change to Play on an animation frame. Take the later of that response and the frame following the last level-zero WebGL texture upload at least 512 px wide. This measures an interactive application and submitted textures. It cannot establish the exact display presentation time or GPU completion.
- Usable textured times in run order (ms) were 6972 / 6800 / 6751 originally, 2205 / 2024 / 2039 with KTX2, 1988 / 1853 / 1820 with forced JPEG and 2092 / 1936 / 1938 in Low. Every optimized run passed. No warnings, errors or failed HTTP responses in these timing samples.
- Default High saved **73.7%** of initial transfer and **79.2%** of encoded image bytes. The KTX2 runs submitted ten GPU-compressed textures among 17 tracked uploads. JPEG submitted zero compressed textures. Original High had 19 uploads including two small-body maps. These counts exclude icons and tiny placeholders.
- On this cold connection the local transcoder cost 542,502 encoded bytes for JS and WASM. This exceeded the 284,222 image bytes KTX2 saved over JPEG. JPEG had the faster first view here. The compressed mip chains also allow the GPU to retain compressed color data. We did not measure GPU memory or warm-cache times.

## Asset audit and choices

The original public tree had 1,906,694 bytes at its root, 11,856,616 in the top-level textures directory, 88,153,908 in detail and 9,346,947 in minor. The initial overview already avoided the detail directory, but it fetched 2K files for 1K surfaces, an 8K panorama and nearby Ganymede and Ceres maps. Lunar relief alone cost 3,034,396 bytes.

| On disk | Bytes |
| --- | ---: |
| All 54 economy files, including both formats, sky sizes and auxiliaries | 7,812,486 |
| Local transcoder, license and upstream readme | 597,667 |
| Catalogue icons, application icon and imagery credits | 779,767 |
| **Complete economy set, 15,000,000 limit** | **9,189,920** |
| Additional 4K close-up derivatives outside economy | 20,072,857 |
| Original production directory | 112,556,331 |
| Updated production directory | 141,105,403 |

The budget includes mutually exclusive fallbacks, every body and the Sandbox scalar textures even though a single visit uses only a subset. Counts are local file sizes, which may vary slightly with text line endings. CI runs the budget and KTX2 header checks in [assets.test.ts](../../client/tests/assets.test.ts). Retaining every source and adding independently downloadable variants increased the complete Pages artifact by 28.55 MB. These extra files are served on demand.

- The existing Low preset is the economy set. Startup chooses it when Save-Data is reported, reported device memory is at most 4 GiB, or at most two logical processors are reported. Missing hints leave the default unchanged unless another signal applies. Manual choices remain available. Low uses a 2K sky, Medium and High a 4K sky, Ultra the original 8K.
- The 23 catalogue color maps have 1024 × 512 sRGB ETC1S KTX2 versions with 11 mip levels and matching JPEG fallbacks. Color maps are flipped vertically before compression. Packed normal and water channels and ring transparency stay in lossless PNG after resizing. Clouds and night lights use JPEG. Sandbox reads JPEG scalar data directly.
- A scene shares one Three.js KTX2Loader with at most two workers. Unsupported GPU formats, missing Worker or WASM support, failed KTX2 fetches, decoder errors or a four-second decode timeout use ordinary image maps. A small procedural substitute remains for unavailable primary layers. A failed detail request retains the overview. The timer covers decode and worker startup after download.
- Selected main worlds and the nearest apparent target in flight use [quality-dependent layers](../../MATERIALS.md#texture-budget). Close-up requests run sequentially and are cancelled on a focus or quality change. Released bitmaps are closed. Minor bodies request maps on selection or a visible approach within 30 radii after initialization. Their original 1280 px PNGs remain available above Low. Inactive maps expire after 12 seconds or on Sandbox entry.
- [Imagery credits](../../client/public/textures/credits.txt) retain attribution for INOVE, NASA and the procedural illustrations. [Basis Universal](../../client/public/basis/README.md) ships under [Apache 2.0](../../client/public/basis/LICENSE.txt). All URLs use the existing Vite public base. No new application packages, API endpoints, remote CDNs or runtime conversion services.

## Reproduce and verify

Use Node 24 in `client/`. The shipped variants are ready for a normal checkout and CI build.

```sh
npm ci
npm test
npm run test:architecture
npm run build
```

The optional [measurement harness](../../client/tools/measure-assets.mjs) starts its own Vite preview at `/ORBITAL-Education-project/`. It needs installed Chrome and an external Playwright Core entry point. Run it from `client/` in PowerShell, with an existing scratch directory. Omit TRACE_PREFIX for console output alone.

```powershell
$env:PLAYWRIGHT_ENTRY = 'C:\tools\node_modules\playwright-core\index.mjs'
$env:RUNS = '3'
$env:LOW = '0'
$env:FALLBACK = '0'
$env:TRACE_PREFIX = Join-Path $env:TEMP 'orbital-ktx2-'
node tools/measure-assets.mjs
$env:FALLBACK = '1'
$env:TRACE_PREFIX = Join-Path $env:TEMP 'orbital-jpeg-'
node tools/measure-assets.mjs
$env:FALLBACK = '0'
$env:LOW = '1'
$env:TRACE_PREFIX = Join-Path $env:TEMP 'orbital-low-'
node tools/measure-assets.mjs
```

For the original baseline, use a separate checkout at the base above, copy only the measurement script into its client tools, build there and run the first configuration with a distinct prefix. The CSV combines the three per-request end times by path, ordering repeated occurrences by response end time. Resource Timing transferSize includes the browser's estimate of header overhead. It is not a packet capture.

Test setup used Windows, Node 24.16.0, Playwright Core 1.66.1 and headless Chrome 159.0.8154.113 with software WebGL enabled, 1440 × 900, DPR 1, en-US. Each run used a fresh context with service workers blocked and HTTP cache disabled. Chrome network emulation applied 40 ms latency and 2,500,000 bytes/s each way. FALLBACK hides GPU texture compression extensions. LOW sets the browser's reported device memory to 2 GiB without slowing CPU or GPU. The benchmark waits for network idle and an extra 1.1 s to collect the upload timestamps. This local preview omits real hosting, DNS and external TLS costs. Physical phones, other GPU drivers and a deployed Pages site remain unverified.

Separate browser checks on the production bundle passed for the following cases.

- No full-size main or minor maps at startup. High Earth fetched 4K color and cloud images, 2K night and terrain. Ultra requested the original 8K Earth and 4K ancillary maps. Medium requested 2K Earth and Saturn layers, including rings.
- A 2 GiB memory hint selected Low. Earth, Titan and a switch to Sandbox stayed on economy textures. Direct Sandbox entry skipped the Explore decoder and planetary overview. Returning to Explore loaded KTX2.
- Damaged Earth KTX2 data triggered its JPEG fallback. A simulated missing transcoder WASM triggered all ten JPEG fallbacks. The normal smoke checks had no browser errors. The deliberately missing WASM returned the expected 404.
- Inspected original and updated overview screenshots and Low Earth. Automated regression checks cover the 15 MB aggregate, KTX2 headers and level ranges, fallback presence, unused scene release and cancellation on changing selection.

## Regenerate only when artwork changes

[generate-textures.mjs](../../client/tools/generate-textures.mjs) is an offline authoring tool. Run from `client/` with `SHARP_PATH` pointing at an external Sharp module directory and `BASISU` pointing at a Basis Universal encoder executable. This run used Sharp 0.35.6 and BasisU 1.16.3 from the standalone package `@gpu-tex-enc/basis@1.16.4`. The generator uses temporary PNGs, ETC1S quality 200, compression level 2 and generated mipmaps. It writes only the derived directories in public. Check the resulting budget and images before distributing updates.

```sh
node tools/generate-textures.mjs
npm test
npm run build
```

The transcoder wrapper, WASM and upstream README were copied from the installed Three.js r180 `examples/jsm/libs/basis/` directory. Keep them together with the Apache license and recheck them when changing Three.js.
