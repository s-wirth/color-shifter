// Built-in exceptions (always applied, shown in UI but not removable)
const BUILTIN_EXCEPTIONS = {
};

// Default settings
const DEFAULT_SETTINGS = {
  autoEnable: false,
  colorTheme: 'purple',
  shiftStrength: 50,
  processBackgroundImages: false,
  bgImageMode: 'colorShift',
  bgImageIntensity: 50,
  colors: {
    bgDark: '#0d1117',
    bgLight: '#1c2333',
    text: '#abaac2',
    link: '#a29bfe',
    cta: '#6c71c4',
    accent: '#6c71c4',
    tertiary: '#4a4a6a'
  },
  customColors: null,  // Stores unsaved custom colors
  disabledSites: [],
  siteExceptions: {},
  customRules: {},  // { "domain.com": [{ selector: "#id", mode: "invert", intensity: 100 }] }
  customThemes: {}
};

// Built-in theme presets
const BUILTIN_PRESETS = {
  purple: {
    bgDark: '#0d1117',
    bgLight: '#1c2333',
    text: '#abaac2',
    link: '#a29bfe',
    cta: '#6c71c4',
    accent: '#6c71c4',
    tertiary: '#4a4a6a'
  },
  solarized: {
    bgDark: '#002b36',
    bgLight: '#073642',
    text: '#839496',
    link: '#268bd2',
    cta: '#2aa198',
    accent: '#2aa198',
    tertiary: '#1a5a5a'
  },
  midnight: {
    bgDark: '#0a0a0f',
    bgLight: '#151520',
    text: '#b0b0c0',
    link: '#5599ff',
    cta: '#4488ee',
    accent: '#4488ee',
    tertiary: '#2a3a5a'
  },
  forest: {
    bgDark: '#0d1210',
    bgLight: '#1a2420',
    text: '#a8b5a0',
    link: '#7cb87c',
    cta: '#5a9a5a',
    accent: '#5a9a5a',
    tertiary: '#3a5a4a'
  }
};

let currentSettings = { ...DEFAULT_SETTINGS };
let editingTheme = null;  // Track which named theme is being edited

// Get all presets (built-in + custom)
function getAllPresets() {
  return { ...BUILTIN_PRESETS, ...(currentSettings.customThemes || {}) };
}

// Load settings on page load
document.addEventListener('DOMContentLoaded', function() {
  loadSettings();
  initColorWheel();
});

function loadSettings() {
  chrome.storage.sync.get(['darkModeSettings'], function(result) {
    if (result.darkModeSettings) {
      currentSettings = { ...DEFAULT_SETTINGS, ...result.darkModeSettings };
    }
    applySettingsToUI();
  });
}

function applySettingsToUI() {
  // General
  document.getElementById('autoEnable').checked = currentSettings.autoEnable;

  // Shift strength
  const shiftStrength = currentSettings.shiftStrength !== undefined ? currentSettings.shiftStrength : 50;
  document.getElementById('shiftStrength').value = shiftStrength;
  document.getElementById('shiftStrengthValue').textContent = shiftStrength + '%';

  // Background images
  const processBackgroundImages = currentSettings.processBackgroundImages || false;
  document.getElementById('processBackgroundImages').checked = processBackgroundImages;
  document.getElementById('bgImageOptions').classList.toggle('visible', processBackgroundImages);

  const bgImageMode = currentSettings.bgImageMode || 'colorShift';
  document.getElementById('bgImageMode').value = bgImageMode;

  const bgImageIntensity = currentSettings.bgImageIntensity !== undefined ? currentSettings.bgImageIntensity : 50;
  document.getElementById('bgImageIntensity').value = bgImageIntensity;
  document.getElementById('bgImageIntensityValue').textContent = bgImageIntensity + '%';

  // Update filter preview (delayed to ensure function is defined)
  setTimeout(updateFilterPreview, 0);

  // Set editing theme if currently on a named custom theme
  if (currentSettings.colorTheme.startsWith('custom_')) {
    editingTheme = currentSettings.colorTheme.substring(7);
  } else {
    editingTheme = null;
  }

  // Rebuild theme dropdown with custom themes
  rebuildThemeDropdown();
  document.getElementById('colorTheme').value = currentSettings.colorTheme;

  // Colors (merge with defaults for any missing values)
  const colors = { ...DEFAULT_SETTINGS.colors, ...currentSettings.colors };
  setColorPicker('colorBgDark', colors.bgDark);
  setColorPicker('colorBgLight', colors.bgLight);
  setColorPicker('colorTertiary', colors.tertiary);
  setColorPicker('colorText', colors.text);
  setColorPicker('colorLink', colors.link);
  setColorPicker('colorCta', colors.cta);
  setColorPicker('colorAccent', colors.accent);

  // Update shift value based on primary color
  updateShiftValue();

  // Apply theme to settings page
  applyThemeToPage(colors);

  // Hide save theme row initially
  updateSaveThemeVisibility();

  // Render lists
  renderDisabledSites();
  renderExceptions();
  renderCustomRules();
}

// Apply current theme colors to the settings page itself
function applyThemeToPage(colors) {
  const root = document.documentElement;
  root.style.setProperty('--bg-dark', colors.bgDark);
  root.style.setProperty('--bg-light', colors.bgLight);
  root.style.setProperty('--text', colors.text);
  root.style.setProperty('--link', colors.link);
  root.style.setProperty('--cta', colors.cta);
  root.style.setProperty('--accent', colors.accent);
  root.style.setProperty('--tertiary', colors.tertiary);
}

// Rebuild theme dropdown to include custom themes
function rebuildThemeDropdown() {
  const select = document.getElementById('colorTheme');
  const currentValue = select.value;

  // Clear all options
  select.innerHTML = '';

  // Add built-in themes
  const builtinOptions = [
    { value: 'purple', label: 'Purple/Blue (Default)' },
    { value: 'solarized', label: 'Solarized Dark' },
    { value: 'midnight', label: 'Midnight' },
    { value: 'forest', label: 'Forest' }
  ];

  builtinOptions.forEach(opt => {
    const option = document.createElement('option');
    option.value = opt.value;
    option.textContent = opt.label;
    select.appendChild(option);
  });

  // Add saved custom themes
  const customThemes = currentSettings.customThemes || {};
  const hasCustomThemes = Object.keys(customThemes).length > 0;
  const isCurrentlyCustom = currentSettings.colorTheme === 'custom';
  const hasCustomColors = currentSettings.customColors !== null;

  if (hasCustomThemes || isCurrentlyCustom || hasCustomColors) {
    const separator = document.createElement('option');
    separator.disabled = true;
    separator.textContent = '──────────';
    select.appendChild(separator);
  }

  // Add "Custom" option (shown if has custom colors or currently using custom)
  const customOption = document.createElement('option');
  customOption.value = 'custom';
  customOption.textContent = 'Custom';
  customOption.id = 'customThemeOption';
  if (!isCurrentlyCustom && !hasCustomColors) {
    customOption.disabled = true;
    customOption.hidden = true;
  }
  select.appendChild(customOption);

  // Add named custom themes
  Object.keys(customThemes).forEach(name => {
    const option = document.createElement('option');
    option.value = 'custom_' + name;
    option.textContent = name;
    select.appendChild(option);
  });

  // Restore selection
  if (currentValue) {
    select.value = currentValue;
  }
}

// Check if current colors match any preset
function colorsMatchPreset(presetName) {
  const presets = getAllPresets();
  let preset;

  if (presetName.startsWith('custom_')) {
    const customName = presetName.substring(7);
    preset = currentSettings.customThemes[customName];
  } else {
    preset = presets[presetName];
  }

  if (!preset) return false;

  const colors = currentSettings.colors;
  return colors.bgDark === preset.bgDark &&
         colors.bgLight === preset.bgLight &&
         colors.text === preset.text &&
         colors.link === preset.link &&
         colors.cta === preset.cta &&
         colors.accent === preset.accent &&
         colors.tertiary === preset.tertiary;
}

// Show/hide the save theme row based on whether colors are customized
function updateSaveThemeVisibility() {
  const saveRow = document.getElementById('saveThemeRow');
  const saveNewRow = document.getElementById('saveNewThemeRow');
  const updateRow = document.getElementById('updateThemeRow');
  const customOption = document.getElementById('customThemeOption');
  const themeSelect = document.getElementById('colorTheme');

  // Check if current colors match the selected theme
  const isCustomized = !colorsMatchPreset(currentSettings.colorTheme);
  const hasCustomColors = currentSettings.customColors !== null;

  if (isCustomized) {
    saveRow.style.display = 'block';

    // Check if we're editing a named custom theme
    if (editingTheme) {
      saveNewRow.style.display = 'none';
      updateRow.style.display = 'block';
      document.getElementById('editingThemeName').textContent = editingTheme;
      // Keep the dropdown on the named theme
    } else {
      saveNewRow.style.display = 'block';
      updateRow.style.display = 'none';
      customOption.hidden = false;
      customOption.disabled = false;
      themeSelect.value = 'custom';
      currentSettings.colorTheme = 'custom';
    }
  } else {
    // Colors match current preset - hide save row but keep Custom option if colors exist
    saveRow.style.display = 'none';
    // Don't reset editingTheme here - keep tracking which theme we're on
    if (!hasCustomColors) {
      customOption.hidden = true;
      customOption.disabled = true;
    }
  }
}

function setColorPicker(id, value) {
  document.getElementById(id).value = value;
  document.getElementById(id + 'Hex').textContent = value;

  // Update HSB value
  const hsbElement = document.getElementById(id + 'Hsb');
  if (hsbElement) {
    const hsb = hexToHsb(value);
    hsbElement.textContent = `${hsb.h}° ${hsb.s}% ${hsb.b}%`;
  }
}

// Convert hex to HSB (Hue, Saturation, Brightness)
function hexToHsb(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return { h: 0, s: 0, b: 0 };

  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    b: Math.round(v * 100)
  };
}

// Convert hex to RGB
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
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
  return { h: h * 360, s, l };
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

// Update shift value based on primary color's hue
function updateShiftValue() {
  const primaryHex = document.getElementById('colorBgDark').value;
  const rgb = hexToRgb(primaryHex);
  if (rgb) {
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    // Use the hue with full saturation (100%) and brightness (50% lightness)
    const shiftHex = hslToHex(hsl.h, 1, 0.5);

    // Update shift value color picker
    document.getElementById('colorShiftValue').value = shiftHex;
    document.getElementById('colorShiftValueHex').textContent = shiftHex;
    document.getElementById('colorShiftValueHsb').textContent = `${Math.round(hsl.h)}° 100% 100%`;

    // Update color wheel selector
    updateWheelSelector(hsl.h, shiftHex);
  }
}

// Store current selected hue for recalculation
let currentSelectedHue = 240;

// Get shift strength from settings (0-1)
function getShiftStrength() {
  const slider = document.getElementById('shiftStrength');
  return slider ? parseInt(slider.value) / 100 : 0.5;
}

// Lerp hue toward base hue (handles wrapping around 360)
function lerpHue(fromHue, toHue, strength) {
  // Calculate shortest path around the circle
  let diff = toHue - fromHue;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;

  let newHue = fromHue + diff * strength;
  if (newHue < 0) newHue += 360;
  if (newHue >= 360) newHue -= 360;
  return newHue;
}

// Update wheel selector position and colors
function updateWheelSelector(hue, hexColor) {
  currentSelectedHue = hue;

  const wheel = document.getElementById('colorWheel');
  const selector = document.getElementById('colorWheelSelector');
  const wheelRadius = wheel.offsetWidth / 2;
  const selectorRadius = wheelRadius * 0.75; // Position on the color ring

  // Convert hue to angle (0 degrees = right, going clockwise)
  // CSS conic-gradient starts at top (12 o'clock), so adjust
  const angleRad = ((hue - 90) * Math.PI) / 180;
  const x = wheelRadius + selectorRadius * Math.cos(angleRad);
  const y = wheelRadius + selectorRadius * Math.sin(angleRad);

  selector.style.left = x + 'px';
  selector.style.top = y + 'px';
  selector.style.backgroundColor = hexColor;

  // Update selected color display
  document.getElementById('selectedColorCircle').style.backgroundColor = hexColor;
  document.getElementById('selectedColorHex').textContent = hexColor;
  document.getElementById('selectedColorHsb').textContent = `${Math.round(hue)}° 100% 100%`;

  // Calculate and display shifted color
  updateShiftedColor(hue);
}

// Update the shifted color based on selected hue and base hue
function updateShiftedColor(selectedHue) {
  // Get base hue from primary color
  const primaryHex = document.getElementById('colorBgDark').value;
  const rgb = hexToRgb(primaryHex);
  if (!rgb) return;

  const baseHsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const baseHue = baseHsl.h;

  // Lerp selected hue toward base hue using dynamic strength
  const strength = getShiftStrength();
  const shiftedHue = lerpHue(selectedHue, baseHue, strength);
  const shiftedHex = hslToHex(shiftedHue, 1, 0.5);

  // Update shifted color display
  document.getElementById('shiftedColorCircle').style.backgroundColor = shiftedHex;
  document.getElementById('shiftedColorHex').textContent = shiftedHex;
  document.getElementById('shiftedColorHsb').textContent = `${Math.round(shiftedHue)}° 100% 100%`;
}

// Handle color wheel click
function initColorWheel() {
  const wheel = document.getElementById('colorWheel');

  // Initialize with random hue
  const randomHue = Math.floor(Math.random() * 360);
  const randomHexColor = hslToHex(randomHue, 1, 0.5);
  currentSelectedHue = randomHue;

  // Delay to ensure DOM is ready
  setTimeout(() => {
    updateWheelSelector(randomHue, randomHexColor);
  }, 10);

  wheel.addEventListener('click', function(e) {
    const rect = wheel.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const clickX = e.clientX - rect.left - centerX;
    const clickY = e.clientY - rect.top - centerY;

    // Calculate angle from center (in degrees)
    let angle = Math.atan2(clickY, clickX) * (180 / Math.PI);
    // Adjust for CSS conic-gradient starting at top
    let hue = (angle + 90 + 360) % 360;

    // Get color at this hue
    const hexColor = hslToHex(hue, 1, 0.5);

    // Update selector and display
    updateWheelSelector(hue, hexColor);
  });
}

function saveSettings() {
  chrome.storage.sync.set({ darkModeSettings: currentSettings }, function() {
    showSaveStatus();
    notifyContentScripts();
  });
}

// Notify all tabs that settings have changed
function notifyContentScripts() {
  chrome.tabs.query({}, function(tabs) {
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, { action: 'settingsUpdated' }).catch(() => {
        // Tab may not have content script loaded, ignore
      });
    });
  });
}

function showSaveStatus() {
  const status = document.getElementById('saveStatus');
  status.classList.add('show');
  setTimeout(() => status.classList.remove('show'), 2000);
}

// General settings handlers
document.getElementById('autoEnable').addEventListener('change', function() {
  currentSettings.autoEnable = this.checked;
  saveSettings();
});

document.getElementById('colorTheme').addEventListener('change', function() {
  const value = this.value;
  const previousTheme = currentSettings.colorTheme;

  // Save current colors if switching away from custom
  if (previousTheme === 'custom') {
    currentSettings.customColors = { ...currentSettings.colors };
  }

  // Reset editing state
  editingTheme = null;

  currentSettings.colorTheme = value;

  let preset;
  if (value === 'custom') {
    // Restore saved custom colors
    if (currentSettings.customColors) {
      preset = currentSettings.customColors;
    }
  } else if (value.startsWith('custom_')) {
    const customName = value.substring(7);
    preset = currentSettings.customThemes[customName];
    // Track that we're now on a named custom theme (for editing)
    editingTheme = customName;
  } else {
    preset = BUILTIN_PRESETS[value];
  }

  if (preset) {
    currentSettings.colors = { ...preset };
    applySettingsToUI();
  }
  saveSettings();
});

// Color picker handlers
['colorBgDark', 'colorBgLight', 'colorTertiary', 'colorText', 'colorLink', 'colorCta', 'colorAccent'].forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener('input', function() {
    const key = id.replace('color', '').replace(/^./, c => c.toLowerCase());
    const colorKey = key === 'bgdark' ? 'bgDark' : key === 'bglight' ? 'bgLight' : key;
    currentSettings.colors[colorKey] = this.value;
    document.getElementById(id + 'Hex').textContent = this.value;

    // Update HSB value
    const hsbElement = document.getElementById(id + 'Hsb');
    if (hsbElement) {
      const hsb = hexToHsb(this.value);
      hsbElement.textContent = `${hsb.h}° ${hsb.s}% ${hsb.b}%`;
    }

    // Update shift value and shifted color when primary color changes
    if (id === 'colorBgDark') {
      updateShiftValue();
      updateShiftedColor(currentSelectedHue);
    }

    // Also update customColors to persist custom theme
    currentSettings.customColors = { ...currentSettings.colors };

    applyThemeToPage(currentSettings.colors);
    updateSaveThemeVisibility();
    saveSettings();
  });
});

// Shift strength slider handler
document.getElementById('shiftStrength').addEventListener('input', function() {
  document.getElementById('shiftStrengthValue').textContent = this.value + '%';
  currentSettings.shiftStrength = parseInt(this.value);
  updateShiftedColor(currentSelectedHue);
  saveSettings();
});

// Update filter preview samples
function updateFilterPreview() {
  const mode = document.getElementById('bgImageMode').value;
  const intensity = parseInt(document.getElementById('bgImageIntensity').value) / 100;
  const colors = currentSettings.colors || {};
  const bgDark = colors.bgDark || '#0d1117';

  // Calculate base hue from primary color
  let baseHue = 220;
  const match = bgDark.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (match) {
    const r = parseInt(match[1], 16) / 255;
    const g = parseInt(match[2], 16) / 255;
    const b = parseInt(match[3], 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max !== min) {
      const d = max - min;
      let h;
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
      baseHue = h * 360;
    }
  }

  let filterValue = '';
  switch (mode) {
    case 'colorShift': {
      const hueRotate = (baseHue - 180) * intensity;
      const invertAmount = 0.85 + (0.15 * intensity);
      const saturateAmount = 0.8 + (0.4 * intensity);
      filterValue = `invert(${invertAmount}) hue-rotate(${hueRotate}deg) saturate(${saturateAmount}) brightness(0.9)`;
      break;
    }
    case 'colorOverlay': {
      // Sepia creates a brown base, then hue-rotate shifts to target color
      // Sepia's base hue is ~30deg, so we rotate from there to target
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
  }

  document.getElementById('previewIcon').style.filter = filterValue;
  document.getElementById('previewAvatar').style.filter = filterValue;
  document.getElementById('previewBadge').style.filter = filterValue;

  // Show/hide shift color circle based on mode
  const shiftCircle = document.getElementById('bgShiftColorCircle');
  if (mode === 'colorShift' || mode === 'colorOverlay') {
    // Convert hue to HSL color at full saturation/brightness
    const shiftColor = `hsl(${baseHue}, 100%, 50%)`;
    shiftCircle.style.backgroundColor = shiftColor;
    shiftCircle.style.display = 'block';
  } else {
    shiftCircle.style.display = 'none';
  }
}

// Background image processing toggle
document.getElementById('processBackgroundImages').addEventListener('change', function() {
  currentSettings.processBackgroundImages = this.checked;
  document.getElementById('bgImageOptions').classList.toggle('visible', this.checked);
  if (this.checked) updateFilterPreview();
  saveSettings();
});

// Background image mode dropdown
document.getElementById('bgImageMode').addEventListener('change', function() {
  currentSettings.bgImageMode = this.value;
  updateFilterPreview();
  saveSettings();
});

// Background image intensity slider
document.getElementById('bgImageIntensity').addEventListener('input', function() {
  document.getElementById('bgImageIntensityValue').textContent = this.value + '%';
  currentSettings.bgImageIntensity = parseInt(this.value);
  updateFilterPreview();
  saveSettings();
});

// Save custom theme handler
document.getElementById('saveCustomTheme').addEventListener('click', function() {
  const nameInput = document.getElementById('customThemeName');
  const name = nameInput.value.trim();

  if (!name) {
    alert('Please enter a theme name');
    return;
  }

  // Check if name conflicts with built-in themes
  if (BUILTIN_PRESETS[name.toLowerCase()]) {
    alert('Cannot use a built-in theme name');
    return;
  }

  // Save the custom theme
  if (!currentSettings.customThemes) {
    currentSettings.customThemes = {};
  }

  currentSettings.customThemes[name] = { ...currentSettings.colors };
  currentSettings.colorTheme = 'custom_' + name;
  currentSettings.customColors = null;  // Clear unsaved custom colors

  nameInput.value = '';
  editingTheme = null;
  rebuildThemeDropdown();
  document.getElementById('colorTheme').value = currentSettings.colorTheme;
  updateSaveThemeVisibility();
  saveSettings();
});

// Update existing theme handler
document.getElementById('updateExistingTheme').addEventListener('click', function() {
  if (!editingTheme) return;

  currentSettings.customThemes[editingTheme] = { ...currentSettings.colors };
  currentSettings.colorTheme = 'custom_' + editingTheme;

  rebuildThemeDropdown();
  document.getElementById('colorTheme').value = currentSettings.colorTheme;
  updateSaveThemeVisibility();
  saveSettings();
});

// Save as duplicate theme handler
document.getElementById('saveDuplicateTheme').addEventListener('click', function() {
  const nameInput = document.getElementById('duplicateThemeName');
  const name = nameInput.value.trim();

  if (!name) {
    alert('Please enter a name for the new theme');
    return;
  }

  if (BUILTIN_PRESETS[name.toLowerCase()]) {
    alert('Cannot use a built-in theme name');
    return;
  }

  if (!currentSettings.customThemes) {
    currentSettings.customThemes = {};
  }

  currentSettings.customThemes[name] = { ...currentSettings.colors };
  currentSettings.colorTheme = 'custom_' + name;
  editingTheme = name;

  nameInput.value = '';
  rebuildThemeDropdown();
  document.getElementById('colorTheme').value = currentSettings.colorTheme;
  updateSaveThemeVisibility();
  saveSettings();
});

// Disabled sites handlers
document.getElementById('addDisabledSite').addEventListener('click', function() {
  const input = document.getElementById('newDisabledSite');
  const site = input.value.trim().toLowerCase();
  if (site && !currentSettings.disabledSites.includes(site)) {
    currentSettings.disabledSites.push(site);
    input.value = '';
    renderDisabledSites();
    saveSettings();
  }
});

document.getElementById('newDisabledSite').addEventListener('keypress', function(e) {
  if (e.key === 'Enter') {
    document.getElementById('addDisabledSite').click();
  }
});

function renderDisabledSites() {
  const list = document.getElementById('disabledSitesList');
  list.innerHTML = '';
  currentSettings.disabledSites.forEach((site, index) => {
    const item = document.createElement('div');
    item.className = 'exception-item';
    item.innerHTML = `
      <code>${site}</code>
      <button class="btn btn-danger" data-index="${index}">Remove</button>
    `;
    item.querySelector('button').addEventListener('click', function() {
      currentSettings.disabledSites.splice(index, 1);
      renderDisabledSites();
      saveSettings();
    });
    list.appendChild(item);
  });
}

// Element exceptions handlers
document.getElementById('addException').addEventListener('click', function() {
  const siteInput = document.getElementById('newExceptionSite');
  const selectorInput = document.getElementById('newExceptionSelector');
  const site = siteInput.value.trim().toLowerCase();
  const selector = selectorInput.value.trim();

  if (site && selector) {
    if (!currentSettings.siteExceptions[site]) {
      currentSettings.siteExceptions[site] = [];
    }
    if (!currentSettings.siteExceptions[site].includes(selector)) {
      currentSettings.siteExceptions[site].push(selector);
      siteInput.value = '';
      selectorInput.value = '';
      renderExceptions();
      saveSettings();
    }
  }
});

function renderExceptions() {
  const list = document.getElementById('exceptionsList');
  list.innerHTML = '';

  // Show built-in exceptions first (not removable)
  Object.entries(BUILTIN_EXCEPTIONS).forEach(([site, config]) => {
    const allSelectors = [
      ...(config.skipIds || []).map(id => `#${id}`),
      ...(config.skipClasses || []).map(cls => `.${cls}`),
      ...(config.skipSelectors || [])
    ];
    allSelectors.forEach(selector => {
      const item = document.createElement('div');
      item.className = 'exception-item';
      item.innerHTML = `
        <div><code>${site}</code> → <code>${selector}</code></div>
        <span style="color: #888; font-size: 12px;">built-in</span>
      `;
      list.appendChild(item);
    });
  });

  // Show user-defined exceptions (removable)
  Object.entries(currentSettings.siteExceptions).forEach(([site, selectors]) => {
    selectors.forEach((selector, index) => {
      const item = document.createElement('div');
      item.className = 'exception-item';
      item.innerHTML = `
        <div><code>${site}</code> → <code>${selector}</code></div>
        <button class="btn btn-danger" data-site="${site}" data-index="${index}">Remove</button>
      `;
      item.querySelector('button').addEventListener('click', function() {
        currentSettings.siteExceptions[site].splice(index, 1);
        if (currentSettings.siteExceptions[site].length === 0) {
          delete currentSettings.siteExceptions[site];
        }
        renderExceptions();
        saveSettings();
      });
      list.appendChild(item);
    });
  });
}

// Import/Export handlers
document.getElementById('exportSettings').addEventListener('click', function() {
  const blob = new Blob([JSON.stringify(currentSettings, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dark-mode-settings.json';
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('importSettings').addEventListener('click', function() {
  document.getElementById('importFile').click();
});

document.getElementById('importFile').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const imported = JSON.parse(e.target.result);
        currentSettings = { ...DEFAULT_SETTINGS, ...imported };
        applySettingsToUI();
        saveSettings();
      } catch (err) {
        alert('Failed to import settings: Invalid JSON file');
      }
    };
    reader.readAsText(file);
  }
});

document.getElementById('resetSettings').addEventListener('click', function() {
  if (confirm('Reset all settings to defaults? This cannot be undone.')) {
    currentSettings = { ...DEFAULT_SETTINGS };
    applySettingsToUI();
    saveSettings();
  }
});

// Custom Rules handlers
document.getElementById('newRuleIntensity').addEventListener('input', function() {
  document.getElementById('newRuleIntensityValue').textContent = this.value + '%';
});

document.getElementById('addCustomRule').addEventListener('click', function() {
  const siteInput = document.getElementById('newRuleSite');
  const selectorInput = document.getElementById('newRuleSelector');
  const modeSelect = document.getElementById('newRuleMode');
  const intensityInput = document.getElementById('newRuleIntensity');

  const site = siteInput.value.trim().toLowerCase();
  const selector = selectorInput.value.trim();
  const mode = modeSelect.value;
  const intensity = parseInt(intensityInput.value);

  if (!site || !selector) {
    alert('Please enter both domain and selector');
    return;
  }

  if (!currentSettings.customRules) {
    currentSettings.customRules = {};
  }
  if (!currentSettings.customRules[site]) {
    currentSettings.customRules[site] = [];
  }

  // Check for duplicate selector on same site
  const exists = currentSettings.customRules[site].some(r => r.selector === selector);
  if (exists) {
    alert('A rule for this selector already exists on this domain');
    return;
  }

  currentSettings.customRules[site].push({ selector, mode, intensity });

  // Reset form
  siteInput.value = '';
  selectorInput.value = '';
  modeSelect.value = 'invert';
  intensityInput.value = 100;
  document.getElementById('newRuleIntensityValue').textContent = '100%';

  renderCustomRules();
  saveSettings();
});

// Mode display names
const MODE_NAMES = {
  invert: 'Invert',
  colorShift: 'Color shift',
  colorOverlay: 'Color overlay',
  grayscale: 'Grayscale',
  darken: 'Darken',
  sepia: 'Sepia',
  none: 'Skip'
};

function renderCustomRules() {
  const list = document.getElementById('customRulesList');
  list.innerHTML = '';

  const rules = currentSettings.customRules || {};

  Object.entries(rules).forEach(([site, siteRules]) => {
    siteRules.forEach((rule, index) => {
      const item = document.createElement('div');
      item.className = 'rule-item';
      item.innerHTML = `
        <div class="rule-item-info">
          <div class="rule-item-main">
            <code>${site}</code> → <code>${rule.selector}</code>
          </div>
          <div class="rule-item-details">
            <span class="rule-mode-badge">${MODE_NAMES[rule.mode] || rule.mode}</span>
            ${rule.mode !== 'none' ? `<span style="margin-left: 8px;">${rule.intensity}%</span>` : ''}
          </div>
        </div>
        <button class="btn btn-danger" data-site="${site}" data-index="${index}">Remove</button>
      `;
      item.querySelector('button').addEventListener('click', function() {
        const targetSite = this.getAttribute('data-site');
        const targetIndex = parseInt(this.getAttribute('data-index'));
        currentSettings.customRules[targetSite].splice(targetIndex, 1);
        if (currentSettings.customRules[targetSite].length === 0) {
          delete currentSettings.customRules[targetSite];
        }
        renderCustomRules();
        saveSettings();
      });
      list.appendChild(item);
    });
  });
}
