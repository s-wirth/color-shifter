// Default settings
const DEFAULT_SETTINGS = {
  autoEnable: false,
  colorTheme: 'purple',
  colors: {
    bgDark: '#0d1117',
    bgLight: '#1c2333',
    text: '#abaac2',
    link: '#a29bfe',
    accent: '#6c71c4'
  },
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
    accent: '#6c71c4'
  },
  solarized: {
    bgDark: '#002b36',
    bgLight: '#073642',
    text: '#839496',
    link: '#268bd2',
    accent: '#2aa198'
  },
  midnight: {
    bgDark: '#0a0a0f',
    bgLight: '#151520',
    text: '#b0b0c0',
    link: '#5599ff',
    accent: '#4488ee'
  },
  forest: {
    bgDark: '#0d1210',
    bgLight: '#1a2420',
    text: '#a8b5a0',
    link: '#7cb87c',
    accent: '#5a9a5a'
  }
};

let currentSettings = { ...DEFAULT_SETTINGS };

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

  // Rebuild theme dropdown with custom themes
  rebuildThemeDropdown();
  document.getElementById('colorTheme').value = currentSettings.colorTheme;

  // Colors
  const colors = currentSettings.colors || DEFAULT_SETTINGS.colors;
  setColorPicker('colorBgDark', colors.bgDark);
  setColorPicker('colorBgLight', colors.bgLight);
  setColorPicker('colorText', colors.text);
  setColorPicker('colorLink', colors.link);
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
  root.style.setProperty('--accent', colors.accent);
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

  // Add custom themes
  const customThemes = currentSettings.customThemes || {};
  if (Object.keys(customThemes).length > 0) {
    const separator = document.createElement('option');
    separator.disabled = true;
    separator.textContent = '──────────';
    select.appendChild(separator);

    Object.keys(customThemes).forEach(name => {
      const option = document.createElement('option');
      option.value = 'custom_' + name;
      option.textContent = name;
      select.appendChild(option);
    });
  }

  // Add "Custom" option (hidden until colors are modified)
  const customOption = document.createElement('option');
  customOption.value = 'custom';
  customOption.textContent = 'Custom';
  customOption.disabled = true;
  customOption.hidden = true;
  customOption.id = 'customThemeOption';
  select.appendChild(customOption);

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
         colors.accent === preset.accent;
}

// Show/hide the save theme row based on whether colors are customized
function updateSaveThemeVisibility() {
  const saveRow = document.getElementById('saveThemeRow');
  const customOption = document.getElementById('customThemeOption');
  const themeSelect = document.getElementById('colorTheme');

  // Check if current colors match the selected theme
  const isCustomized = !colorsMatchPreset(currentSettings.colorTheme);

  if (isCustomized) {
    saveRow.style.display = 'block';
    customOption.hidden = false;
    customOption.disabled = false;
    themeSelect.value = 'custom';
    currentSettings.colorTheme = 'custom';
  } else {
    saveRow.style.display = 'none';
    customOption.hidden = true;
    customOption.disabled = true;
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
  currentSettings.colorTheme = value;

  let preset;
  if (value.startsWith('custom_')) {
    const customName = value.substring(7);
    preset = currentSettings.customThemes[customName];
  } else if (value !== 'custom') {
    preset = BUILTIN_PRESETS[value];
  }

  if (preset) {
    currentSettings.colors = { ...preset };
    applySettingsToUI();
  }
  saveSettings();
});

// Color picker handlers
['colorBgDark', 'colorBgLight', 'colorText', 'colorLink', 'colorAccent'].forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener('input', function() {
    const key = id.replace('color', '').replace(/^./, c => c.toLowerCase());
    const colorKey = key === 'bgdark' ? 'bgDark' : key === 'bglight' ? 'bgLight' : key;
    currentSettings.colors[colorKey] = this.value;
    document.getElementById(id + 'Hex').textContent = this.value;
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
