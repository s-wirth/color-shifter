# Dark Mode Toggle

A Chrome extension that applies dark mode to any website.

## Features

- Toggle dark mode on any webpage with one click
- Intelligent color conversion using a blue/purple palette
- Depth-based backgrounds for visual hierarchy
- Handles gradients and dynamic content
- Remembers your preference per session
- Site-specific exceptions to preserve certain elements

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked"
4. Select the `dark-mode-extension` folder

## Usage

Click the extension icon in your browser toolbar to open the popup, then toggle dark mode on or off.

## Site Exceptions

Some sites have elements that shouldn't be darkened (like game boards). These are configured in `content.js` under `SITE_EXCEPTIONS`:

```javascript
const SITE_EXCEPTIONS = {
  'boardgamearena.com': {
    skipIds: ['game_play_area'],
    skipClasses: [],
    skipSelectors: []
  }
};
```

To add exceptions for a new site, add an entry with:
- `skipIds`: Element IDs to skip
- `skipClasses`: CSS classes to skip
- `skipSelectors`: CSS selectors to skip

## Files

- `manifest.json` - Extension configuration
- `popup.html` / `popup.js` - Toggle interface
- `content.js` - Dark mode logic
- `dark-mode.css` - Base dark mode styles
- `color-themes.js` - Color palette definitions
