// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { createRoot } from 'react-dom/client';
import App from './App.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Stage 01 shell', () => {
  it('renders honest prep labelling and no fake features', async () => {
    const el = document.createElement('div');
    const root = createRoot(el);
    await act(async () => {
      root.render(<App />);
    });
    expect(el.textContent).toContain('Stage 01 preparation');
    expect(el.textContent).toContain('Competition implementation awaits organiser clarification');
  });
});
