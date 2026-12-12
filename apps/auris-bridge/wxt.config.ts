import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'AURIS Bridge',
    description: 'Pair desktop Chrome with your local AURIS student account.',
    key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwrLYNqAtqx+U0U/CZ4wdXf6nbmtgFsGW2T1qx5tVjOU0UfVPN2rPoXWU4JjaLIeu37REqrfIx8GUeX4r6RGw/n6vYhFjsa/7DXsPsF/6qEgFl20408lwBj7Ymr52yTN6qVdFbrlmXnabR7GbPMVdF2iyh59T0hZmlswUNrU27zkLfOdt++7AwfsXt82iDShZNSJKrmj+DR6CSCv7uoPGIMBx0Zr/vhFDHjiX+wgBc0Ip6hLE0J7Ka6VIEcZlBC0SC/81/cvmjocVwqU7a4kwkOz97dgGeFdrqQohqoiab1wUV3bPlckEbHEtPo6rs1bG+aGb1YjFxNJH3rbeLNg3rQIDAQAB',
    permissions: ['storage', 'alarms'],
    optional_host_permissions: ['https://discord.com/*'],
    content_security_policy: {
      extension_pages: "default-src 'self'; object-src 'none'; connect-src http://127.0.0.1:48731",
    },
  },
});
