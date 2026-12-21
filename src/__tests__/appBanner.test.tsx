import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BANNER_KEY } from '@/lib/appPromo';

let pathname = '/spoergsmaal/parforhold/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

import { AppBanner } from '@/components/site/AppBanner';

function device(ua: string, touch = 0) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true });
}

function umami() {
  const track = vi.fn();
  (window as unknown as { umami: { track: typeof track } }).umami = { track };
  return track;
}

describe('AppBanner', () => {
  beforeEach(() => { window.localStorage.clear(); pathname = '/spoergsmaal/parforhold/'; });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); delete (window as { umami?: unknown }).umami; });

  it('sends app_banner_vist when shown and app_butik_klik for the Google Play link (event contract)', () => {
    const track = umami();
    device('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5);
    render(<AppBanner />);
    expect(track).toHaveBeenCalledWith('app_banner_vist', expect.objectContaining({ placering: 'banner' }));
    fireEvent.click(screen.getByRole('link', { name: 'Hent i Google Play' }));
    expect(track).toHaveBeenCalledWith('app_butik_klik', expect.objectContaining({ butik: 'android', placering: 'banner' }));
    expect(track.mock.calls.map((c) => c[0])).toEqual(['app_banner_vist', 'app_butik_klik']);
  });
  it('sends no events when it is not shown, and no store click from desktop', () => {
    const track = umami();
    device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5);
    render(<AppBanner />).unmount();
    expect(track).not.toHaveBeenCalled();
    device('Mozilla/5.0 (X11; Linux x86_64)');
    render(<AppBanner />);
    fireEvent.click(document.querySelector('a[href="/app/?ref=banner"]')!);
    expect(track.mock.calls.map((c) => c[0])).toEqual(['app_banner_vist']);
  });

  it('renders nothing on the server, so the page cannot shift', () => {
    expect(renderToString(<AppBanner />)).toBe('');
  });
  it('goes straight to Google Play on Android, with the banner campaign', () => {
    device('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5);
    render(<AppBanner />);
    const link = screen.getByRole('link', { name: 'Hent i Google Play' });
    expect(link.getAttribute('href')).toContain('utm_campaign%3Dbanner');
  });
  it('shows the app name and one line of text that link to /app/, and on desktop both official badges', () => {
    device('Mozilla/5.0 (X11; Linux x86_64)');
    render(<AppBanner />);
    const about = document.querySelector('a[href="/app/?ref=banner"]')!;
    expect(about.textContent).toContain('Snakkespil');
    expect(about.textContent).toContain('Gratis app, også uden internet');
    expect(screen.getByRole('link', { name: 'Hent i App Store' }).getAttribute('href')).toContain('ct=banner');
    expect(screen.getByRole('link', { name: 'Hent i Google Play' }).getAttribute('href')).toContain('utm_campaign%3Dbanner');
    // one row: the name and the line never wrap
    for (const line of about.querySelectorAll('span.block')) expect(line.className).toContain('whitespace-nowrap');
  });
  it('shows only the Google Play badge on Android, with a close button of at least 44 px', () => {
    device('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5);
    render(<AppBanner />);
    expect(screen.queryByRole('link', { name: 'Hent i App Store' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Luk' }).className).toContain('size-11');
  });
  it('stays away on iPhone (Safari has its own banner), on /app/ and after it was closed', () => {
    device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5);
    const ios = render(<AppBanner />);
    expect(ios.container.innerHTML).toBe('');
    ios.unmount();

    device('Mozilla/5.0 (X11; Linux x86_64)');
    pathname = '/app/';
    const onApp = render(<AppBanner />);
    expect(onApp.container.innerHTML).toBe('');
    onApp.unmount();
  });
  it('remembers the close for 30 days', () => {
    device('Mozilla/5.0 (X11; Linux x86_64)');
    const first = render(<AppBanner />);
    fireEvent.click(screen.getByRole('button', { name: 'Luk' }));
    expect(first.container.innerHTML).toBe('');
    expect(window.localStorage.getItem(BANNER_KEY)).not.toBeNull();
    first.unmount();
    const again = render(<AppBanner />);
    expect(again.container.innerHTML).toBe('');
  });
});

describe('AppBanner in the app build', () => {
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.resetModules(); });

  it('renders nothing on the client either, even on a device that would get it', async () => {
    vi.stubEnv('APP_BUILD', '1');
    vi.resetModules();
    device('Mozilla/5.0 (X11; Linux x86_64)');
    const { AppBanner: AppBuildBanner } = await import('@/components/site/AppBanner');
    const { container } = render(<AppBuildBanner />);
    expect(container.innerHTML).toBe('');
  });
});
