import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  WhatsappIcon, DiscordIcon, InstagramIcon, TelegramIcon,
  MessengerIcon, RedditIcon, Mail01Icon, Chatting01Icon,
} from '@hugeicons/core-free-icons';
import { isPhoneRuntime } from './phone';

const icons = {
  WhatsApp: WhatsappIcon, Discord: DiscordIcon, Instagram: InstagramIcon,
  Telegram: TelegramIcon, Messenger: MessengerIcon, Reddit: RedditIcon,
  Gmail: Mail01Icon, 'Google Chat': Chatting01Icon,
};

export function Platforms() {
  const [installed, setInstalled] = useState<string[] | null>();
  useEffect(() => {
    if (!isTauri()) return;
    let live = true;
    invoke<string[]>('installed_platforms')
      .then(list => { if (live) setInstalled(list); })
      .catch(() => { if (live) setInstalled(null); });
    return () => { live = false; };
  }, []);
  return (
    <article>
      <h2>Apps on this device</h2>
      <p>Only installation is checked. These apps have no native protection or verified website adapter.
        {isPhoneRuntime() ? ' Share selected text manually.' : ' Use the Chrome popup to identify a website.'}</p>
      <dl className="auris-support-list">
        {Object.entries(icons).map(([name, icon]) => (
          <div key={name}>
            <dt><HugeiconsIcon icon={icon} size={18} aria-hidden /> {name}</dt>
            <dd>{!isTauri() || installed === null ? 'Discovery unavailable' :
              !installed ? 'Checking…' : installed.includes(name) ? 'Installed · Unsupported' : 'Not detected'}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
