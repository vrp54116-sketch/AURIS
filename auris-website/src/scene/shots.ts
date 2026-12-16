export type CueId =
  | 'C01'
  | 'C02'
  | 'C03'
  | 'C04'
  | 'C05'
  | 'C06'
  | 'C07'
  | 'C08'
  | 'C09'
  | 'C10'
  | 'C11'
  | 'C12'
  | 'C13'
  | 'C14'
  | 'C15'
  | 'C16';

export type Vec3Tuple = [number, number, number];

export interface ShotDefinition {
  id:
    | 'scene-01'
    | 'scene-02'
    | 'scene-03'
    | 'scene-04'
    | 'scene-05'
    | 'scene-06'
    | 'scene-07'
    | 'scene-08';
  index: number;
  title: string;
  interval: [number, number];
  /** Normalized progress within the shot where the reading hold centers */
  holdProgress: number;
  fovDesktop: number;
  fovPortrait: number;
  cameraKeyframes: Vec3Tuple[];
  lookTargetKeyframes: Vec3Tuple[];
  signalAnchor: Vec3Tuple;
  caption: {
    headline: string;
    subline: string;
  };
  soundCueEnter: CueId;
  interactiveId?: 'refraction' | 'network' | 'core-inspect' | 'living-book' | 'gallery' | 'exit';
  lowQualityFallback: string;
}

export const SHOTS: ShotDefinition[] = [
  {
    id: 'scene-01',
    index: 1,
    title: 'The Awakening',
    interval: [0.0, 0.13],
    holdProgress: 0.065,
    fovDesktop: 42,
    fovPortrait: 52,
    cameraKeyframes: [
      [-1.85, 0.85, 11.4],
      [-0.75, 1.05, 7.6],
      [0.18, 0.72, 4.4],
      [0.0, 0.45, -7.8],
    ],
    lookTargetKeyframes: [
      [0.0, 0.35, 0.0],
      [0.0, 0.28, 0.0],
      [0.0, 0.25, -1.2],
      [0.0, 0.22, -16.5],
    ],
    signalAnchor: [0.0, 0.28, 0.0],
    caption: {
      headline: 'Find kinder words.',
      subline: 'A moment of awareness before you respond.',
    },
    soundCueEnter: 'C01',
    lowQualityFallback: 'Architectural hero poster of carbon ribs, glass arcs, and ignited blue core.',
  },
  {
    id: 'scene-02',
    index: 2,
    title: 'The Unsent Word',
    interval: [0.13, 0.25],
    holdProgress: 0.195,
    fovDesktop: 40,
    fovPortrait: 50,
    cameraKeyframes: [
      [0.0, 0.48, -14.5],
      [0.85, 0.62, -19.2],
      [0.25, 0.42, -24.4],
      [0.0, 0.36, -30.5],
    ],
    lookTargetKeyframes: [
      [0.0, 0.3, -24.0],
      [0.0, 0.28, -26.5],
      [0.0, 0.28, -28.0],
      [0.0, 0.28, -36.5],
    ],
    signalAnchor: [0.0, 0.28, -26.2],
    caption: {
      headline: 'Before a message becomes a memory.',
      subline: 'AURIS aims to help before you send.',
    },
    soundCueEnter: 'C03',
    lowQualityFallback: 'Static boundary panel contrasting draft impulse against glass pause barrier.',
  },
  {
    id: 'scene-03',
    index: 3,
    title: 'Refraction',
    interval: [0.25, 0.39],
    holdProgress: 0.32,
    fovDesktop: 40,
    fovPortrait: 56,
    cameraKeyframes: [
      [0.0, 0.42, -31.8],
      [-0.52, 0.44, -35.6],
      [0.0, 0.36, -37.1],
      [0.0, 0.36, -38.6],
    ],
    lookTargetKeyframes: [
      [0.0, 0.28, -44.6],
      [0.0, 0.28, -44.6],
      [0.0, 0.25, -45.0],
      [0.0, 0.25, -54.0],
    ],
    signalAnchor: [0.0, 0.35, -44.4],
    caption: {
      headline: 'Same feeling. Different words.',
      subline: 'Illustrative local refraction turns impulse into clarity.',
    },
    soundCueEnter: 'C04',
    interactiveId: 'refraction',
    lowQualityFallback: 'Interactive accessible draft panel with deterministic Replace and safe sample controls.',
  },
  {
    id: 'scene-04',
    index: 4,
    title: 'The Network',
    interval: [0.39, 0.52],
    holdProgress: 0.46,
    fovDesktop: 44,
    fovPortrait: 60,
    cameraKeyframes: [
      [0.0, 0.75, -50.8],
      [1.8, 2.1, -55.2],
      [2.25, 2.15, -56.8],
      [0.0, 0.75, -64.2],
    ],
    lookTargetKeyframes: [
      [0.0, 0.35, -63.5],
      [-0.2, 0.25, -64.2],
      [-0.2, 0.25, -64.6],
      [0.0, 0.35, -75.0],
    ],
    signalAnchor: [0.0, 0.35, -62.0],
    caption: {
      headline: 'Your spaces. Your choice.',
      subline: 'Real access is granted in the application and Chrome, not on this site.',
    },
    soundCueEnter: 'C07',
    interactiveId: 'network',
    lowQualityFallback: 'Accessible waveguide status list matching PRODUCT_CLAIMS.md support tiers.',
  },
  {
    id: 'scene-05',
    index: 5,
    title: 'The Inner Core',
    interval: [0.52, 0.65],
    holdProgress: 0.59,
    fovDesktop: 42,
    fovPortrait: 58,
    cameraKeyframes: [
      [0.0, 0.72, -72.0],
      [3.1, 1.35, -76.2],
      [3.5, 1.25, -77.6],
      [0.0, 0.55, -89.2],
    ],
    lookTargetKeyframes: [
      [0.0, 0.35, -83.8],
      [0.0, 0.35, -84.2],
      [0.0, 0.35, -84.4],
      [0.0, 0.35, -96.0],
    ],
    signalAnchor: [0.0, 0.35, -84.2],
    caption: {
      headline: 'Designed for local processing.',
      subline: 'Extension, Mac Hub, local Qwen, and separate minimal event summaries.',
    },
    soundCueEnter: 'C09',
    interactiveId: 'core-inspect',
    lowQualityFallback: 'Accessible architectural layer diagram with factual Mac Hub topology.',
  },
  {
    id: 'scene-06',
    index: 6,
    title: 'The Living Book',
    interval: [0.65, 0.80],
    holdProgress: 0.725,
    fovDesktop: 41,
    fovPortrait: 60,
    cameraKeyframes: [
      [0.0, 0.6, -93.2],
      [-0.55, 0.95, -97.8],
      [0.0, 0.82, -99.6],
      [0.0, 0.65, -111.0],
    ],
    lookTargetKeyframes: [
      [0.0, 0.35, -105.5],
      [0.0, 0.35, -106.0],
      [0.0, 0.35, -106.0],
      [0.0, 0.35, -118.0],
    ],
    signalAnchor: [0.0, -1.12, -106.0],
    caption: {
      headline: 'From a moment to a new perspective.',
      subline: 'Share progress, not private conversations.',
    },
    soundCueEnter: 'C11',
    interactiveId: 'living-book',
    lowQualityFallback: 'Illustrated static data summary and accessible interactive story branch.',
  },
  {
    id: 'scene-07',
    index: 7,
    title: 'The Product Gallery',
    interval: [0.80, 0.92],
    holdProgress: 0.86,
    fovDesktop: 39,
    fovPortrait: 58,
    cameraKeyframes: [
      [0.0, 0.58, -115.2],
      [-0.45, 0.55, -118.6],
      [0.35, 0.42, -119.4],
      [0.0, 0.58, -130.5],
    ],
    lookTargetKeyframes: [
      [0.4, 0.05, -126.0],
      [0.45, 0.02, -126.0],
      [0.45, 0.0, -126.0],
      [0.0, 0.45, -137.0],
    ],
    signalAnchor: [0.0, 0.45, -128.5],
    caption: {
      headline: 'The idea, made tangible.',
      subline: 'Verified macOS captures paired with honest platform status.',
    },
    soundCueEnter: 'C14',
    interactiveId: 'gallery',
    lowQualityFallback: 'Accessible gallery selector for verified AURIS 2.0 application screenshots.',
  },
  {
    id: 'scene-08',
    index: 8,
    title: 'The Exit',
    interval: [0.92, 1.0],
    holdProgress: 0.975,
    fovDesktop: 42,
    fovPortrait: 64,
    cameraKeyframes: [
      [0.0, 0.58, -133.5],
      [0.0, 0.55, -136.6],
      [0.0, 0.48, -138.2],
      [0.0, 0.48, -138.6],
    ],
    lookTargetKeyframes: [
      [0.0, 0.1, -147.0],
      [0.0, -0.15, -147.5],
      [0.0, -0.25, -148.0],
      [0.0, -0.25, -148.0],
    ],
    signalAnchor: [0.0, 0.48, -148.0],
    caption: {
      headline: 'Now, see AURIS in action.',
      subline: 'Explore local downloads, technical proof, or judge presentation controls.',
    },
    soundCueEnter: 'C16',
    interactiveId: 'exit',
    lowQualityFallback: 'Composed resting AURIS emblem with direct links to Download, Details, and Present.',
  },
];
