/** Inline <head> scripts shared by the site's and the app's root layouts. */

// Sets the theme class before hydration (prevents a flash)
export const themeInitScript = `
(function() {
  try {
    var theme = localStorage.getItem('theme');
    var isDark = theme === 'dark' ||
      (theme === 'system' || !theme) && window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.add(isDark ? 'dark' : 'light');
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  } catch (e) {}
})();
`;

// The 18+ app starts dark: with no stored choice it stores "dark", so Indstillinger shows it too
export const voksenThemeInitScript = `try{if(!localStorage.getItem('theme'))localStorage.setItem('theme','dark')}catch(e){}${themeInitScript}`;

// The apps' shell: data-platform picks the iOS or Material look before the first paint. In a
// browser preview ?platform=ios|android forces one for the rest of the session.
export const appPlatformScript = `(function(){try{var d=document.documentElement,s=sessionStorage,q=new URLSearchParams(location.search).get('platform');if(q==='ios'||q==='android'||q==='web')s.setItem('app-platform',q);var c=window.Capacitor,p=c&&c.getPlatform?c.getPlatform():'web';if(p==='web')p=s.getItem('app-platform')||'web';d.dataset.platform=p;}catch(e){}})();`;

// Umami (stats.mahoje.dk): cookieless, self-hosted in the EU.
// The tag is a plain <script defer> in each layout, not next/script: deliberate, it needs no client component.
// data-host-url is explicit so the Capacitor apps (non-http origin) still report to our instance.
export const UMAMI_SRC = "https://stats.mahoje.dk/s.js";
export const UMAMI_HOST = "https://stats.mahoje.dk";
export const UMAMI_BEFORE_SEND = "umamiBeforeSend";

/**
 * Shared by the two scripts below. hide() removes the secret codes in invitation links ("sv_..."; "sv_SE" stays)
 * from every text, however many times it is percent-encoded, and address() cuts a link to origin, path, utm_* and ref: whatever stands after # or in the
 * rest of the query can open somebody's answer. A link to one of the two stores also keeps the app and our own
 * campaign (Play: id and referrer, App Store: ct), so clicks from different places on the site stay apart.
 */
const linkCleaning = String.raw`
  function hide(v) {
    if (typeof v === 'string') return v.replace(/(?:s|%(?:25)*[57]3)(?:v|%(?:25)*[57]6)(?:_|%(?:25)*5F)[\w%-]{6,}/gi, 'skjult');
    if (!v || typeof v !== 'object') return v;
    var out = Array.isArray(v) ? [] : {};
    for (var k in v) out[k] = hide(v[k]);
    return out;
  }
  var STORE = { 'https://apps.apple.com': /^ct$/, 'https://play.google.com': /^(id|referrer)$/ };
  function query(u, also) {
    var keep = new URLSearchParams();
    u.searchParams.forEach(function (v, k) { if (/^utm_/i.test(k) || k.toLowerCase() === 'ref' || (also && also.test(k))) keep.set(k, v); });
    var q = keep.toString();
    return q ? '?' + q : '';
  }
  function address(href) { var u = new URL(href); return hide(u.origin + u.pathname + query(u, STORE[u.origin])); }`;

/**
 * data-before-send hook. Umami sends the full location.href and stores the query string, so a token in
 * a shared link would end up in the stats database. Only the path plus utm_* and ref survive. Same-site
 * referrers arrive as a relative path and are cut to the path; other referrers to origin and path. A
 * replaceState (the apps strip /index.html that way) fires a pageview in Umami, so an identical
 * consecutive URL is dropped (never a named event).
 * Same function as the shared recipe, with two changes for the Capacitor apps: relative URLs resolve
 * against location.href, and "same site" compares protocol and host, because URL.origin is "null" for
 * the app's custom scheme. On the websites the result is identical.
 */
export const umamiBeforeSendScript = String.raw`(function () {${linkCleaning}
  var last = null;
  window.umamiBeforeSend = function (type, payload) {
    try {
      var u = new URL(payload.url, location.href);
      payload.url = u.pathname + query(u);
    } catch (e) { return false; }
    if (payload.referrer) {
      try {
        var r = new URL(payload.referrer, location.href);
        payload.referrer = r.protocol + '//' + r.host === location.protocol + '//' + location.host ? r.pathname : r.origin + r.pathname;
      } catch (e) { delete payload.referrer; }
    }
    payload = hide(payload);
    if (!payload.name) { if (payload.url === last) return false; last = payload.url; }
    return payload;
  };
})();`;

/**
 * Events the previous tracker sent by itself on snakkespil.dk and in the Danish apps: outbound
 * links, file downloads and form submissions. Same event names and prop keys, so the imported history
 * and the new Umami data line up; the address is cut as address() says. Umami has no queue before its script has loaded, so calls retry for
 * up to 15 s and never throw. (The Goodtalk script had these switched off, so its layouts leave this out.)
 */
export const umamiAutoEventsScript = String.raw`(function () {${linkCleaning}
  var FILE = /\.(pdf|xlsx|docx|txt|rtf|csv|exe|key|pps|ppt|pptx|7z|pkg|rar|gz|zip|avi|mov|mp4|mpeg|wmv|midi|mp3|wav|wma|dmg)$/i;
  function track(name, data, waited) {
    try {
      if (window.umami && typeof window.umami.track === 'function') {
        window.umami.track(name, data);
      } else if ((waited || 0) < 15000) {
        setTimeout(function () { track(name, data, (waited || 0) + 500); }, 500);
      }
    } catch (e) {}
  }
  function onClick(e) {
    try {
      if (e.type === 'auxclick' && e.button !== 1) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || !/^https?:$/.test(a.protocol)) return;
      if (FILE.test(a.pathname)) track('File Download', { url: address(a.href) });
      else if (a.host !== location.host) track('Outbound Link: Click', { url: address(a.href) });
    } catch (err) {}
  }
  function onSubmit(e) {
    try {
      var f = e.target;
      if (f && (f.hasAttribute('novalidate') || f.checkValidity())) track('Form: Submission');
    } catch (err) {}
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
  document.addEventListener('submit', onSubmit, true);
})();`;
