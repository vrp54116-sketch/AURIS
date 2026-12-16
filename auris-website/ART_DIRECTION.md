# ART_DIRECTION.md — "The Moment Between" Optical Observatory

Last updated: 2026-12-15 (`T04`)

## 1. Visual World & Spatial Continuity
AURIS is staged as a continuous, monumental architectural observatory built inside an optical monolith of carbon graphite, brushed titanium, frosted porcelain, and precision-cut crown glass. There is no black void and no disconnected landing-page stack: every chamber opens through a machined aperture, translucent membrane, waveguide junction, or arch directly into the next chamber along a continuous spatial spline (`z: 0` → `z: -146`).

Foreground, midground, and background layers are composed in every shot:
- **Foreground:** Near-camera curved glass ribs, frosted framing mullions, chamfered aperture edges, or glass shutter fins providing real parallax as the camera translates.
- **Midground:** Hero mechanical sculptures (AURIS beveled arc assembly, linear optical lens sled, branching waveguides, axial core fins, morphing Living Book spine/pages, Mac & Android pedestals).
- **Background:** Recessed stepped architectural walls, radial observatory ribs, horizon cove glow (`#0C121A` -> `#15171C`), soft exponential depth fog (`#08090B`), and physical floor bounce reflections.

## 2. Anchored Palette & Color Restraint
Derived directly from the master prompt + verified AURIS brand tokens (`docs/DESIGN.md`, `public/brand/auris-icon.svg`):

| Token | Hex | Linear RGB / Role |
|---|---|---|
| Carbon | `#08090B` | Primary architectural shadow & fog floor |
| Midnight | `#0C121A` | Atmospheric horizon cavity & chamber cove tint |
| Graphite | `#15171C` | Stepped architectural slabs, floor plates, device plinths |
| Titanium | `#262C36` | Machined guide rails, structural ribs, lens collars |
| Silver | `#A8B0BD` | Chamfer highlights, etched millimeter rulers, secondary UI text |
| Porcelain | `#F4F4F5` | Inner architectural recesses, Living Book pages, high-contrast typography |
| Signature Blue | `#4E8FF7` / `#3291FF` | Central signal sphere (`auris-icon.svg` `#3291FF`), active optical waveguide pulses, user-triggered Replace/Permission states |
| Glacier | `#AECFFF` | Grazing Fresnel edge light, caustic floor projections, soft rim light |

Zero rainbow accents, zero neon cyberpunk purples, zero cosmic starfields. Subdued warm-neutral bounce (`#E6E2DC` at low intensity `0.22`) is used strictly where porcelain paper meets titanium to separate material warmth without breaking the monochrome-plus-blue palette.

## 3. Physically Based Material Specifications (Material Lab Baselines)
All materials share a procedural studio environment map generated locally via `THREE.PMREMGenerator` (curved overhead architectural softboxes + cool midnight bounce — zero remote HDRI):

1. **Optical Solid Glass (`GlassArcMat`, `LensGlassMat`):**
   - `MeshPhysicalMaterial`: color `#eaf2ff`, `transmission: 0.92` (High tier; `0.55` Medium; translucent specular `0.42` Low), `ior: 1.48`, `thickness: 1.15`, `roughness: 0.08`, `metalness: 0.0`, `attenuationColor: #4e8ff7`, `attenuationDistance: 4.5`, `clearcoat: 1.0`, `clearcoatRoughness: 0.06`, `envMapIntensity: 1.35`.
2. **Etched Translucent Membrane (`MembraneMat`):**
   - `MeshPhysicalMaterial`: color `#cfd8e6`, `transmission: 0.65`, `ior: 1.45`, `thickness: 0.22`, `roughness: 0.24`, procedural micro-etch normal map, `envMapIntensity: 1.0`.
3. **Brushed Titanium (`TitaniumMat`):**
   - `MeshStandardMaterial`: color `#262c36`, `metalness: 0.88`, `roughness: 0.31`, procedural anisotropic brushed grain bump/roughness canvas map (`512×512`), `envMapIntensity: 1.15`.
4. **Architectural Carbon Graphite (`CarbonMat`):**
   - `MeshStandardMaterial`: color `#101318`, `metalness: 0.28`, `roughness: 0.62`, fine architectural panel seam map so shadows retain chamfered detail rather than crushing to `#000000`.
5. **Porcelain Recess / Living Book Paper (`PorcelainMat`):**
   - `MeshStandardMaterial`: color `#ebeef2`, `metalness: 0.0`, `roughness: 0.44`, subtle warm subsurface tint (`#f4f4f5` -> `#e5e7ec`), clean matte specular rolloff.
6. **Signal Core & Traveling Pulse (`SignalCoreMat`):**
   - Core `#3291ff` with controlled emissive `#4e8ff7` (`emissiveIntensity: 1.65` high-rest, rising only during active pulse / alignment), paired with an analytical caustic projection shader plane on the nearby floor (`"Simulated caustic approximation"`).

## 4. Authored Key / Fill / Rim Lighting Rig + Single Post-Processing Pipeline
- **Key Light:** Cool daylight-silver directional (`#e8f1ff`, intensity `1.85`) raking at `38 deg` across titanium chamfers to carve strong silhouette edges and floor shadow cues.
- **Rim Light:** Glacier-blue directional (`#aecfff`, intensity `1.45`) behind primary sculptures to illuminate beveled glass edges and optical depth.
- **Signal Fill:** Bounded `PointLight` (`#3291ff`, distance `14`, decay `2`) tied exclusively to the traveling optical core position so blue light physically spills onto nearby ribs and porcelain walls.
- **Pipeline:** Single `EffectComposer` with `ACESFilmicToneMapping` (`toneMappingExposure: 1.05`), `RenderPass`, thresholded subtle `UnrealBloomPass` (`threshold: 0.88`, `strength: 0.26`, `radius: 0.45` — bloom highlights ONLY the active blue signal and grazing speculars, never washing out text), and `OutputPass`.

## 5. Blender 5.3.0 Authored Geometry (`scripts/blender/generate_assets.py`)
Precision-modeled `.glb` meshes exported cleanly without external textures:
1. `public/models/auris-sculpture.glb` — Exact `auris-icon.svg` concentric arc cross-sections (`outer R=2.85`, `inner R=1.52`, `270 deg` arc sweep open at bottom), multi-bevel profiles, recessed linear guide rails, titanium mounting collars, and optical core cradle.
2. `public/models/lens-rig.glb` — Machined dark-porcelain recess bezel, linear guide rails, counter-threaded outer titanium lens ring, inner brass-silver-anodized retention bezel, and smooth biconvex thick optical lens mesh (`IOR 1.48`).
3. `public/models/observatory-props.glb` — Tri-branch waveguide junction manifold + rotating optical shutter blades, stacked core plate frames + titanium radial fins, and exhibition laptop + Android device hardware silhouettes on beveled optical pedestals.

## 6. Typography & Minimal Copy Discipline
- Bundled local fonts: `Cal Sans` (display headlines, weight 400, tracking `-0.02em`), `Geist` (UI + short support lines), `Geist Mono` (chapter indices, SHA-256 metadata, technical badges).
- Primary cinematic view keeps HUD & caption layer strictly minimal (`3–9` word headline + `1` concise line, `<35` marketing words per beat, ~80% visual scene presence).
