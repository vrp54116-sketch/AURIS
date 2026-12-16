import { AurisWordmark } from '@/components/AurisBrand';
import { GlassButton } from '@/components/liquid-glass';
import { PLATFORM_MATRIX, PRODUCT_CLAIMS } from '@/data/claims';
import { RouteLink } from '@/router';

export function DetailsRoute() {
  return (
    <div className="min-h-dvh bg-[#08090B] text-[#F4F4F5]">
      <header className="border-b border-white/10 px-6 py-4 flex items-center justify-between gap-3 max-w-6xl mx-auto">
        <RouteLink to="/" ariaLabel="AURIS Home">
          <AurisWordmark />
        </RouteLink>
        <nav aria-label="Secondary navigation" className="flex items-center gap-2 flex-wrap">
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/">Observatory</RouteLink>
          </GlassButton>
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/download">Download</RouteLink>
          </GlassButton>
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/credits">Credits</RouteLink>
          </GlassButton>
        </nav>
      </header>

      <main id="main-content" className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        <section className="space-y-3 max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#4E8FF7]">
            Architecture, Privacy &amp; Honest Verification Status
          </p>
          <h1 className="font-display text-3xl sm:text-5xl tracking-[-0.02em]">
            How AURIS is Built
          </h1>
          <p className="text-sm sm:text-base text-[#A8B0BD]">
            AURIS separates local draft assistance from persistent activity logs, keeps raw messages out of long-term storage, and clearly distinguishes verified local builds from experimental adapters and unverified mobile hardware.
          </p>
        </section>

        <section aria-labelledby="arch-heading" className="space-y-4">
          <h2 id="arch-heading" className="font-display text-2xl">Local Processing Topology</h2>
          <div className="rounded-2xl border border-white/12 bg-[#11141B] p-6 grid gap-4 md:grid-cols-4 text-xs">
            <div className="space-y-1 border-l-2 border-[#4E8FF7] pl-3">
              <p className="font-mono text-[#AECFFF]">01 · Interface / Bridge</p>
              <p className="text-sm font-medium text-[#F4F4F5]">Desktop App &amp; Chrome MV3</p>
              <p className="text-[#A8B0BD]">Explicit user checks or paused drafts on permitted sites. No background keylogging or native chat hooks.</p>
            </div>
            <div className="space-y-1 border-l-2 border-[#3291FF] pl-3">
              <p className="font-mono text-[#AECFFF]">02 · Mac Hub (Loopback)</p>
              <p className="text-sm font-medium text-[#F4F4F5]">FastAPI + SQLite</p>
              <p className="text-[#A8B0BD]">Handles local student/guardian accounts, consent states, and session validation without cloud sync.</p>
            </div>
            <div className="space-y-1 border-l-2 border-[#AECFFF] pl-3">
              <p className="font-mono text-[#AECFFF]">03 · Local Inference</p>
              <p className="text-sm font-medium text-[#F4F4F5]">Ollama · auris-qwen</p>
              <p className="text-[#A8B0BD]">Transient local classification, constructive rewrite, and story generation. Analysed text is discarded after the request.</p>
            </div>
            <div className="space-y-1 border-l-2 border-[#4FD6A0] pl-3">
              <p className="font-mono text-[#4FD6A0]">04 · Aggregate Split</p>
              <p className="text-sm font-medium text-[#F4F4F5]">Insights &amp; Family Space</p>
              <p className="text-[#A8B0BD]">Stores coarse event category/outcome counts for 30 days with &lt;5 complementary suppression and zero transcripts.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="platform-heading" className="space-y-4">
          <h2 id="platform-heading" className="font-display text-2xl">Platform &amp; Adapter Limitations</h2>
          <div className="overflow-x-auto rounded-2xl border border-white/12 bg-[#11141B]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 font-mono text-[11px] uppercase text-[#A8B0BD]">
                <tr>
                  <th className="p-4">Surface</th>
                  <th className="p-4">Tier</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Verified Scope &amp; Limits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {PLATFORM_MATRIX.map((row) => (
                  <tr key={row.surface}>
                    <td className="p-4 font-medium text-[#F4F4F5]">{row.surface}</td>
                    <td className="p-4 font-mono text-xs text-[#A8B0BD]">{row.tier}</td>
                    <td className="p-4">
                      <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded-full bg-white/10 text-[#AECFFF]">
                        {row.status}
                      </span>
                    </td>
                    <td className="p-4 text-[#A8B0BD]">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="claims-heading" className="space-y-4">
          <h2 id="claims-heading" className="font-display text-2xl">Evidence &amp; Claims Ledger</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {PRODUCT_CLAIMS.map((c) => (
              <article key={c.id} className="rounded-xl border border-white/10 bg-[#11141B] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-[#F4F4F5]">{c.claim}</h3>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/10 text-[#AECFFF] shrink-0">
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-[#A8B0BD]">{c.publicCopy}</p>
                <p className="font-mono text-[10px] text-[#7C7D85]">
                  Checked {c.checkedAt} · {c.evidence}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
