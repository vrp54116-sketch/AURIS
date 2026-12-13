import tailwindcss from '@tailwindcss/vite';
import { ids, grant } from './platforms';
import { defineConfig } from 'wxt';

export default defineConfig({
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'AURIS Bridge',
    description: 'Pair desktop Chrome with your local AURIS student account.',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    action: {
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
    key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwrLYNqAtqx+U0U/CZ4wdXf6nbmtgFsGW2T1qx5tVjOU0UfVPN2rPoXWU4JjaLIeu37REqrfIx8GUeX4r6RGw/n6vYhFjsa/7DXsPsF/6qEgFl20408lwBj7Ymr52yTN6qVdFbrlmXnabR7GbPMVdF2iyh59T0hZmlswUNrU27zkLfOdt++7AwfsXt82iDShZNSJKrmj+DR6CSCv7uoPGIMBx0Zr/vhFDHjiX+wgBc0Ip6hLE0J7Ka6VIEcZlBC0SC/81/cvmjocVwqU7a4kwkOz97dgGeFdrqQohqoiab1wUV3bPlckEbHEtPo6rs1bG+aGb1YjFxNJH3rbeLNg3rQIDAQAB',
    permissions: ['storage', 'alarms', 'activeTab', 'scripting'],
    optional_host_permissions: ['http://127.0.0.1/*', ...ids.flatMap((id) => grant(id).origins)],
    web_accessible_resources: [{ resources: ['glass.html'], matches: ['http://127.0.0.1/*'] }],
    content_security_policy: {
      extension_pages:
        "default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; connect-src http://127.0.0.1:48731",
    },
  },
});
