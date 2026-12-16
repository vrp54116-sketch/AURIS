import { AurisWordmark } from '@/components/AurisBrand';
import { GlassButton } from '@/components/liquid-glass';
import { RouteLink } from '@/router';

const LIBRARIES = [
  { name: 'React & React DOM', version: '19.3.1', license: 'MIT', role: 'UI application runtime' },
  { name: 'Three.js', version: '0.187.0', license: 'MIT', role: 'Single persistent WebGL observatory & physical glass rendering' },
  { name: 'GSAP (ScrollTrigger)', version: '3.15.1', license: 'Standard No-Charge License', role: 'Native scroll timeline binding & chapter transition easing' },
  { name: 'bilalgursen/liquid-glass', version: 'commit 7780238', license: 'MIT © 2026 Bilal Abdullah Gürşen', role: 'Verbatim WebGL2 Liquid Glass UI controls' },
  { name: '@ui-sdk/core & @ui-sdk/react', version: '0.1.0-beta.13', license: 'Apache-2.0', role: 'Accessible UI primitives backing Liquid Glass components' },
  { name: '@fontsource/cal-sans, geist, geist-mono', version: '5.3.1', license: 'SIL OFL-1.1', role: 'Locally bundled typography without remote font CDN requests' },
  { name: 'Blender procedural pipeline', version: '5.3.0', license: 'Original project assets', role: 'Authored local .glb observatory arcs, lens rig, and hardware chassis' },
];

export function CreditsRoute() {
  return (
    <div className="min-h-dvh bg-[#08090B] text-[#F4F4F5]">
      <header className="border-b border-white/10 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 max-w-5xl mx-auto">
        <RouteLink to="/" ariaLabel="AURIS Home">
          <AurisWordmark />
        </RouteLink>
        <nav aria-label="Secondary navigation" className="flex flex-wrap items-center gap-2">
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/">Observatory</RouteLink>
          </GlassButton>
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/details">Details</RouteLink>
          </GlassButton>
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/download">Download</RouteLink>
          </GlassButton>
        </nav>
      </header>

      <main id="main-content" className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10 break-words">
        <section className="space-y-3 max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#4E8FF7]">
            Licenses, Provenance &amp; Non-Endorsement
          </p>
          <h1 className="font-display text-3xl sm:text-5xl tracking-[-0.02em]">
            Credits &amp; Attributions
          </h1>
          <p className="text-sm text-[#A8B0BD]">
            This website is an independent AURIS presentation. Reference studios studied during art-direction research (igloo.inc, lusion.co, immersive-g.com, mooders.net, apple.com, liquidglass.onemorethink.dev) are cited solely as inspiration benchmarks; no endorsement, award association, or shared proprietary code/assets are implied.
          </p>
        </section>

        <section className="rounded-2xl border border-white/12 bg-[#11141B] overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-white/10 font-mono text-[11px] uppercase text-[#A8B0BD]">
              <tr>
                <th className="p-4">Component / Tool</th>
                <th className="p-4">Version</th>
                <th className="p-4">License</th>
                <th className="p-4">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {LIBRARIES.map((lib) => (
                <tr key={lib.name}>
                  <td className="p-4 font-medium text-[#F4F4F5]">{lib.name}</td>
                  <td className="p-4 font-mono text-xs text-[#AECFFF]">{lib.version}</td>
                  <td className="p-4 text-[#A8B0BD]">{lib.license}</td>
                  <td className="p-4 text-[#A8B0BD]">{lib.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#11141B] p-5 text-xs text-[#A8B0BD] space-y-2">
          <p className="font-medium text-[#F4F4F5]">Local Model &amp; Competition Disclosures</p>
          <p>
            No GGUF model weights are bundled in or redistributed by this website. AI-assisted software development provenance is documented transparently; Techfest SparkX competition eligibility remains pending official organiser clarification.
          </p>
        </section>
      </main>
    </div>
  );
}
