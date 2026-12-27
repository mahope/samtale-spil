import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeviceStoreButtons, detectStoreDevice } from '@/components/site/DeviceStoreButtons';
import { STORE_TEXTS_DA } from '@/components/site/StoreButtons';
import { storeUrl } from '@/config/stores';
import { APP_STORE_LINKS, STORES_LIVE } from '@/config/site';

const links = {
  ios: 'https://apps.apple.com/dk/app/id6825365746',
  android: 'https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil',
};
const props = { texts: STORE_TEXTS_DA, tone: 'papir' as const, links, placement: 'footer' as const };
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); delete (window as { umami?: unknown }).umami; });

describe('store devices', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18.0 Safari/605.1.15', 5, 'ios'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5, 'android'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 0, 'desktop'],
    ['unknown', 0, 'desktop'],
  ])('detects %s', (ua, touch, expected) => {
    expect(detectStoreDevice(ua, touch)).toBe(expected);
  });
  it.each(['ios', 'android', 'desktop'])('renders the right store buttons for %s', (device) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(device === 'ios' ? 'iPhone' : device === 'android' ? 'Android' : 'Desktop');
    render(<DeviceStoreButtons {...props} />);
    expect(screen.queryByRole('link', { name: 'Hent i App Store' }) !== null).toBe(device !== 'android');
    expect(screen.queryByRole('link', { name: 'Hent i Google Play' }) !== null).toBe(device !== 'ios');
  });
  it('shows the official badge files with the badge text as alt text, at the same height', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Desktop');
    render(<DeviceStoreButtons {...props} />);
    const ios = screen.getByRole('img', { name: 'Hent i App Store' });
    const play = screen.getByRole('img', { name: 'Hent i Google Play' });
    expect(ios.getAttribute('src')).toBe('/badges/app-store-da.svg');
    expect(play.getAttribute('src')).toBe('/badges/google-play-da.png');
    expect(ios.getAttribute('height')).toBe(play.getAttribute('height'));
    expect(Number(ios.getAttribute('height'))).toBeGreaterThanOrEqual(40);
  });
  it.each([
    ['Android', 'Har du iPhone? Hent i App Store', 'ios'],
    ['iPhone', 'Har du Android? Hent i Google Play', 'android'],
  ])('on %s adds a small text link to the other store', (ua, text, store) => {
    const track = vi.fn();
    (window as unknown as { umami: { track: typeof track } }).umami = { track };
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
    render(<DeviceStoreButtons {...props} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    fireEvent.click(screen.getByRole('link', { name: text }));
    expect(track).toHaveBeenCalledWith('app_butik_klik', expect.objectContaining({ butik: store, placering: 'footer' }));
  });
  it('renders both live links on the server, with the campaign', () => {
    const html = renderToString(<DeviceStoreButtons {...props} />);
    expect(html).toContain('ct=footer');
    expect(html).toContain('referrer=utm_source%3Dsnakkespil.dk%26utm_medium%3Dweb%26utm_campaign%3Dfooter');
    expect(html).not.toContain('Kommer snart');
  });
  it('renders nothing when neither store has a link', () => {
    const { container } = render(<DeviceStoreButtons {...props} links={{ ios: null, android: null }} />);
    expect(container.innerHTML).toBe('');
  });
  it('tracks a click with the store and the placement', () => {
    const track = vi.fn();
    (window as unknown as { umami: { track: typeof track } }).umami = { track };
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Desktop');
    render(<DeviceStoreButtons {...props} placement="app-side" />);
    fireEvent.click(screen.getByRole('link', { name: 'Hent i Google Play' }));
    expect(track).toHaveBeenCalledWith('app_butik_klik', expect.objectContaining({ butik: 'android', placering: 'app-side' }));
    fireEvent.click(screen.getByRole('link', { name: 'Hent i App Store' }));
    expect(track).toHaveBeenCalledWith('app_butik_klik', expect.objectContaining({ butik: 'ios', placering: 'app-side' }));
  });
  it('omits promotions from APP_BUILD=1', async () => {
    vi.stubEnv('APP_BUILD', '1');
    vi.resetModules();
    const { StoreButtons } = await import('@/components/site/StoreButtons');
    expect(renderToString(<StoreButtons placement="footer" />)).toBe('');
  });
});

describe('storeUrl', () => {
  it('adds ct to the App Store link and no pt while there is no provider token', () => {
    const url = new URL(storeUrl(links.ios, 'ios', 'quiz'));
    expect(url.searchParams.get('ct')).toBe('quiz');
    expect(url.searchParams.has('pt')).toBe(false);
    expect(url.pathname).toBe('/dk/app/id6825365746');
  });
  it('adds a Play referrer with UTM values, encoded once', () => {
    const url = storeUrl(links.android, 'android', '36', 'goodtalkcards.com');
    expect(url).toContain('id=dk.mahoje.snakkespil');
    expect(url).toContain('referrer=utm_source%3Dgoodtalkcards.com%26utm_medium%3Dweb%26utm_campaign%3D36');
    expect(new URL(url).searchParams.get('referrer')).toBe('utm_source=goodtalkcards.com&utm_medium=web&utm_campaign=36');
  });
});

describe('store flags', () => {
  it('has both stores live, pointing at the current Play package', () => {
    expect(STORES_LIVE).toEqual({ ios: true, android: true });
    expect(APP_STORE_LINKS.ios).toContain('id6825365746');
    expect(APP_STORE_LINKS.android).toContain('id=dk.mahoje.snakkespil');
  });
});
