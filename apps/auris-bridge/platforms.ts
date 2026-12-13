// Only the synthetic adapter has a script. Candidate origins are matched
// locally on explicit popup request. No tab URLs go to storage or the Hub.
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
