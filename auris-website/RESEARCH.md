# RESEARCH.md — Reference Experiences, Audio/Motion & Technical Notes

Access date: 2026-12-15
Observation method: Live headless Chromium browser inspection (1440×900, host-verified origins) supplemented by targeted documentation/source searches and local inspection of pinned `references/liquid-glass` (`7780238992b64e7938f45a8273a42c84c7e68f1c`). Zero proprietary assets, geometry, audio, or choreography were downloaded or copied.

---

## 1. Reference Matrix & Observed Behavior

### 1.1 Igloo Inc. (`https://www.igloo.inc/` & `https://www.awwwards.com/sites/igloo-inc`)
- **Access & Observation Status:**
  - `https://www.igloo.inc/`: Loaded HTML title `Igloo Inc.` and fetched JS/Draco assets (HTTP 200), but in headless Chromium remained stalled after >25s on its ASCII preloader (`---===+++=`) over `#383e4e` with `canvasCount: 0` (WebGL never mounted).
  - `https://www.awwwards.com/sites/igloo-inc`: Observed DOM/editorial showcase (`Site of the Day`, 23 July 2024; Developer Award 9.60/10 animation/transitions; creators `abeto` & `Bureaux`; hero frame showing glowing-seam igloo over rocky terrain, top-left copyright, top-right concise text, bottom-left `"Scroll down to discover. / Sound: Off"`).
  - `https://www.awwwards.com/igloo-inc-case-study`: Returned HTTP `404 Not Found` (limitation recorded honestly).
  - *Studio/community breakdown notes (read, not directly observed live in WebGL):* Built with Three.js, GSAP scroll orchestration, Svelte, Vite, KTX2/Draco compression, custom procedural geometry, SDF-rendered UI, and post-processing transitions.
- **Opening Shot / Scroll / Material / Lighting / Audio (from Awwwards showcase + notes):**
  - Monolithic dark architectural mass (`#383e4e` slate/ice tones) surrounded by atmospheric haze, near-ground rock/terrain detail, restrained HUD corners, Sound OFF by default.
- **Specific Original Adaptation for AURIS:**
  1. **Zero blank preloader stall:** Unlike `igloo.inc` stalling headless visitors on an ASCII loader, AURIS renders a crisp, locally bundled observatory architectural poster immediately (`<100ms`) while WebGL assets hydrate beneath it, fading in cleanly once ready.
  2. **Monolithic architectural world instead of ice:** Replace organic ice/crystals with precision-machined carbon graphite (`#08090B`/`#15171C`), brushed titanium ribs (`#262C36`), porcelain recesses (`#F4F4F5`), and optical glass waveguides carrying AURIS's `#3291FF`/`#4E8FF7` signal.
  3. **Foreground/midground/background parallax:** Use curved near-camera glass ribs and titanium floor rails in every chamber so camera dollies establish immediate physical scale.

### 1.2 Lusion (`https://lusion.co/`)
- **Access & Observation Status:** HTTP 200; **personally observed** live (`canvasCount: 3`), including brief `000`–`100` preloader, opening viewport, 3 scroll depths, pointer wake, and audio toggle (stopped before footer Cloudflare Turnstile newsletter widget).
- **Opening Shot:** Off-white outer frame framing a rounded dark WebGL viewport with interlocking matte black, matte white, and cobalt-blue sculptural crosses; pinned top bar (`LUSION`, circular muted flat-line audio toggle, `LET'S TALK`, `MENU`); bottom `+ SCROLL TO EXPLORE +`.
- **Scroll Depths (3 observed):** (1) Viewport expands smoothly into motion-reactive editorial 3D backdrop; (2) Transitions into rounded-corner featured work showcase cards with subtle hover tilt; (3) Smooth dark-to-light contrast transitions with low overlay text density.
- **Input & Audio Behavior:** Moving pointer creates reactive fluid wake across the 3D field; clicking the top audio pill animates from a flat line to a waveform icon (user-gesture-gated audio).
- **Specific Original Adaptation for AURIS:**
  - Adopt the **restraint of pinned corner chrome** and **pointer-responsive surface highlights** (subtle specular reflection drift on glass edges without making the camera chase the cursor). Keep audio explicitly user-gesture-gated and OFF by default.

### 1.3 Lusion — My Little Storybook (`https://lusion.co/projects/my_little_story_book/`)
- **Access & Observation Status:** HTTP 200; **personally observed** live (`canvasCount: 3`), opening shot + 4 scroll depths (`video0.mp4` aborted during navigation, WebGL pond/horizon panels rendered cleanly).
- **Opening Shot & Scroll:** Soft periwinkle backdrop with botanical shadows; left editorial metadata, right rounded painterly WebGL diorama (pond, lily pads, wildlife). On scroll, metadata clears smoothly as the 3D scene glides to fill the frame and transitions into a horizontal filmstrip of framed environments.
- **Material & Lighting:** Soft tactile illustration blended seamlessly with 3D depth planes and dappled light.
- **Specific Original Adaptation for AURIS (`Scene 06 — The Living Book`):**
  - Blend **3D glass/porcelain architectural pages** with **original hand-drawn SVG ink linework** directly on the reading plane so data bars align with a physical spine and unfold into an illustrated story fragment without breaking the 3D environment into a flat article.

### 1.4 Cartier Watches & Wonders 24 (`https://immersive-g.com/projects/cartier-watches-and-wonders-24/`) & Mooders (`https://mooders.net/en/works/cartier-watches-and-wonders/`)
- **Access & Observation Status:**
  - `immersive-g.com`: HTTP 200; **personally observed** (`canvasCount: 8`), opening shot + 3 scroll depths. Generous neutral negative space, delicate serif hierarchy, floating tilted showcase windows, persistent bottom-right progress indicator.
  - `mooders.net`: HTTP 200 (`canvasCount: 0`); **personally observed** hairline architectural grid + light/dark mode switch. Embedded Vimeo player (`985732925`) returned HTTP `401` (rendered dark rectangle — limitation recorded). Public studio notes describe room-by-room adaptive Web Audio environments synchronized to visual worlds (water/horizon/mirror themes).
- **Specific Original Adaptation for AURIS (`Scene 07` & `Sound Design`):**
  - Treat the AURIS Mac/Android hardware in `Scene 07` like precision luxury objects on low optical pedestals with subtle reflections, rather than noisy UI screenshots floating in space.
  - Build **one cohesive sonic vocabulary** (`SOUND_DESIGN.md`: glass resonance, brushed titanium contact, filtered air, paper friction) evolving smoothly across chambers rather than mismatched stock clips.

### 1.5 Apple Vision Pro (`https://www.apple.com/apple-vision-pro/`)
- **Access & Observation Status:** HTTP 200; **personally observed** (`videoCount: 26`, `canvasCount: 0`), opening shot + 3 scroll depths + carousel interaction.
- **Opening & Scroll:** Uncluttered studio frame, crisp 2-button bottom action bar, frosted sticky sub-nav on scroll, high-contrast transition from bright studio whites into deep black hardware macro lighting (`Technology`), concise multi-word headlines paired with dimmed supporting phrases where only the key phrase glows white.
- **Specific Original Adaptation for AURIS:**
  - Discipline text to **3–9 word headlines + 1 brief support sentence**, use macro edge-lighting on carbon/glass seams, and separate deep technical explanations onto `/details` so the main 3D film breathes.

### 1.6 Liquid Glass (`https://liquidglass.onemorethink.dev/` & local `references/liquid-glass/`)
- **Access & Observation Status:** HTTP 200 live (`canvasCount: 1`) + full local source inspection at pinned commit `7780238992b64e7938f45a8273a42c84c7e68f1c` (MIT License).
- **Opening & Scroll:** Near-black architectural grid with corner square markers, centered glass pill nav, hero `"Glass that bends the page."` with a real WebGL2 refractive `"Slide to explore"` control. Theme toggle runs the live `sweepPage` distortion shader across DOM text and grid hairlines.
- **Important Technical Finding (`dom-snapshot.ts`):**
  - Verbatim `GlassLayer` uses a shared WebGL2 context (`engine.ts`) and snapshots underlying DOM text/backgrounds via `dom-snapshot.ts` to compute real optical refraction.
  - **Compositing constraint:** When placed over a separate fullscreen `<canvas>`, `dom-snapshot.ts` captures DOM layers and styled backdrops, not cross-origin/arbitrary external WebGL buffers unless composited/mirrored cleanly or used with `material="tinted"` / backed DOM layers. Therefore:
    1. Use verbatim `bilalgursen/liquid-glass` controls (`GlassButton`, `GlassTabs`, `GlassActionButton`, `GlassDialog`, `GlassPopover`) in the HUD, Scene 03 `Replace` interaction (positioned near a clean high-contrast composer panel that `dom-snapshot` CAN bend visibly!), `/download`, and `/details`.
    2. Use `GlassLayer`'s documented CSS fallback + `material="tinted"` cleanly over dark 3D areas while keeping clear optical refraction verifiable over rich composer/card surfaces. Never claim refraction where browser compositing hides it.
