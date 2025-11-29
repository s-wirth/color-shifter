// Current settings (loaded from storage)
let currentSettings = null;
let currentTheme = null;

// Site-specific exceptions from settings
let disabledSites = [];
let siteExceptions = {};

// Load settings and initialize
function loadSettings(callback) {
  chrome.storage.sync.get(['darkModeSettings', 'darkModeEnabled'], function(result) {
    const settings = result.darkModeSettings || {};
    currentSettings = {
      autoEnable: settings.autoEnable || false,
      colorTheme: settings.colorTheme || DEFAULT_THEME,
      colors: settings.colors || null,
      disabledSites: settings.disabledSites || [],
      siteExceptions: settings.siteExceptions || {},
      customThemes: settings.customThemes || {}
    };

    disabledSites = currentSettings.disabledSites;
    siteExceptions = currentSettings.siteExceptions;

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
  }
  if (colors.link) {
    currentTheme.base.link = colors.link;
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

// Check if current site is disabled
function isSiteDisabled() {
  const hostname = window.location.hostname.replace('www.', '');
  return disabledSites.some(site => hostname.includes(site));
}

// Get exceptions for current site
function getSiteExceptions() {
  const hostname = window.location.hostname.replace('www.', '');

  // Check settings-based exceptions
  for (const site in siteExceptions) {
    if (hostname.includes(site)) {
      return {
        skipIds: [],
        skipClasses: [],
        skipSelectors: siteExceptions[site] || []
      };
    }
  }

  // Built-in exceptions
  const BUILTIN_EXCEPTIONS = {
    'boardgamearena.com': {
      skipIds: ['game_play_area'],
      skipClasses: [],
      skipSelectors: []
    }
  };

  for (const site in BUILTIN_EXCEPTIONS) {
    if (hostname.includes(site)) {
      return BUILTIN_EXCEPTIONS[site];
    }
  }

  return { skipIds: [], skipClasses: [], skipSelectors: [] };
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

function getTextColor(element) {
  const computed = window.getComputedStyle(element);
  return computed.color;
}

function getGradientString(element) {
  const computed = window.getComputedStyle(element);
  return computed.backgroundImage;
}

// Shift text color to dark mode equivalent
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
    newColor = currentTheme.base.text;
  } else {
    const accentName = hueToAccentName(hsl.h);
    newColor = currentTheme.textAccents[accentName] || currentTheme.base.text;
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
    const accentName = hueToAccentName(hsl.h);
    newColor = currentTheme.accents[accentName] || darkestBase;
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

  let colorIndex = 0;
  return gradientStr.replace(colorRegex, (match) => {
    colorIndex++;
    const color = parseColor(match);
    if (color) {
      const hsl = rgbToHsl(color.r, color.g, color.b);
      if (hsl.s > 0.2 && hsl.h >= 180 && hsl.h < 260) {
        return colorIndex % 2 === 1 ? currentTheme.accents.blue : currentTheme.accents.violet;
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

    const depth = getDepthLevel(element);
    const hasBackground = hasVisibleBackground(element);
    const bgColor = getBackgroundColor(element);
    const hasGrad = hasGradient(element);

    if ((hasBackground && isLightBackground(bgColor)) || hasGrad) {
      applyDarkModeToElement(element, depth, hasGrad);
    }

    applyTextShift(element);
  });

  startObserver();
}

function applyDarkModeToElement(element, depth, removeGradient) {
  if (element.classList.contains('dm-element')) return;

  if (depth === undefined) {
    depth = getDepthLevel(element);
  }

  if (removeGradient === undefined) {
    removeGradient = hasGradient(element);
  }

  // Check if this is a button-like element (link with background, button, etc.)
  const tagName = element.tagName;
  const isButtonLike = tagName === 'BUTTON' ||
                       element.classList.contains('btn') ||
                       element.classList.contains('bgabutton') ||
                       (tagName === 'A' && (hasVisibleBackground(element) || removeGradient));

  const depthIndex = getDepthIndex(depth);
  const colors = currentTheme.depths[depthIndex];

  element.setAttribute('data-dm-original-bg', element.style.backgroundColor || '');
  element.setAttribute('data-dm-original-color', element.style.color || '');
  element.setAttribute('data-dm-original-border', element.style.borderColor || '');

  if (removeGradient) {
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
}

function applyTextShift(element) {
  if (element.classList.contains('dm-text-shifted') || element.classList.contains('dm-element')) return;

  const inlineColor = element.style.color;
  element.setAttribute('data-dm-original-color', inlineColor || '');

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
      element.setAttribute('data-dm-original-btn-bg', element.style.backgroundColor || '');
      element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');

      if (linkHasGradient) {
        const originalGradient = getGradientString(element);
        element.setAttribute('data-dm-original-gradient', originalGradient);
        const convertedGradient = convertButtonGradient(originalGradient);
        element.style.setProperty('background-image', convertedGradient, 'important');
        element.style.setProperty('background-color', currentTheme.base.button, 'important');
        element.classList.add('dm-has-gradient');
      } else {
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
    element.setAttribute('data-dm-original-btn-bg', element.style.backgroundColor || '');
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');

    // Check if button has gradient
    const buttonHasGradient = hasGradient(element);
    if (buttonHasGradient) {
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
}

// MutationObserver for dynamic content
let observer = null;

function startObserver() {
  if (observer) return;

  observer = new MutationObserver((mutations) => {
    if (!document.documentElement.classList.contains('dark-mode-extension')) return;

    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;

        processElement(node);
        node.querySelectorAll && node.querySelectorAll('*').forEach(processElement);
      });
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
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

  const hasBackground = hasVisibleBackground(element);
  const bgColor = getBackgroundColor(element);
  const hasGrad = hasGradient(element);

  if ((hasBackground && isLightBackground(bgColor)) || hasGrad) {
    applyDarkModeToElement(element, undefined, hasGrad);
  }

  applyTextShift(element);
}

function disableDarkMode() {
  document.documentElement.classList.remove('dark-mode-extension');

  stopObserver();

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

    if (element.classList.contains('dm-base') || element.classList.contains('dm-has-gradient')) {
      if (originalBgImage) {
        element.style.backgroundImage = originalBgImage;
      } else {
        element.style.removeProperty('background-image');
      }
      element.classList.remove('dm-has-gradient');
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
}
