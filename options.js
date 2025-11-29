// Default settings
const DEFAULT_SETTINGS = {
  autoEnable: false,
  colorTheme: 'purple',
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
document.addEventListener('DOMContentLoaded', loadSettings);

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

  // Apply theme to settings page
  applyThemeToPage(colors);

  // Hide save theme row initially
  updateSaveThemeVisibility();

  // Render lists
  renderDisabledSites();
  renderExceptions();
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

    // Also update customColors to persist custom theme
    currentSettings.customColors = { ...currentSettings.colors };

    applyThemeToPage(currentSettings.colors);
    updateSaveThemeVisibility();
    saveSettings();
  });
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
