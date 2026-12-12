export type Role = 'student' | 'parent';
export type Grade = '6' | '7' | '8';
type Credentials = { username: string; password: string };
type Registration = Credentials & { consent: true } & (
    { role: 'student'; grade: Grade } | { role: 'parent' }
  );
export type Summary = { period: string; categories: { label: string; count: number }[] };
export type Story = { title: string; text: string; choices: string[] };
export interface Services {
  signIn(input: Credentials): Promise<Role>;
  register(input: Registration): Promise<Role>;
  linkFamily(code: string): Promise<void>;
  createInvite(): Promise<string>;
  rewrite(draft: string): Promise<string>;
  stories(): Promise<Story[]>;
  generate(topic: string): Promise<Story>;
  insights(): Promise<Summary>;
  family(): Promise<Summary[]>;
  exportBridge(): Promise<void>;
  pairBridge(): Promise<void>;
  protection(): Promise<{ heartbeat: string | null; sites: string[] }>;
}
// No adapter exists yet. Never infer a session from the URL or local preferences.
export const services: Services | null = null;

export async function inspectDisplay() {
  await document.fonts.ready;
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return {
    webgl: gl ? 'Available' : 'Fallback',
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Reduced' : 'Standard',
    fonts: document.fonts.check('16px Geist') ? 'Ready' : 'Unavailable',
  };
}
