import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deepLinkTarget } from '@/lib/appLang';
import { APP_STORE_LINKS, STORES_LIVE } from '@/config/site';
import { site as da } from '@/locales/da/site';
import { site as en } from '@/locales/en/site';

const root = join(__dirname, '..', '..');

describe('store links', () => {
  it('are live for both stores and point at the right app', () => {
    expect(STORES_LIVE).toEqual({ ios: true, android: true });
    for (const site of [da, en]) {
      expect(site.apps.ios).toMatch(/^https:\/\/apps\.apple\.com\/(dk\/)?app\/id6825365746$/);
      expect(site.apps.android).toBe('https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil');
    }
    expect(APP_STORE_LINKS.ios).not.toBeNull();
    expect(APP_STORE_LINKS.android).not.toBeNull();
  });
  it('has no "coming soon" left anywhere in the sources', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name) && !path.includes('__tests__')) {
          if (/Kommer snart|Coming soon|Coming Soon/.test(readFileSync(path, 'utf8'))) hits.push(path);
        }
      }
    };
    walk(join(root, 'src'));
    expect(hits).toEqual([]);
  });
});

describe('deep links', () => {
  it('opens a Danish game in the Danish half', () => {
    expect(deepLinkTarget('https://snakkespil.dk/spil/trappen/', '/da')).toEqual({ push: '/spil/trappen/' });
    expect(deepLinkTarget('https://snakkespil.dk/spil/trappen/?x=1', '/en')).toEqual({ load: '/da/spil/trappen/index.html?x=1' });
  });
  it('opens an English game in the English half', () => {
    expect(deepLinkTarget('https://goodtalkcards.com/play/guess/', '/en')).toEqual({ push: '/play/guess/' });
  });
  it('ignores other pages, hosts and schemes', () => {
    expect(deepLinkTarget('https://snakkespil.dk/app/', '/da')).toBeNull();
    expect(deepLinkTarget('https://example.com/spil/trappen/', '/da')).toBeNull();
    expect(deepLinkTarget('http://snakkespil.dk/spil/trappen/', '/da')).toBeNull();
    expect(deepLinkTarget('not a url', '/da')).toBeNull();
  });
});

describe('.well-known files', () => {
  const aasa = JSON.parse(readFileSync(join(root, 'public/.well-known/apple-app-site-association'), 'utf8'));
  const assetlinks = JSON.parse(readFileSync(join(root, 'public/.well-known/assetlinks.json'), 'utf8'));
  it('apple-app-site-association names the iOS app and the game paths', () => {
    const detail = aasa.applinks.details[0];
    expect(detail.appIDs).toEqual(['P7698GU4AV.dk.snakkespil.app']);
    expect(detail.components.map((c: { '/': string }) => c['/'])).toEqual(['/spil/*', '/play/*']);
  });
  it('assetlinks.json names the Play app', () => {
    expect(assetlinks[0].target.package_name).toBe('dk.mahoje.snakkespil');
    expect(assetlinks[0].relation).toContain('delegate_permission/common.handle_all_urls');
    // Google's app signing key (Play App Signing), not the upload key: SHA-256, upper-case hex with colons
    expect(assetlinks[0].target.sha256_cert_fingerprints).toEqual(['25:76:70:EB:99:25:6B:25:43:5C:B8:D1:90:DA:79:9E:D7:AF:30:83:20:56:D7:91:A3:6D:77:00:5F:BB:69:E4']);
  });
  it('the native projects declare the same domains and paths', () => {
    const manifest = readFileSync(join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    expect(manifest).toContain('android:autoVerify="true"');
    expect(manifest).toContain('android:host="snakkespil.dk"');
    expect(manifest).toContain('android:pathPrefix="/spil/"');
    expect(manifest).toContain('android:host="goodtalkcards.com"');
    expect(manifest).toContain('android:pathPrefix="/play/"');
    const entitlements = readFileSync(join(root, 'ios/App/App/App.entitlements'), 'utf8');
    expect(entitlements).toContain('applinks:snakkespil.dk');
    expect(entitlements).toContain('applinks:goodtalkcards.com');
    // wired into signing in both App configurations (the App Store profile has Associated Domains since 21/12-2026)
    const pbx = readFileSync(join(root, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
    expect(pbx.match(/CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/g)).toHaveLength(2);
  });
  it('nginx serves both files as JSON from their exact paths', () => {
    const conf = readFileSync(join(root, 'deploy/nginx.conf'), 'utf8');
    expect(conf).toMatch(/location = \/\.well-known\/apple-app-site-association \{\s+default_type application\/json;/);
    expect(conf).toMatch(/location = \/\.well-known\/assetlinks\.json \{\s+default_type application\/json;/);
  });
});
