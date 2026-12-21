import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BANNER_KEY,
  NUDGE_AFTER_CARDS,
  NUDGE_COUNT_KEY,
  NUDGE_EVENT,
  NUDGE_KEY,
  NUDGE_PAUSE_MS,
  cardTurned,
  isPaused,
  registerCardTurn,
} from '@/lib/appPromo';
import { AppNudge } from '@/components/site/AppNudge';
import { AppPromo } from '@/components/site/AppPromo';

vi.mock('next/navigation', () => ({ usePathname: () => '/spoergsmaal/parforhold/' }));

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

const DAY = 24 * 60 * 60 * 1000;

describe('registerCardTurn (the box after 10 cards)', () => {
  it('fires on the tenth card of a session, once', () => {
    const session = memory();
    const local = memory();
    const results = Array.from({ length: 12 }, () => registerCardTurn(1_000, session, local));
    expect(results.findIndex(Boolean)).toBe(9); // the tenth card, written out so a changed constant fails this test
    expect(results.filter(Boolean)).toHaveLength(1);
  });
  it('does not fire before ten cards', () => {
    const session = memory();
    for (let i = 0; i < NUDGE_AFTER_CARDS - 1; i++) expect(registerCardTurn(1_000, session, memory())).toBe(false);
    expect(session.getItem(NUDGE_COUNT_KEY)).toBe(String(NUDGE_AFTER_CARDS - 1));
  });
  it('stays quiet for 7 days after it was shown, then returns', () => {
    const local = memory();
    const run = (now: number) => {
      const session = memory(); // a new session each time
      return Array.from({ length: NUDGE_AFTER_CARDS }, () => registerCardTurn(now, session, local)).some(Boolean);
    };
    expect(run(10 * DAY)).toBe(true);
    expect(run(10 * DAY + 6 * DAY)).toBe(false);
    expect(run(10 * DAY + NUDGE_PAUSE_MS + 1)).toBe(true);
  });
  it('survives storage that throws', () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(() => registerCardTurn(1, broken, broken)).not.toThrow();
  });
  it('isPaused only holds for a valid, recent timestamp', () => {
    const local = memory();
    expect(isPaused(BANNER_KEY, DAY, 5 * DAY, local)).toBe(false);
    local.setItem(BANNER_KEY, String(4.5 * DAY));
    expect(isPaused(BANNER_KEY, DAY, 5 * DAY, local)).toBe(true);
    expect(isPaused(BANNER_KEY, DAY, 7 * DAY, local)).toBe(false);
    local.setItem(BANNER_KEY, 'junk');
    expect(isPaused(BANNER_KEY, DAY, 5 * DAY, local)).toBe(false);
  });
});

describe('AppNudge', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.resetModules(); });

  it('shows nothing until the tenth card, then a closable box that is not shown again within 7 days', () => {
    const track = vi.fn();
    (window as unknown as { umami: { track: typeof track } }).umami = { track };
    render(<AppNudge />);
    for (let i = 0; i < 9; i++) act(() => cardTurned());
    expect(screen.queryByText('Få kortene i appen')).toBeNull();
    expect(track).not.toHaveBeenCalled();
    act(() => cardTurned());
    expect(screen.getByText('Få kortene i appen')).not.toBeNull();
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('app_skub_vist', expect.anything());
    expect(screen.getByRole('link', { name: 'Hent i App Store' }).getAttribute('href')).toContain('ct=efter-10-kort');

    fireEvent.click(screen.getByRole('button', { name: 'Luk' }));
    expect(screen.queryByText('Få kortene i appen')).toBeNull();
    expect(window.localStorage.getItem(NUDGE_KEY)).not.toBeNull();

    // a new session within 7 days: ten more cards, still nothing
    window.sessionStorage.clear();
    for (let i = 0; i < NUDGE_AFTER_CARDS + 2; i++) act(() => cardTurned());
    expect(screen.queryByText('Få kortene i appen')).toBeNull();
    expect(track).toHaveBeenCalledTimes(1);
    delete (window as { umami?: unknown }).umami;
  });

  it('is not rendered in the app build, and the event does nothing there', async () => {
    vi.stubEnv('APP_BUILD', '1');
    vi.resetModules();
    const { AppNudge: AppBuildNudge } = await import('@/components/site/AppNudge');
    const { AppBanner } = await import('@/components/site/AppBanner');
    render(<AppBuildNudge />);
    act(() => { window.dispatchEvent(new Event(NUDGE_EVENT)); });
    expect(screen.queryByText('Få kortene i appen')).toBeNull();
    expect(renderToString(<AppBanner />)).toBe('');
  });
});

describe('AppPromo', () => {
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.resetModules(); });

  it('renders the box with store links for its placement', () => {
    render(<AppPromo placement="quiz" />);
    expect(screen.getByRole('link', { name: 'Hent i App Store' }).getAttribute('href')).toContain('ct=quiz');
    expect(screen.getByRole('link', { name: 'Læs om appen' }).getAttribute('href')).toMatch(/^\/app\/?$/);
  });
  it('renders nothing in the app build', async () => {
    vi.stubEnv('APP_BUILD', '1');
    vi.resetModules();
    const { AppPromo: AppBuildPromo } = await import('@/components/site/AppPromo');
    expect(renderToString(<AppBuildPromo placement="36" />)).toBe('');
  });
});
