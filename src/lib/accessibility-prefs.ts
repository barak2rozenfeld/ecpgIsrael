/**
 * Preferences for the site's own accessibility toolbar (see AccessibilityWidget).
 * Built in-house: a remote script from an unknown host would get full access to
 * this page, including the login form, the report form and the Paddle checkout.
 * Kept to CSS classes and a font-size percentage, saved only in the visitor's
 * own browser, and never sent to any server.
 */
export const A11Y_STORAGE_KEY = "dh-a11y-prefs-v1";

export const A11Y_TEXT_SCALE_STEPS = [100, 115, 130, 145, 160] as const;
export type A11yTextScale = (typeof A11Y_TEXT_SCALE_STEPS)[number];

export type A11yPrefs = {
  textScale: A11yTextScale;
  invert: boolean;
  grayscale: boolean;
  underlineLinks: boolean;
  stopMotion: boolean;
  readable: boolean;
};

export const DEFAULT_A11Y_PREFS: A11yPrefs = {
  textScale: 100,
  invert: false,
  grayscale: false,
  underlineLinks: false,
  stopMotion: false,
  readable: false,
};

export function readA11yPrefs(): A11yPrefs {
  try {
    const raw = localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return DEFAULT_A11Y_PREFS;
    const parsed = JSON.parse(raw) as Partial<A11yPrefs>;
    return { ...DEFAULT_A11Y_PREFS, ...parsed };
  } catch {
    return DEFAULT_A11Y_PREFS;
  }
}

export function writeA11yPrefs(prefs: A11yPrefs) {
  try {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // A full or blocked storage never stops the toggle from working on screen.
  }
}

/** Applies the same classes and font size the prepaint script and the widget use. */
export function applyA11yPrefs(prefs: A11yPrefs) {
  const html = document.documentElement;
  html.classList.toggle("a11y-invert", prefs.invert);
  html.classList.toggle("a11y-grayscale", prefs.grayscale);
  html.classList.toggle("a11y-underline-links", prefs.underlineLinks);
  html.classList.toggle("a11y-stop-motion", prefs.stopMotion);
  html.classList.toggle("a11y-readable", prefs.readable);
  html.style.fontSize = prefs.textScale === 100 ? "" : `${prefs.textScale}%`;
}

/**
 * Runs before the page paints, so a returning visitor never sees a flash of the
 * default look before their saved preferences apply. Plain JS: it runs from a
 * string, outside the bundle, before React loads.
 */
export const ACCESSIBILITY_PREPAINT_SCRIPT = `(function(){
  var KEY=${JSON.stringify(A11Y_STORAGE_KEY)};
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) return;
    var prefs = JSON.parse(raw);
    var html = document.documentElement;
    if (prefs.invert) html.classList.add('a11y-invert');
    if (prefs.grayscale) html.classList.add('a11y-grayscale');
    if (prefs.underlineLinks) html.classList.add('a11y-underline-links');
    if (prefs.stopMotion) html.classList.add('a11y-stop-motion');
    if (prefs.readable) html.classList.add('a11y-readable');
    if (prefs.textScale && prefs.textScale !== 100) html.style.fontSize = prefs.textScale + '%';
  } catch (e) {}
})();`;
