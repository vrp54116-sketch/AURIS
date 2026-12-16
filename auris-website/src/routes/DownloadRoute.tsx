import { useState } from 'react';
import { soundEngine } from '@/audio/SoundEngine';
import { AurisWordmark } from '@/components/AurisBrand';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import releasesData from '@/data/releases.json';
import { RouteLink } from '@/router';

export interface ReleaseArtifact {
  id: string;
  platform: string;
  displayName: string;
  fileName: string;
  version: string;
  architecture: string;
  byteSize: number;
  sha256: string;
  publishedAt: string;
  status: 'verified_local_pending_host' | 'built_runtime_unverified' | 'verified_public';
  downloadUrl: string | null;
  signingStatus: string;
  requirements: string[];
  releaseNotes: string;
  evidenceReference: string;
}

const RELEASES = releasesData as ReleaseArtifact[];

function formatBytes(bytes: number): string {
  const mib = bytes / (1024 * 1024);
  if (mib >= 1) return `${bytes.toLocaleString('en-US')} B (${mib.toFixed(1)} MiB)`;
  return `${bytes.toLocaleString('en-US')} B (${(bytes / 1024).toFixed(1)} KiB)`;
}

function resolveDownloadUrl(item: ReleaseArtifact): { href: string | null; mode: 'public' | 'local' | 'pending' } {
  const localBase = import.meta.env.VITE_LOCAL_RELEASE_BASE_URL as string | undefined;
  if (localBase && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(localBase)) {
    return { href: `${localBase.replace(/\/+$/, '')}/${item.fileName}`, mode: 'local' };
  }
  if (item.downloadUrl && /^https:\/\//i.test(item.downloadUrl)) {
    return { href: item.downloadUrl, mode: 'public' };
  }
  return { href: null, mode: 'pending' };
}

export function DownloadRoute() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyChecksum = async (id: string, sha256: string) => {
    try {
      await navigator.clipboard?.writeText(sha256);
      setCopiedId(id);
      soundEngine.playCue('C15', 100);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      setCopiedId(null);
    }
  };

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
            <RouteLink to="/present">Judge Mode</RouteLink>
          </GlassButton>
          <GlassButton material="tinted" size="sm" className="bg-[#15171C] text-[#F4F4F5]" asChild>
            <RouteLink to="/details">Details</RouteLink>
          </GlassButton>
        </nav>
      </header>

      <main id="main-content" className="max-w-6xl mx-auto px-6 py-12 space-y-10">
        <section className="space-y-3 max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#4E8FF7]">
            AURIS 2.0 Signature · Independent Release Centre
          </p>
          <h1 className="font-display text-3xl sm:text-5xl tracking-[-0.02em]">
            Installers &amp; Verification Manifest
          </h1>
          <p className="text-sm sm:text-base text-[#A8B0BD]">
            Every checksum, signing boundary, and runtime status below comes directly from the verified AURIS 2.0 Signature build record. Binaries are hosted outside the website repository; public HTTPS download links activate only once owner-hosted release URLs are published.
          </p>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          {RELEASES.map((item) => {
            const target = resolveDownloadUrl(item);
            const isAndroidUnverified = item.status === 'built_runtime_unverified';
            return (
              <GlassCard
                key={item.id}
                material="tinted"
                className="bg-[#11141B] border border-white/12 rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0 overflow-hidden"
              >
                <div className="space-y-4 min-w-0">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] uppercase tracking-wider text-[#4E8FF7]">
                        {item.platform}
                      </p>
                      <h2 className="font-display text-2xl mt-1">{item.displayName}</h2>
                    </div>
                    <span
                      className={`font-mono text-[10px] uppercase px-2.5 py-1 rounded-full border shrink-0 ${
                        isAndroidUnverified
                          ? 'border-[#F2C27B]/40 text-[#F2C27B] bg-[#F2C27B]/10'
                          : 'border-[#4FD6A0]/35 text-[#4FD6A0] bg-[#4FD6A0]/10'
                      }`}
                    >
                      {isAndroidUnverified ? 'Runtime Unverified' : 'Local Build Verified'}
                    </span>
                  </div>

                  <dl className="text-xs space-y-1.5 font-mono text-[#A8B0BD] border-y border-white/10 py-3">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7C7D85] shrink-0">File</dt>
                      <dd className="text-[#F4F4F5] text-right break-all min-w-0">{item.fileName}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7C7D85] shrink-0">Version</dt>
                      <dd className="text-right break-words min-w-0">{item.version}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7C7D85] shrink-0">Arch</dt>
                      <dd className="text-right break-all min-w-0">{item.architecture}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7C7D85] shrink-0">Size</dt>
                      <dd className="text-right break-words min-w-0">{formatBytes(item.byteSize)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#7C7D85] shrink-0">Built</dt>
                      <dd className="text-right">{item.publishedAt.slice(0, 10)}</dd>
                    </div>
                  </dl>

                  <div className="space-y-1.5">
                    <p className="font-mono text-[11px] text-[#AECFFF]">SHA-256</p>
                    <p className="font-mono text-[11px] text-[#A8B0BD] break-all bg-[#08090B] rounded-xl p-2.5 border border-white/10">
                      {item.sha256}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#A8B0BD]">
                    <p className="font-medium text-[#F4F4F5]">Signing &amp; Trust</p>
                    <p>{item.signingStatus}</p>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#A8B0BD]">
                    <p className="font-medium text-[#F4F4F5]">Requirements &amp; Setup</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {item.requirements.map((req) => (
                        <li key={req}>{req}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  {target.href ? (
                    <GlassButton
                      material="tinted"
                      size="md"
                      className="bg-[#1B5BCC] text-white w-full justify-center"
                      asChild
                    >
                      <a
                        href={target.href}
                        download={item.fileName}
                        onClick={() => soundEngine.playCue('C15', 100)}
                      >
                        {target.mode === 'local'
                          ? `Download ${item.fileName} (Local Rehearsal)`
                          : `Download ${item.fileName}`}
                      </a>
                    </GlassButton>
                  ) : (
                    <GlassButton
                      material="tinted"
                      size="md"
                      disabled
                      className="bg-[#1B1F27] text-[#7C7D85] w-full justify-center"
                    >
                      {isAndroidUnverified
                        ? 'APK pending device & host'
                        : 'Public host link pending'}
                    </GlassButton>
                  )}

                  <GlassButton
                    material="tinted"
                    size="sm"
                    className="bg-[#15171C] text-[#AECFFF] w-full justify-center"
                    onClick={() => void copyChecksum(item.id, item.sha256)}
                  >
                    {copiedId === item.id ? 'SHA-256 Copied' : 'Copy SHA-256 Checksum'}
                  </GlassButton>

                  <p className="font-mono text-[10px] text-[#7C7D85]">
                    Evidence: {item.evidenceReference}
                  </p>
                </div>
              </GlassCard>
            );
          })}
        </section>

        <section className="rounded-2xl border border-white/12 bg-[#11141B] p-6 space-y-3 text-sm text-[#A8B0BD]">
          <h2 className="font-display text-xl text-[#F4F4F5]">Installation &amp; Dependency Notes</h2>
          <p>
            <strong className="text-[#F4F4F5]">macOS Local AI Prerequisite:</strong> AURIS does not redistribute Ollama or GGUF weights. Install Ollama separately on your Mac and register the local model as <code className="font-mono text-[#AECFFF]">auris-qwen</code> before testing live AI features. First launch requires Control-click → Open because the DMG is ad-hoc signed and not Apple notarised.
          </p>
          <p>
            <strong className="text-[#F4F4F5]">Android Mac Hub Dependency:</strong> The Android app is a same-LAN companion over TLS-pinned HTTPS (<code className="font-mono text-[#AECFFF]">48732</code>). It does not run local Qwen on-device and performs zero native chat interception; it requires the Mac app running on the same Wi-Fi network.
          </p>
        </section>
      </main>
    </div>
  );
}
