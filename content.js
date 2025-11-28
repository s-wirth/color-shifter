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

// Depth-based background colors (darkest to lightest)
const DEPTH_COLORS = [
  { bg: '#002b36', text: '#839496', border: '#073642' },  // depth 0 - darkest
  { bg: '#073642', text: '#93a1a1', border: '#586e75' },  // depth 1
  { bg: '#0a4552', text: '#93a1a1', border: '#586e75' },  // depth 2
  { bg: '#0d5462', text: '#93a1a1', border: '#657b83' },  // depth 3
  { bg: '#106372', text: '#eee8d5', border: '#657b83' },  // depth 4
  { bg: '#137282', text: '#eee8d5', border: '#839496' }   // depth 5 - lightest
];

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

const BASE_BACKGROUND = '#052134';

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

    const depth = getDepthLevel(element);
    const hasBackground = hasVisibleBackground(element);
    const bgColor = getBackgroundColor(element);

    const hasGrad = hasGradient(element);

    // Apply dark mode to elements with visible light backgrounds OR gradients
    if ((hasBackground && isLightBackground(bgColor)) || hasGrad) {
      applyDarkModeToElement(element, depth, hasGrad);
    }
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

  // Apply inline styles to guarantee override (beats any CSS specificity)
  element.style.setProperty('background-color', colors.bg, 'important');
  element.style.setProperty('color', colors.text, 'important');
  element.style.setProperty('border-color', colors.border, 'important');

  // Remove gradient if present (but not url() images like avatars)
  if (removeGradient) {
    element.setAttribute('data-dm-original-bg-image', element.style.backgroundImage || '');
    element.style.setProperty('background-image', 'none', 'important');
    element.classList.add('dm-has-gradient');
  }

  element.classList.add('dm-element');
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

  const hasBackground = hasVisibleBackground(element);
  const bgColor = getBackgroundColor(element);
  const hasGrad = hasGradient(element);

  if ((hasBackground && isLightBackground(bgColor)) || hasGrad) {
    applyDarkModeToElement(element, undefined, hasGrad);
  }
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
    element.classList.remove('dm-element');
    element.classList.remove('dm-base');
  });
}
