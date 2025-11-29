// Site-specific exceptions - elements to skip
const SITE_EXCEPTIONS = {
  'boardgamearena.com': {
    skipIds: ['game_play_area'],
    skipClasses: [],
    skipSelectors: []
  }
  // Add more sites as needed:
  // 'example.com': { skipIds: [], skipClasses: [], skipSelectors: [] }
};

// Get current site exceptions
function getSiteExceptions() {
  const hostname = window.location.hostname.replace('www.', '');
  for (const site in SITE_EXCEPTIONS) {
    if (hostname.includes(site)) {
      return SITE_EXCEPTIONS[site];
    }
  }
  return { skipIds: [], skipClasses: [], skipSelectors: [] };
}

// Check if element should be skipped
function shouldSkipElement(element) {
  const exceptions = getSiteExceptions();

  // Check ID
  if (element.id && exceptions.skipIds.includes(element.id)) {
    return true;
  }

  // Check classes
  for (const cls of exceptions.skipClasses) {
    if (element.classList.contains(cls)) {
      return true;
    }
  }

  // Check selectors
  for (const selector of exceptions.skipSelectors) {
    if (element.matches(selector)) {
      return true;
    }
  }

  // Check if element is inside a skipped container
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

// Solarized Dark color palette
const SOLARIZED = {
  backgroundDark: '#002b36',
  backgroundHighlight: '#073642',
  commentGray: '#586e75',
  contentSecondary: '#657b83',
  contentPrimary: '#839496',
  contentEmphasis: '#93a1a1',
  backgroundLight: '#eee8d5',
  backgroundLightest: '#fdf6e3',
  yellow: '#b58900',
  orange: '#cb4b16',
  red: '#dc322f',
  magenta: '#d33682',
  violet: '#6c71c4',
  blue: '#268bd2',
  cyan: '#2aa198',
  green: '#859900'
};

// Depth-based background colors (darkest to lightest) - blue/purple base
const DEPTH_COLORS = [
  { bg: '#0d1117', text: '#abaac2', border: '#6c71c4' },  // depth 0 - near black with purple tint
  { bg: '#161b22', text: '#abaac2', border: '#6c71c4' },  // depth 1
  { bg: '#1c2333', text: '#b5b4cb', border: '#a29bfe' },  // depth 2
  { bg: '#242d44', text: '#b5b4cb', border: '#a29bfe' },  // depth 3
  { bg: '#2d3855', text: '#c0bfd4', border: '#d4a5ff' },  // depth 4
  { bg: '#364366', text: '#c0bfd4', border: '#d4a5ff' }   // depth 5 - lighter purple-blue
];

// Lighter text for buttons and headers
const BUTTON_TEXT_COLOR = '#d4d3e8';
const HEADER_TEXT_COLOR = '#d4d3e8';

// Check if dark mode is enabled on page load
chrome.storage.sync.get(['darkModeEnabled'], function(result) {
  if (result.darkModeEnabled) {
    enableDarkMode();
  }
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.action === 'toggleDarkMode') {
    if (request.enabled) {
      enableDarkMode();
    } else {
      disableDarkMode();
    }
  }
});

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
  const bgColor = computed.backgroundColor;
  return bgColor;
}

function isLightBackground(bgColor) {
  // Parse rgba/rgb color
  const match = bgColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
  if (!match) return false;

  const r = parseInt(match[1]);
  const g = parseInt(match[2]);
  const b = parseInt(match[3]);

  // Calculate relative luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}

function hasVisibleBackground(element) {
  const bgColor = getBackgroundColor(element);
  // Check if background is not transparent
  return bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'transparent';
}

function hasGradient(element) {
  const computed = window.getComputedStyle(element);
  const bg = computed.background;
  const bgImage = computed.backgroundImage;
  // Check for gradients only (not url() images like avatars)
  return bg.includes('gradient') || bgImage.includes('gradient');
}

function getTextColor(element) {
  const computed = window.getComputedStyle(element);
  return computed.color;
}

// Base light text color
const BASE_TEXT_COLOR = '#abaac2';

// Link colors - purple spectrum
const LINK_COLOR = '#a29bfe';
const LINK_HOVER_COLOR = '#d4a5ff';

// Shift any color to dark mode equivalent
function shiftTextColor(colorStr) {
  const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!match) return BASE_TEXT_COLOR;

  const r = parseInt(match[1]);
  const g = parseInt(match[2]);
  const b = parseInt(match[3]);
  const alpha = match[4] !== undefined ? parseFloat(match[4]) : 1;

  const hsl = rgbToHsl(r, g, b);
  const luminance = getLuminance(r, g, b);

  // Text accent colors - vibrant for dark backgrounds
  const textAccents = {
    red: '#ff6b6b',
    orange: '#ff9f43',
    copper: '#f0a500',
    cyan: '#4ecdc4',
    blue: '#54a0ff',
    violet: '#a29bfe',
    magenta: '#fd79a8'
  };

  let newColor;

  // If very low saturation (grey/white/black) → base light text
  if (hsl.s < 0.15) {
    newColor = BASE_TEXT_COLOR;
  } else {
    // Colorful - shift to matching accent
    const hue = hsl.h;
    if (hue >= 345 || hue < 15) {
      newColor = textAccents.red;
    } else if (hue >= 15 && hue < 45) {
      newColor = textAccents.orange;
    } else if (hue >= 45 && hue < 70) {
      newColor = textAccents.copper;
    } else if (hue >= 70 && hue < 160) {
      newColor = textAccents.magenta; // greens → magenta
    } else if (hue >= 160 && hue < 200) {
      newColor = textAccents.cyan;
    } else if (hue >= 200 && hue < 260) {
      newColor = textAccents.blue;
    } else if (hue >= 260 && hue < 300) {
      newColor = textAccents.violet;
    } else {
      newColor = textAccents.magenta;
    }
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

function getGradientString(element) {
  const computed = window.getComputedStyle(element);
  return computed.backgroundImage;
}

// Parse RGB/RGBA color and return {r, g, b, a}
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

// Calculate luminance of a color (0 = dark, 1 = light)
function getLuminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

// Convert RGB to HSL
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

// Map a color to appropriate dark mode color based on hue and saturation
function mapToSolarizedColor(colorStr, depthIndex) {
  const color = parseColor(colorStr);
  if (!color) return colorStr; // Can't parse, return original

  const hsl = rgbToHsl(color.r, color.g, color.b);
  const alpha = color.a;
  const luminance = getLuminance(color.r, color.g, color.b);

  // Accent colors - more vibrant/appealing for dark mode
  const accentColors = {
    red: '#dc322f',
    coral: '#e64a4a',
    orange: '#cb4b16',
    copper: '#b45a00',
    yellow: '#cb4b16',      // yellows → copper/orange
    green: '#d33682',       // greens → magenta (no swamp green)
    lime: '#6c71c4',        // lime greens → violet
    cyan: '#2aa198',
    blue: '#268bd2',
    violet: '#6c71c4',
    magenta: '#d33682'
  };

  // Darkest base for whites
  const darkestBase = '#0d1117';

  // Dark mode background gradient colors (ordered darkest to lightest) - darker blue/purple
  const darkGradientColors = [
    '#08090d', // darkest
    '#0d1117',
    '#12151c',
    '#171b24',
    '#1c2130',
    '#21263b'  // lightest dark
  ];

  let newColor;

  // White/very light colors → always darkest base (or transparent)
  if (luminance > 0.9 && hsl.s < 0.1) {
    newColor = darkestBase;
  }
  // Check if this is a saturated/accent color (saturation > 20%)
  else if (hsl.s > 0.2) {
    const hue = hsl.h;

    // Red range
    if (hue >= 345 || hue < 15) {
      newColor = accentColors.red;
    }
    // Orange range
    else if (hue >= 15 && hue < 40) {
      newColor = accentColors.orange;
    }
    // Yellow range → copper/orange (no muddy yellows)
    else if (hue >= 40 && hue < 70) {
      newColor = accentColors.copper;
    }
    // Yellow-green/lime → violet (avoid swamp)
    else if (hue >= 70 && hue < 100) {
      newColor = accentColors.violet;
    }
    // Green → magenta (avoid swamp green)
    else if (hue >= 100 && hue < 160) {
      newColor = accentColors.magenta;
    }
    // Cyan range
    else if (hue >= 160 && hue < 200) {
      newColor = accentColors.cyan;
    }
    // Blue range
    else if (hue >= 200 && hue < 260) {
      newColor = accentColors.blue;
    }
    // Violet range
    else if (hue >= 260 && hue < 300) {
      newColor = accentColors.violet;
    }
    // Magenta/pink range
    else {
      newColor = accentColors.magenta;
    }
  } else {
    // Neutral/desaturated color - map to background colors
    // Lighter neutrals → darker backgrounds
    let colorIndex;
    if (luminance > 0.85) {
      colorIndex = 0; // Very light → darkest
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
    newColor = darkGradientColors[colorIndex];
  }

  if (alpha < 1) {
    // Convert hex to rgba with original alpha
    const hex = newColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return newColor;
}

// Replace colors in gradient string with dark mode equivalents
function convertGradient(gradientStr, depthIndex) {
  // Match all rgb/rgba colors in the gradient
  const colorRegex = /rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*[\d.]+)?\)/g;

  let colorIndex = 0;
  return gradientStr.replace(colorRegex, (match) => {
    colorIndex++;
    // For button-like gradients, alternate between blue and dark purple
    const color = parseColor(match);
    if (color) {
      const hsl = rgbToHsl(color.r, color.g, color.b);
      // If it's a blue-ish gradient (buttons), use blue to purple
      if (hsl.s > 0.2 && hsl.h >= 180 && hsl.h < 260) {
        // Alternate colors in gradient: blue → dark purple
        return colorIndex % 2 === 1 ? '#268bd2' : '#702e92';
      }
    }
    return mapToSolarizedColor(match, depthIndex);
  });
}

const BASE_BACKGROUND = '#243042';

function enableDarkMode() {
  document.documentElement.classList.add('dark-mode-extension');

  // Reset base elements to flat background (remove gradients/images only on these)
  const baseElements = [document.documentElement, document.body, document.querySelector('main')].filter(Boolean);
  baseElements.forEach(element => {
    element.setAttribute('data-dm-original-bg', element.style.backgroundColor || '');
    element.setAttribute('data-dm-original-color', element.style.color || '');
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    element.style.setProperty('background-color', BASE_BACKGROUND, 'important');
    element.style.setProperty('background', BASE_BACKGROUND, 'important');
    element.style.setProperty('background-image', 'none', 'important');
    element.style.setProperty('color', SOLARIZED.contentPrimary, 'important');
    element.classList.add('dm-element', 'dm-base');
  });

  // Get all elements
  const allElements = document.querySelectorAll('*');

  allElements.forEach(element => {
    // Skip script, style, and other non-visual elements
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'META', 'LINK', 'HTML', 'BODY', 'MAIN'].includes(element.tagName)) {
      return;
    }

    // Skip site-specific exceptions
    if (shouldSkipElement(element)) {
      return;
    }

    const depth = getDepthLevel(element);
    const hasBackground = hasVisibleBackground(element);
    const bgColor = getBackgroundColor(element);

    const hasGrad = hasGradient(element);

    // Apply dark mode to elements with visible light backgrounds or gradients
    if ((hasBackground && isLightBackground(bgColor)) || hasGrad) {
      applyDarkModeToElement(element, depth, hasGrad);
    }

    // Shift text color for all text-containing elements
    applyTextShift(element);
  });

  // Start observing for dynamically added elements
  startObserver();
}

function applyDarkModeToElement(element, depth, removeGradient) {
  if (element.classList.contains('dm-element')) return; // Already processed

  // Calculate depth if not provided
  if (depth === undefined) {
    depth = getDepthLevel(element);
  }

  // Check for gradient if not provided
  if (removeGradient === undefined) {
    removeGradient = hasGradient(element);
  }

  // Assign depth class - closer to root (lower depth) gets darker background
  // Map depth to background levels (0-5, where 0 is darkest)
  let depthIndex;
  if (depth <= 3) {
    depthIndex = 0; // Darkest
  } else if (depth <= 6) {
    depthIndex = 1;
  } else if (depth <= 10) {
    depthIndex = 2;
  } else if (depth <= 15) {
    depthIndex = 3;
  } else if (depth <= 20) {
    depthIndex = 4;
  } else {
    depthIndex = 5; // Lightest dark background
  }

  const colors = DEPTH_COLORS[depthIndex];

  // Store original styles for restoration
  element.setAttribute('data-dm-original-bg', element.style.backgroundColor || '');
  element.setAttribute('data-dm-original-color', element.style.color || '');
  element.setAttribute('data-dm-original-border', element.style.borderColor || '');

  // Convert gradient colors if present (but not url() images like avatars)
  if (removeGradient) {
    const originalGradient = getGradientString(element);
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    element.setAttribute('data-dm-original-gradient', originalGradient);

    // Check if gradient has transparent colors - if so, keep background transparent
    const hasTransparentInGradient = originalGradient.includes('rgba') &&
      (originalGradient.includes(', 0)') || originalGradient.includes(',0)') || originalGradient.includes(', 0.'));

    if (hasTransparentInGradient) {
      // Don't set opaque background - let gradient transparency show through
      element.style.setProperty('background-color', 'transparent', 'important');
    } else {
      element.style.setProperty('background-color', colors.bg, 'important');
    }

    // Convert gradient colors to dark mode equivalents
    const convertedGradient = convertGradient(originalGradient, depthIndex);
    element.style.setProperty('background-image', convertedGradient, 'important');
    element.classList.add('dm-has-gradient');
  } else {
    // No gradient - apply solid background color
    element.style.setProperty('background-color', colors.bg, 'important');
  }

  // Apply text and border colors
  element.style.setProperty('color', colors.text, 'important');
  element.style.setProperty('border-color', colors.border, 'important');

  element.classList.add('dm-element');
}

// Shift text color for all elements
function applyTextShift(element) {
  // Skip if already processed or if already handled by applyDarkModeToElement
  if (element.classList.contains('dm-text-shifted') || element.classList.contains('dm-element')) return;

  // Store original inline color (if any)
  const inlineColor = element.style.color;
  element.setAttribute('data-dm-original-color', inlineColor || '');

  const tagName = element.tagName;
  const isButton = tagName === 'BUTTON' || element.classList.contains('btn') ||
                   element.classList.contains('bgabutton') || element.closest('button, .btn, .bgabutton');
  const isHeader = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(tagName);

  // Links - check computed color to see if it has a specific color
  if (tagName === 'A') {
    const computedColor = getTextColor(element);
    const parsedColor = parseColor(computedColor);

    // Check if link has a specific (saturated) color vs default blue/black
    let hasSpecificColor = false;
    if (parsedColor) {
      const hsl = rgbToHsl(parsedColor.r, parsedColor.g, parsedColor.b);
      // If saturated, it's a specific color (like player names)
      hasSpecificColor = hsl.s > 0.3;
    }

    if (hasSpecificColor) {
      // Link has specific color (like player names) - shift it
      const shiftedColor = shiftTextColor(computedColor);
      element.style.setProperty('color', shiftedColor, 'important');
    } else {
      // Generic link - use purple
      element.style.setProperty('color', LINK_COLOR, 'important');
    }
    element.classList.add('dm-text-shifted', 'dm-link');
  } else if (isButton) {
    // Buttons get lighter text
    element.style.setProperty('color', BUTTON_TEXT_COLOR, 'important');
    element.classList.add('dm-text-shifted');
  } else if (isHeader) {
    // Headers get lighter text
    element.style.setProperty('color', HEADER_TEXT_COLOR, 'important');
    element.classList.add('dm-text-shifted');
  } else if (inlineColor) {
    // Element has a specific inline color - shift it
    const shiftedColor = shiftTextColor(inlineColor);
    element.style.setProperty('color', shiftedColor, 'important');
    element.classList.add('dm-text-shifted');
  } else {
    // No inline color - just use base text color
    element.style.setProperty('color', BASE_TEXT_COLOR, 'important');
    element.classList.add('dm-text-shifted');
  }
}

// MutationObserver to handle dynamically added elements
let observer = null;

function startObserver() {
  if (observer) return; // Already observing

  observer = new MutationObserver((mutations) => {
    if (!document.documentElement.classList.contains('dark-mode-extension')) return;

    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;

        // Process the added element and its descendants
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

  // Skip site-specific exceptions
  if (shouldSkipElement(element)) {
    return;
  }

  const hasBackground = hasVisibleBackground(element);
  const bgColor = getBackgroundColor(element);
  const hasGrad = hasGradient(element);

  if ((hasBackground && isLightBackground(bgColor)) || hasGrad) {
    applyDarkModeToElement(element, undefined, hasGrad);
  }

  // Shift text color
  applyTextShift(element);
}

function disableDarkMode() {
  document.documentElement.classList.remove('dark-mode-extension');

  // Stop observing for dynamic elements
  stopObserver();

  // Remove all dark mode styles and restore originals
  const darkElements = document.querySelectorAll('.dm-element');
  darkElements.forEach(element => {
    // Restore original inline styles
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

    // Restore background-image for base elements and elements that had gradients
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

    // Clean up data attributes and class
    element.removeAttribute('data-dm-original-bg');
    element.removeAttribute('data-dm-original-color');
    element.removeAttribute('data-dm-original-border');
    element.removeAttribute('data-dm-original-bg-image');
    element.removeAttribute('data-dm-original-gradient');
    element.classList.remove('dm-element');
    element.classList.remove('dm-base');
  });

  // Restore all text color shifts
  const textShiftedElements = document.querySelectorAll('.dm-text-shifted');
  textShiftedElements.forEach(element => {
    const originalColor = element.getAttribute('data-dm-original-color');
    if (originalColor) {
      element.style.color = originalColor;
    } else {
      element.style.removeProperty('color');
    }
    element.removeAttribute('data-dm-original-color');
    element.classList.remove('dm-text-shifted', 'dm-link');
  });
}
