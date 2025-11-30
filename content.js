// Current settings (loaded from storage)
let currentSettings = null;
let currentTheme = null;

// Track processed elements (persists across DOM removal/re-addition)
let processedElements = new WeakSet();
let textShiftedElements = new WeakSet();

// Site-specific exceptions from settings
let disabledSites = [];
let siteExceptions = {};
let customRules = {};

// Load settings and initialize
function loadSettings(callback) {
  chrome.storage.sync.get(['darkModeSettings', 'darkModeEnabled'], function(result) {
    const settings = result.darkModeSettings || {};
    currentSettings = {
      autoEnable: settings.autoEnable || false,
      colorTheme: settings.colorTheme || DEFAULT_THEME,
      colors: settings.colors || null,
      shiftStrength: settings.shiftStrength !== undefined ? settings.shiftStrength : 50,
      processBackgroundImages: settings.processBackgroundImages || false,
      bgImageMode: settings.bgImageMode || 'colorShift',
      bgImageIntensity: settings.bgImageIntensity !== undefined ? settings.bgImageIntensity : 50,
      disabledSites: settings.disabledSites || [],
      siteExceptions: settings.siteExceptions || {},
      customRules: settings.customRules || {},
      customThemes: settings.customThemes || {}
    };

    disabledSites = currentSettings.disabledSites;
    siteExceptions = currentSettings.siteExceptions;
    customRules = currentSettings.customRules;

    // Determine base theme
    let baseThemeName = currentSettings.colorTheme;
    if (baseThemeName === 'custom' || baseThemeName.startsWith('custom_')) {
      // For custom themes, start with purple as base
      baseThemeName = DEFAULT_THEME;
    }

    // Deep clone the theme to avoid mutating the original
    const baseTheme = getTheme(baseThemeName);
    currentTheme = JSON.parse(JSON.stringify(baseTheme));

    // Apply custom colors if set
    if (currentSettings.colors) {
      applyCustomColors(currentSettings.colors);
    }

    if (callback) callback(result.darkModeEnabled);
  });
}

// Lighten a hex color by adjusting lightness
function lightenColor(hex, amount) {
  const match = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!match) return hex;
  const r = parseInt(match[1], 16);
  const g = parseInt(match[2], 16);
  const b = parseInt(match[3], 16);
  const hsl = rgbToHsl(r, g, b);
  const newLight = Math.min(1, hsl.l + amount);
  return hslToHex(hsl.h, hsl.s, newLight);
}

// Apply custom colors to theme
function applyCustomColors(colors) {
  if (!currentTheme) return;

  if (colors.bgDark) {
    currentTheme.depths[0].bg = colors.bgDark;
    currentTheme.depths[1].bg = colors.bgDark;
    currentTheme.gradients[0] = colors.bgDark;
    currentTheme.gradients[1] = colors.bgDark;
  }
  if (colors.bgLight) {
    currentTheme.depths[2].bg = colors.bgLight;
    currentTheme.depths[3].bg = colors.bgLight;
  }
  if (colors.text) {
    currentTheme.base.text = colors.text;
    currentTheme.depths.forEach(d => d.text = colors.text);
    // Derive textButton and textHeader from text (lighter versions)
    currentTheme.base.textButton = lightenColor(colors.text, 0.15);
    currentTheme.base.textHeader = lightenColor(colors.text, 0.15);
  }
  if (colors.link) {
    currentTheme.base.link = colors.link;
    // Derive linkHover from link (lighter version)
    currentTheme.base.linkHover = lightenColor(colors.link, 0.15);
  }
  if (colors.cta) {
    currentTheme.base.cta = colors.cta;
  }
  if (colors.accent) {
    currentTheme.depths.forEach(d => d.border = colors.accent);
  }
  if (colors.tertiary) {
    currentTheme.base.button = colors.tertiary;
  }
}

// Built-in exceptions (always applied)
const BUILTIN_EXCEPTIONS = {
};

// Check if current site is disabled
function isSiteDisabled() {
  const hostname = window.location.hostname.replace('www.', '');
  return disabledSites.some(site => hostname.includes(site));
}

// Get exceptions for current site (merges built-in and user settings)
function getSiteExceptions() {
  const hostname = window.location.hostname.replace('www.', '');

  // Start with empty exceptions
  let exceptions = { skipIds: [], skipClasses: [], skipSelectors: [] };

  // Apply built-in exceptions
  for (const site in BUILTIN_EXCEPTIONS) {
    if (hostname.includes(site)) {
      const builtin = BUILTIN_EXCEPTIONS[site];
      exceptions.skipIds = [...exceptions.skipIds, ...(builtin.skipIds || [])];
      exceptions.skipClasses = [...exceptions.skipClasses, ...(builtin.skipClasses || [])];
      exceptions.skipSelectors = [...exceptions.skipSelectors, ...(builtin.skipSelectors || [])];
      break;
    }
  }

  // Merge user-defined exceptions from settings
  for (const site in siteExceptions) {
    if (hostname.includes(site)) {
      const userSelectors = siteExceptions[site] || [];
      exceptions.skipSelectors = [...exceptions.skipSelectors, ...userSelectors];
      break;
    }
  }

  return exceptions;
}

// Get custom rules for current site
function getSiteCustomRules() {
  const hostname = window.location.hostname.replace('www.', '');
  let rules = [];

  for (const site in customRules) {
    if (hostname.includes(site)) {
      rules = [...rules, ...customRules[site]];
    }
  }

  return rules;
}

// Check if element matches a custom rule and return the rule
function getMatchingCustomRule(element) {
  const rules = getSiteCustomRules();

  for (const rule of rules) {
    try {
      if (element.matches(rule.selector) || element.closest(rule.selector)) {
        return rule;
      }
    } catch (e) {
      // Invalid selector, skip
    }
  }

  return null;
}

// Apply custom rule filter to an element
function applyCustomRuleFilter(element, rule) {
  if (element.classList.contains('dm-custom-rule-applied')) return;

  const intensity = rule.intensity / 100;
  let filterValue = '';

  switch (rule.mode) {
    case 'colorShift': {
      const baseHue = getBaseHue();
      const hueRotate = (baseHue - 180) * intensity;
      const invertAmount = 0.85 + (0.15 * intensity);
      const saturateAmount = 0.8 + (0.4 * intensity);
      filterValue = `invert(${invertAmount}) hue-rotate(${hueRotate}deg) saturate(${saturateAmount}) brightness(0.9)`;
      break;
    }
    case 'colorOverlay': {
      const baseHue = getBaseHue();
      const hueRotate = baseHue - 30;
      const grayAmount = 0.3 + (0.7 * intensity);
      const sepiaAmount = 0.5 + (0.5 * intensity);
      filterValue = `grayscale(${grayAmount}) sepia(${sepiaAmount}) hue-rotate(${hueRotate}deg) brightness(0.85) saturate(1.2)`;
      break;
    }
    case 'invert': {
      const invertAmount = 0.75 + (0.25 * intensity);
      filterValue = `invert(${invertAmount}) brightness(0.95)`;
      break;
    }
    case 'grayscale': {
      const grayAmount = 0.5 + (0.5 * intensity);
      filterValue = `grayscale(${grayAmount}) brightness(0.85)`;
      break;
    }
    case 'darken': {
      const brightnessAmount = 0.9 - (0.4 * intensity);
      filterValue = `brightness(${brightnessAmount})`;
      break;
    }
    case 'sepia': {
      const sepiaAmount = 0.3 + (0.7 * intensity);
      filterValue = `sepia(${sepiaAmount}) brightness(0.85) saturate(0.9)`;
      break;
    }
    case 'none':
      // No filter applied - element will be skipped entirely
      return;
    default:
      return;
  }

  element.setAttribute('data-dm-original-filter', element.style.filter || '');
  element.style.setProperty('filter', filterValue, 'important');
  element.classList.add('dm-custom-rule-applied');
}

// Check if element should be skipped
function shouldSkipElement(element) {
  const exceptions = getSiteExceptions();

  if (element.id && exceptions.skipIds.includes(element.id)) {
    return true;
  }

  for (const cls of exceptions.skipClasses) {
    if (element.classList.contains(cls)) {
      return true;
    }
  }

  for (const selector of exceptions.skipSelectors) {
    try {
      if (element.matches(selector)) {
        return true;
      }
      // Also check if element is inside an excepted element
      if (element.closest(selector)) {
        return true;
      }
    } catch (e) {
      // Invalid selector, skip
    }
  }

  for (const skipId of exceptions.skipIds) {
    if (element.closest(`#${skipId}`)) {
      return true;
    }
  }

  for (const skipClass of exceptions.skipClasses) {
    if (element.closest(`.${skipClass}`)) {
      return true;
    }
  }

  // Check for custom rules with "none" mode (skip the element)
  const customRule = getMatchingCustomRule(element);
  if (customRule && customRule.mode === 'none') {
    return true;
  }

  return false;
}

// Initialize on load
loadSettings(function(darkModeEnabled) {
  if (isSiteDisabled()) return;

  if (darkModeEnabled || currentSettings.autoEnable) {
    enableDarkMode();
  }
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.action === 'toggleDarkMode') {
    if (isSiteDisabled()) return;

    if (request.enabled) {
      enableDarkMode();
    } else {
      disableDarkMode();
    }
  }
  if (request.action === 'settingsUpdated') {
    loadSettings(function() {
      if (document.documentElement.classList.contains('dark-mode-extension')) {
        disableDarkMode();
        enableDarkMode();
      }
    });
  }
});

// Color utility functions
function parseColor(colorStr) {
  const rgbaMatch = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1]),
      g: parseInt(rgbaMatch[2]),
      b: parseInt(rgbaMatch[3]),
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1
    };
  }
  return null;
}

function getLuminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: h * 360, s: s, l: l };
}

// Convert HSL to hex
function hslToHex(h, s, l) {
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;

  let r, g, b;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }

  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Lerp hue toward target (handles wrapping around 360)
function lerpHue(fromHue, toHue, strength) {
  let diff = toHue - fromHue;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;

  let newHue = fromHue + diff * strength;
  if (newHue < 0) newHue += 360;
  if (newHue >= 360) newHue -= 360;
  return newHue;
}

// Get base hue from primary color
function getBaseHue() {
  if (!currentSettings.colors || !currentSettings.colors.bgDark) return 220;
  const hex = currentSettings.colors.bgDark;
  const match = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!match) return 220;
  const r = parseInt(match[1], 16);
  const g = parseInt(match[2], 16);
  const b = parseInt(match[3], 16);
  const hsl = rgbToHsl(r, g, b);
  return hsl.h;
}

// Get link hue from link color
function getLinkHue() {
  if (!currentSettings.colors || !currentSettings.colors.link) return 250;
  const hex = currentSettings.colors.link;
  const match = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!match) return 250;
  const r = parseInt(match[1], 16);
  const g = parseInt(match[2], 16);
  const b = parseInt(match[3], 16);
  const hsl = rgbToHsl(r, g, b);
  return hsl.h;
}

function getDepthLevel(element) {
  let depth = 0;
  let current = element;
  while (current.parentElement) {
    depth++;
    current = current.parentElement;
  }
  return depth;
}

function getBackgroundColor(element) {
  const computed = window.getComputedStyle(element);
  return computed.backgroundColor;
}

function isLightBackground(bgColor) {
  const match = bgColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
  if (!match) return false;

  const r = parseInt(match[1]);
  const g = parseInt(match[2]);
  const b = parseInt(match[3]);

  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}

function hasVisibleBackground(element) {
  const bgColor = getBackgroundColor(element);
  return bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'transparent';
}

function hasGradient(element) {
  const computed = window.getComputedStyle(element);
  const bg = computed.background;
  const bgImage = computed.backgroundImage;
  return bg.includes('gradient') || bgImage.includes('gradient');
}

// Detect layout/pattern background images that should be removed
function hasLayoutBackgroundImage(element) {
  const computed = window.getComputedStyle(element);
  const bgImage = computed.backgroundImage;

  if (!bgImage || bgImage === 'none') return false;

  // Check for URL-based background images
  const urlMatch = bgImage.match(/url\(["']?([^"')]+)["']?\)/);
  if (!urlMatch) return false;

  const url = urlMatch[1].toLowerCase();

  // Common patterns for layout/filler background images
  const layoutPatterns = [
    '/layout/',
    '/bg/',
    '/backgrounds/',
    '/pattern/',
    'rounded',
    'corner',
    'shadow',
    'spacer',
    'pixel',
    'blank',
    'transparent',
    '1x1',
    '10x10',
    '_b.png',
    '_w.png'
  ];

  return layoutPatterns.some(pattern => url.includes(pattern));
}

// Detect content background images (icons, avatars, etc.) that can be color-shifted
function hasContentBackgroundImage(element) {
  const computed = window.getComputedStyle(element);
  const bgImage = computed.backgroundImage;

  if (!bgImage || bgImage === 'none') return false;

  // Check for URL-based background images
  const urlMatch = bgImage.match(/url\(["']?([^"')]+)["']?\)/);
  if (!urlMatch) return false;

  // Not a layout image and not a gradient
  return !hasLayoutBackgroundImage(element) && !bgImage.includes('gradient');
}

// Apply color filter to background images
function applyBackgroundImageFilter(element) {
  if (!currentSettings.processBackgroundImages) return;
  if (!hasContentBackgroundImage(element)) return;
  if (element.classList.contains('dm-bg-image-processed')) return;

  const intensity = currentSettings.bgImageIntensity / 100;
  const mode = currentSettings.bgImageMode || 'colorShift';

  let filterValue = '';

  switch (mode) {
    case 'colorShift': {
      const baseHue = getBaseHue();
      // Calculate hue-rotate value to shift toward base hue
      const hueRotate = (baseHue - 180) * intensity;
      const invertAmount = 0.85 + (0.15 * intensity);
      const saturateAmount = 0.8 + (0.4 * intensity);
      filterValue = `invert(${invertAmount}) hue-rotate(${hueRotate}deg) saturate(${saturateAmount}) brightness(0.9)`;
      break;
    }
    case 'colorOverlay': {
      const baseHue = getBaseHue();
      // Sepia creates a brown base (~30deg), then hue-rotate shifts to target color
      const hueRotate = baseHue - 30;
      const grayAmount = 0.3 + (0.7 * intensity);
      const sepiaAmount = 0.5 + (0.5 * intensity);
      filterValue = `grayscale(${grayAmount}) sepia(${sepiaAmount}) hue-rotate(${hueRotate}deg) brightness(0.85) saturate(1.2)`;
      break;
    }
    case 'invert': {
      const invertAmount = 0.75 + (0.25 * intensity);
      filterValue = `invert(${invertAmount}) brightness(0.95)`;
      break;
    }
    case 'grayscale': {
      const grayAmount = 0.5 + (0.5 * intensity);
      filterValue = `grayscale(${grayAmount}) brightness(0.85)`;
      break;
    }
    case 'darken': {
      const brightnessAmount = 0.9 - (0.4 * intensity);
      filterValue = `brightness(${brightnessAmount})`;
      break;
    }
    case 'sepia': {
      const sepiaAmount = 0.3 + (0.7 * intensity);
      filterValue = `sepia(${sepiaAmount}) brightness(0.85) saturate(0.9)`;
      break;
    }
    default:
      return;
  }

  element.setAttribute('data-dm-original-filter', element.style.filter || '');
  element.style.setProperty('filter', filterValue, 'important');
  element.classList.add('dm-bg-image-processed');
}

function getTextColor(element) {
  const computed = window.getComputedStyle(element);
  return computed.color;
}

function getGradientString(element) {
  const computed = window.getComputedStyle(element);
  return computed.backgroundImage;
}

// Shift text color to dark mode equivalent using hue lerp
function shiftTextColor(colorStr) {
  const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!match) return currentTheme.base.text;

  const r = parseInt(match[1]);
  const g = parseInt(match[2]);
  const b = parseInt(match[3]);
  const alpha = match[4] !== undefined ? parseFloat(match[4]) : 1;

  const hsl = rgbToHsl(r, g, b);

  let newColor;

  if (hsl.s < 0.15) {
    // Low saturation - use base text color
    newColor = currentTheme.base.text;
  } else {
    // Shift hue toward link color's hue
    const linkHue = getLinkHue();
    const strength = currentSettings.shiftStrength / 100;
    const shiftedHue = lerpHue(hsl.h, linkHue, strength);

    // Keep saturation high for visibility, adjust lightness for dark bg
    const newSat = Math.min(0.8, hsl.s + 0.2);
    const newLight = Math.max(0.6, Math.min(0.75, hsl.l + 0.3));
    newColor = hslToHex(shiftedHue, newSat, newLight);
  }

  if (alpha < 1) {
    const hex = newColor.replace('#', '');
    const nr = parseInt(hex.substring(0, 2), 16);
    const ng = parseInt(hex.substring(2, 4), 16);
    const nb = parseInt(hex.substring(4, 6), 16);
    return `rgba(${nr}, ${ng}, ${nb}, ${alpha})`;
  }

  return newColor;
}

// Map color to dark mode equivalent
function mapToThemeColor(colorStr, depthIndex) {
  const color = parseColor(colorStr);
  if (!color) return colorStr;

  const hsl = rgbToHsl(color.r, color.g, color.b);
  const alpha = color.a;
  const luminance = getLuminance(color.r, color.g, color.b);

  const darkestBase = currentTheme.depths[0].bg;

  let newColor;

  if (luminance > 0.9 && hsl.s < 0.1) {
    newColor = darkestBase;
  } else if (hsl.s > 0.2) {
    // Colorful background - shift hue toward base hue
    const baseHue = getBaseHue();
    const strength = currentSettings.shiftStrength / 100;
    const shiftedHue = lerpHue(hsl.h, baseHue, strength);
    // Keep saturation moderate, lightness low for dark backgrounds
    const newSat = Math.min(0.5, hsl.s * 0.6);
    const newLight = Math.max(0.15, Math.min(0.25, hsl.l * 0.3));
    newColor = hslToHex(shiftedHue, newSat, newLight);
  } else {
    let colorIndex;
    if (luminance > 0.85) {
      colorIndex = 0;
    } else if (luminance > 0.7) {
      colorIndex = 1;
    } else if (luminance > 0.5) {
      colorIndex = 2;
    } else if (luminance > 0.3) {
      colorIndex = 3;
    } else if (luminance > 0.15) {
      colorIndex = 4;
    } else {
      colorIndex = 5;
    }
    newColor = currentTheme.gradients[colorIndex] || darkestBase;
  }

  if (alpha < 1) {
    const hex = newColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return newColor;
}

// Convert gradient colors
function convertGradient(gradientStr, depthIndex) {
  const colorRegex = /rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*[\d.]+)?\)/g;

  return gradientStr.replace(colorRegex, (match) => {
    const color = parseColor(match);
    if (color) {
      const hsl = rgbToHsl(color.r, color.g, color.b);
      if (hsl.s > 0.2) {
        // Colorful gradient - shift hue toward base hue
        const baseHue = getBaseHue();
        const strength = currentSettings.shiftStrength / 100;
        const shiftedHue = lerpHue(hsl.h, baseHue, strength);
        // Keep saturation moderate, lightness low for dark mode
        const newSat = Math.min(0.5, hsl.s * 0.6);
        const newLight = Math.max(0.12, Math.min(0.22, hsl.l * 0.25));
        return hslToHex(shiftedHue, newSat, newLight);
      }
    }
    return mapToThemeColor(match, depthIndex);
  });
}

// Convert gradient for button-like elements (tertiary to cta)
function convertButtonGradient(gradientStr) {
  const colorRegex = /rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*[\d.]+)?\)/g;

  let colorIndex = 0;
  return gradientStr.replace(colorRegex, (match) => {
    colorIndex++;
    // Alternate between tertiary and cta
    return colorIndex % 2 === 1 ? currentTheme.base.button : currentTheme.base.cta;
  });
}

// Get depth index from element depth
function getDepthIndex(depth) {
  if (depth <= 3) return 0;
  if (depth <= 6) return 1;
  if (depth <= 10) return 2;
  if (depth <= 15) return 3;
  if (depth <= 20) return 4;
  return 5;
}

function enableDarkMode() {
  if (!currentTheme) {
    loadSettings(function() {
      enableDarkMode();
    });
    return;
  }

  document.documentElement.classList.add('dark-mode-extension');

  const baseElements = [document.documentElement, document.body, document.querySelector('main')].filter(Boolean);
  baseElements.forEach(element => {
    element.setAttribute('data-dm-original-bg', element.style.backgroundColor || '');
    element.setAttribute('data-dm-original-color', element.style.color || '');
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    element.style.setProperty('background-color', currentTheme.base.background, 'important');
    element.style.setProperty('background', currentTheme.base.background, 'important');
    element.style.setProperty('background-image', 'none', 'important');
    element.style.setProperty('color', currentTheme.base.text, 'important');
    element.classList.add('dm-element', 'dm-base');
  });

  const allElements = document.querySelectorAll('*');

  allElements.forEach(element => {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'META', 'LINK', 'HTML', 'BODY', 'MAIN'].includes(element.tagName)) {
      return;
    }

    if (shouldSkipElement(element)) {
      return;
    }

    // Check for custom rules - if matched, apply custom filter and skip normal processing
    const customRule = getMatchingCustomRule(element);
    if (customRule && customRule.mode !== 'none') {
      applyCustomRuleFilter(element, customRule);
      return;
    }

    const depth = getDepthLevel(element);
    const hasBackground = hasVisibleBackground(element);
    const bgColor = getBackgroundColor(element);
    const hasGrad = hasGradient(element);
    const hasLayoutBg = hasLayoutBackgroundImage(element);

    if ((hasBackground && isLightBackground(bgColor)) || hasGrad || hasLayoutBg) {
      applyDarkModeToElement(element, depth, hasGrad);
    }

    applyTextShift(element);
    applyBackgroundImageFilter(element);
  });

  startObserver();
}

function applyDarkModeToElement(element, depth, removeGradient) {
  // Check if element was processed but styles were stripped by site JS
  const hasDmClass = element.classList.contains('dm-element');
  const hasStyles = element.style.backgroundColor && element.style.backgroundColor.includes('important');

  // Skip only if both tracked AND styles still present
  if (processedElements.has(element) && hasStyles) return;
  if (hasDmClass && hasStyles) return;

  // If has class but no styles, site stripped them - need to re-apply
  const needsStyleRefresh = hasDmClass && !hasStyles;

  if (depth === undefined) {
    depth = getDepthLevel(element);
  }

  if (removeGradient === undefined) {
    removeGradient = hasGradient(element);
  }

  // Check for layout background images (small pattern/filler images)
  const hasLayoutBg = hasLayoutBackgroundImage(element);

  // Check if this is a button-like element (link with background, button, etc.)
  const tagName = element.tagName;
  const isButtonLike = tagName === 'BUTTON' ||
                       element.classList.contains('btn') ||
                       element.classList.contains('bgabutton') ||
                       (tagName === 'A' && (hasVisibleBackground(element) || removeGradient));

  const depthIndex = getDepthIndex(depth);
  const colors = currentTheme.depths[depthIndex];

  // Only save original values on first process, not on style refresh
  if (!needsStyleRefresh) {
    element.setAttribute('data-dm-original-bg', element.style.backgroundColor || '');
    element.setAttribute('data-dm-original-color', element.style.color || '');
    element.setAttribute('data-dm-original-border', element.style.borderColor || '');
  }

  // Remove layout background images (small pattern/filler images used for white backgrounds)
  if (hasLayoutBg && !needsStyleRefresh) {
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    element.style.setProperty('background-image', 'none', 'important');
    element.classList.add('dm-layout-bg-removed');
  }

  if (removeGradient && !needsStyleRefresh) {
    const originalGradient = getGradientString(element);
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    element.setAttribute('data-dm-original-gradient', originalGradient);

    const hasTransparentInGradient = originalGradient.includes('rgba') &&
      (originalGradient.includes(', 0)') || originalGradient.includes(',0)') || originalGradient.includes(', 0.'));

    if (hasTransparentInGradient) {
      element.style.setProperty('background-color', 'transparent', 'important');
    } else if (isButtonLike) {
      element.style.setProperty('background-color', currentTheme.base.button, 'important');
    } else {
      element.style.setProperty('background-color', colors.bg, 'important');
    }

    // Use button gradient for button-like elements
    const convertedGradient = isButtonLike
      ? convertButtonGradient(originalGradient)
      : convertGradient(originalGradient, depthIndex);
    element.style.setProperty('background-image', convertedGradient, 'important');
    element.classList.add('dm-has-gradient');
  } else {
    if (isButtonLike) {
      element.style.setProperty('background-color', currentTheme.base.button, 'important');
    } else {
      element.style.setProperty('background-color', colors.bg, 'important');
    }
  }

  // Use button text color for button-like elements
  if (isButtonLike) {
    element.style.setProperty('color', currentTheme.base.textButton, 'important');
    element.classList.add('dm-button');
  } else {
    element.style.setProperty('color', colors.text, 'important');
  }
  element.style.setProperty('border-color', colors.border, 'important');

  element.classList.add('dm-element');
  processedElements.add(element);
}

function applyTextShift(element) {
  // Check if element was processed but styles were stripped by site JS
  const hasDmClass = element.classList.contains('dm-text-shifted');
  const hasStyles = element.style.color && element.style.color.includes('important');

  // Skip only if both tracked AND styles still present
  if (textShiftedElements.has(element) && hasStyles) return;
  if ((hasDmClass || element.classList.contains('dm-element')) && hasStyles) return;

  // If has class but no styles, site stripped them - need to re-apply
  const needsStyleRefresh = hasDmClass && !hasStyles;

  const inlineColor = element.style.color;

  // Only save original values on first process
  if (!needsStyleRefresh) {
    element.setAttribute('data-dm-original-color', inlineColor || '');
  }

  const tagName = element.tagName;
  // Only the button element itself should get button styling, not children inside it
  const isButton = tagName === 'BUTTON' || element.classList.contains('btn') ||
                   element.classList.contains('bgabutton');
  const isInsideButton = element.closest('button, .btn, .bgabutton') && !isButton;
  const isHeader = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(tagName);

  if (tagName === 'A') {
    // Check if link has a background (button-like link)
    const linkHasBackground = hasVisibleBackground(element);
    const linkHasGradient = hasGradient(element);
    const linkBgColor = getBackgroundColor(element);
    const linkIsLightBg = linkHasBackground && isLightBackground(linkBgColor);

    if (linkHasGradient || linkIsLightBg) {
      // Treat as a button-like link
      if (!needsStyleRefresh) {
        element.setAttribute('data-dm-original-btn-bg', element.style.backgroundColor || '');
        element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
      }

      if (linkHasGradient && !needsStyleRefresh) {
        const originalGradient = getGradientString(element);
        element.setAttribute('data-dm-original-gradient', originalGradient);
        const convertedGradient = convertButtonGradient(originalGradient);
        element.style.setProperty('background-image', convertedGradient, 'important');
        element.style.setProperty('background-color', currentTheme.base.button, 'important');
        element.classList.add('dm-has-gradient');
      } else if (!linkHasGradient) {
        element.style.setProperty('background-color', currentTheme.base.button, 'important');
      }

      element.style.setProperty('color', currentTheme.base.textButton, 'important');
      element.classList.add('dm-text-shifted', 'dm-link', 'dm-button');
    } else {
      // Regular link (no background)
      const computedColor = getTextColor(element);
      const parsedColor = parseColor(computedColor);

      let hasSpecificColor = false;
      if (parsedColor) {
        const hsl = rgbToHsl(parsedColor.r, parsedColor.g, parsedColor.b);
        hasSpecificColor = hsl.s > 0.3;
      }

      if (hasSpecificColor) {
        const shiftedColor = shiftTextColor(computedColor);
        element.style.setProperty('color', shiftedColor, 'important');
      } else {
        element.style.setProperty('color', currentTheme.base.link, 'important');
      }
      element.classList.add('dm-text-shifted', 'dm-link');
    }
  } else if (isInsideButton) {
    // Elements inside buttons just get text color, transparent background
    element.style.setProperty('color', currentTheme.base.textButton, 'important');
    element.style.setProperty('background-color', 'transparent', 'important');
    element.classList.add('dm-text-shifted');
  } else if (isButton) {
    if (!needsStyleRefresh) {
      element.setAttribute('data-dm-original-btn-bg', element.style.backgroundColor || '');
      element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    }

    // Check if button has gradient
    const buttonHasGradient = hasGradient(element);
    if (buttonHasGradient && !needsStyleRefresh) {
      const originalGradient = getGradientString(element);
      element.setAttribute('data-dm-original-gradient', originalGradient);
      const convertedGradient = convertButtonGradient(originalGradient);
      element.style.setProperty('background-image', convertedGradient, 'important');
      element.classList.add('dm-has-gradient');
    }

    element.style.setProperty('color', currentTheme.base.textButton, 'important');
    element.style.setProperty('background-color', currentTheme.base.button, 'important');
    element.classList.add('dm-text-shifted', 'dm-button');
  } else if (isHeader) {
    element.style.setProperty('color', currentTheme.base.textHeader, 'important');
    element.classList.add('dm-text-shifted');
  } else if (inlineColor) {
    const shiftedColor = shiftTextColor(inlineColor);
    element.style.setProperty('color', shiftedColor, 'important');
    element.classList.add('dm-text-shifted');
  } else {
    element.style.setProperty('color', currentTheme.base.text, 'important');
    element.classList.add('dm-text-shifted');
  }

  textShiftedElements.add(element);
}

// MutationObserver for dynamic content
let observer = null;

// Re-apply styles to element if they were stripped
function refreshStylesIfNeeded(element) {
  // Check dm-element (background styling)
  if (element.classList.contains('dm-element')) {
    const hasBackgroundStyle = element.style.backgroundColor && element.style.backgroundColor.includes('important');
    if (!hasBackgroundStyle) {
      // Re-apply background styles
      const depthIndex = getDepthIndex(getDepthLevel(element));
      const colors = currentTheme.depths[depthIndex];
      const isButtonLike = element.classList.contains('dm-button');

      if (isButtonLike) {
        element.style.setProperty('background-color', currentTheme.base.button, 'important');
      } else {
        element.style.setProperty('background-color', colors.bg, 'important');
      }
      element.style.setProperty('color', isButtonLike ? currentTheme.base.textButton : colors.text, 'important');
      element.style.setProperty('border-color', colors.border, 'important');
    }
  }

  // Check dm-text-shifted (text color styling)
  if (element.classList.contains('dm-text-shifted') && !element.classList.contains('dm-element')) {
    const hasColorStyle = element.style.color && element.style.color.includes('important');
    if (!hasColorStyle) {
      // Re-apply text color based on element type
      if (element.classList.contains('dm-button')) {
        element.style.setProperty('color', currentTheme.base.textButton, 'important');
        element.style.setProperty('background-color', currentTheme.base.button, 'important');
      } else if (element.classList.contains('dm-link')) {
        element.style.setProperty('color', currentTheme.base.link, 'important');
      } else if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(element.tagName)) {
        element.style.setProperty('color', currentTheme.base.textHeader, 'important');
      } else {
        element.style.setProperty('color', currentTheme.base.text, 'important');
      }
    }
  }
}

function startObserver() {
  if (observer) return;

  observer = new MutationObserver((mutations) => {
    if (!document.documentElement.classList.contains('dark-mode-extension')) return;

    mutations.forEach((mutation) => {
      // Handle added nodes
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType !== Node.ELEMENT_NODE) return;

          processElement(node);
          node.querySelectorAll && node.querySelectorAll('*').forEach(processElement);
        });
      }

      // Handle style attribute changes on processed elements
      if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
        const element = mutation.target;
        if (element.classList.contains('dm-element') || element.classList.contains('dm-text-shifted')) {
          refreshStylesIfNeeded(element);
        }
      }
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style']
  });
}

function stopObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

function processElement(element) {
  if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'META', 'LINK', 'HTML', 'BODY', 'MAIN'].includes(element.tagName)) {
    return;
  }

  if (shouldSkipElement(element)) {
    return;
  }

  // Check for custom rules - if matched, apply custom filter and skip normal processing
  const customRule = getMatchingCustomRule(element);
  if (customRule && customRule.mode !== 'none') {
    applyCustomRuleFilter(element, customRule);
    return;
  }

  const hasBackground = hasVisibleBackground(element);
  const bgColor = getBackgroundColor(element);
  const hasGrad = hasGradient(element);
  const hasLayoutBg = hasLayoutBackgroundImage(element);

  if ((hasBackground && isLightBackground(bgColor)) || hasGrad || hasLayoutBg) {
    applyDarkModeToElement(element, undefined, hasGrad);
  }

  applyTextShift(element);
  applyBackgroundImageFilter(element);
}

function disableDarkMode() {
  document.documentElement.classList.remove('dark-mode-extension');

  stopObserver();

  // Reset tracking sets so elements can be re-processed if dark mode is re-enabled
  processedElements = new WeakSet();
  textShiftedElements = new WeakSet();

  const darkElements = document.querySelectorAll('.dm-element');
  darkElements.forEach(element => {
    const originalBg = element.getAttribute('data-dm-original-bg');
    const originalColor = element.getAttribute('data-dm-original-color');
    const originalBorder = element.getAttribute('data-dm-original-border');
    const originalBgImage = element.getAttribute('data-dm-original-bg-image');

    if (originalBg) {
      element.style.backgroundColor = originalBg;
      element.style.background = originalBg;
    } else {
      element.style.removeProperty('background-color');
      element.style.removeProperty('background');
    }

    if (element.classList.contains('dm-base') || element.classList.contains('dm-has-gradient') || element.classList.contains('dm-layout-bg-removed')) {
      if (originalBgImage) {
        element.style.backgroundImage = originalBgImage;
      } else {
        element.style.removeProperty('background-image');
      }
      element.classList.remove('dm-has-gradient');
      element.classList.remove('dm-layout-bg-removed');
    }

    if (originalColor) {
      element.style.color = originalColor;
    } else {
      element.style.removeProperty('color');
    }

    if (originalBorder) {
      element.style.borderColor = originalBorder;
    } else {
      element.style.removeProperty('border-color');
    }

    element.removeAttribute('data-dm-original-bg');
    element.removeAttribute('data-dm-original-color');
    element.removeAttribute('data-dm-original-border');
    element.removeAttribute('data-dm-original-bg-image');
    element.removeAttribute('data-dm-original-gradient');
    element.classList.remove('dm-element');
    element.classList.remove('dm-base');
  });

  const textShiftedElements = document.querySelectorAll('.dm-text-shifted');
  textShiftedElements.forEach(element => {
    const originalColor = element.getAttribute('data-dm-original-color');
    if (originalColor) {
      element.style.color = originalColor;
    } else {
      element.style.removeProperty('color');
    }
    element.removeAttribute('data-dm-original-color');

    // Restore button background
    if (element.classList.contains('dm-button')) {
      const originalBtnBg = element.getAttribute('data-dm-original-btn-bg');
      if (originalBtnBg) {
        element.style.backgroundColor = originalBtnBg;
      } else {
        element.style.removeProperty('background-color');
      }
      element.removeAttribute('data-dm-original-btn-bg');

      // Restore button background-image (for gradient buttons)
      if (element.classList.contains('dm-has-gradient')) {
        const originalBgImage = element.getAttribute('data-dm-original-bg-image');
        if (originalBgImage) {
          element.style.backgroundImage = originalBgImage;
        } else {
          element.style.removeProperty('background-image');
        }
        element.removeAttribute('data-dm-original-bg-image');
        element.removeAttribute('data-dm-original-gradient');
        element.classList.remove('dm-has-gradient');
      }
    }

    element.classList.remove('dm-text-shifted', 'dm-link', 'dm-button');
  });

  // Restore background image filters
  const bgImageElements = document.querySelectorAll('.dm-bg-image-processed');
  bgImageElements.forEach(element => {
    const originalFilter = element.getAttribute('data-dm-original-filter');
    if (originalFilter) {
      element.style.filter = originalFilter;
    } else {
      element.style.removeProperty('filter');
    }
    element.removeAttribute('data-dm-original-filter');
    element.classList.remove('dm-bg-image-processed');
  });

  // Restore custom rule elements
  const customRuleElements = document.querySelectorAll('.dm-custom-rule-applied');
  customRuleElements.forEach(element => {
    const originalFilter = element.getAttribute('data-dm-original-filter');
    if (originalFilter) {
      element.style.filter = originalFilter;
    } else {
      element.style.removeProperty('filter');
    }
    element.removeAttribute('data-dm-original-filter');
    element.classList.remove('dm-custom-rule-applied');
  });
}
