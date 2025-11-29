document.addEventListener('DOMContentLoaded', function() {
  const toggle = document.getElementById('darkModeToggle');

  // Load saved state
  chrome.storage.sync.get(['darkModeEnabled'], function(result) {
    toggle.checked = result.darkModeEnabled || false;
  });

  // Handle toggle changes
  toggle.addEventListener('change', function() {
    const enabled = toggle.checked;

    // Save state
    chrome.storage.sync.set({ darkModeEnabled: enabled });

    // Send message to content script
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'toggleDarkMode',
        enabled: enabled
      });
    });
  });

  // Open settings page
  document.getElementById('openSettings').addEventListener('click', function() {
    chrome.runtime.openOptionsPage();
  });
});
