export const lab = 'http://127.0.0.1:5174/chat-lab/';
export const access = { origins: ['http://127.0.0.1/*'] };
const candidates = new Map([
  ['https://web.whatsapp.com', 'WhatsApp'],
  ['https://discord.com', 'Discord'],
  ['https://www.instagram.com', 'Instagram'],
  ['https://web.telegram.org', 'Telegram'],
  ['https://www.messenger.com', 'Messenger'],
  ['https://www.reddit.com', 'Reddit'],
  ['https://mail.google.com', 'Gmail'],
  ['https://chat.google.com', 'Google Chat'],
]);

export function detect(url?: string) {
  if (!url) return 'Current website unavailable';
  if (url === lab) return 'Chat Lab detected · Synthetic adapter available';
  const name = candidates.get(new URL(url).origin);
  return name ? name + ' detected · No verified adapter' : 'Unsupported website';
}

export const sites = {
  whatsapp: {
    name: 'WhatsApp Web',
    origin: 'https://web.whatsapp.com',
    path: /^\/$/,
    selector: '#main footer [contenteditable="true"][role="textbox"][data-lexical-editor="true"]',
  },
  discord: {
    name: 'Discord Web',
    origin: 'https://discord.com',
    path: /^\/channels\/(?:@me|\d+)\/\d+\/?$/,
    selector: 'main form [role="textbox"][contenteditable="true"][data-slate-editor="true"]',
  },
  instagram: {
    name: 'Instagram Direct',
    origin: 'https://www.instagram.com',
    path: /^\/direct\/t\/\d+\/?$/,
    selector:
      'main :is(textarea,[contenteditable="true"][role="textbox"][data-lexical-editor="true"]):is([aria-label="Message" i],[placeholder="Message..." i])',
  },
};
export type Site = keyof typeof sites;
export const ids = Object.keys(sites) as Site[];
export const grant = (id: Site) => ({ origins: [sites[id].origin + '/*'] });
export function identify(url?: string) {
  if (!url) return;
  const origin = new URL(url).origin;
  return ids.find((id) => sites[id].origin === origin);
}
