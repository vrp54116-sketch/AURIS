import { browser } from 'wxt/browser';

// Stage 01 preparation skeleton only: responds to a ping so the build is
// smoke-testable. No pairing, token, scraping or analysis exists yet
// (Stage 06). It must not be described as connected or protective.
export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'auris:ping') {
      sendResponse({ type: 'auris:pong', stage: '01-prep', paired: false });
    }
    return false;
  });
});
