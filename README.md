# Dark Mode Extension

A Chrome extension that applies dark mode to any website with customizable color themes.

## Features

- **One-click toggle** - Enable/disable dark mode on any webpage
- **Custom color themes** - Full control over your color palette
- **Built-in presets** - Purple/Blue, Solarized Dark, Midnight, Forest
- **Save custom themes** - Create and save your own color schemes
- **Color shift** - Automatically shift page colors toward your theme hue
- **Background image processing** - Apply filters to icons, avatars, and decorative images
- **Depth-based backgrounds** - Visual hierarchy with layered background shades
- **Dynamic content support** - Handles content loaded after page load
- **Site exceptions** - Skip specific elements or entire sites

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked"
4. Select the `dark-mode-extension` folder

## Usage

Click the extension icon in your browser toolbar to toggle dark mode on or off.

Right-click the icon and select "Options" to customize settings.

## Settings

### General

- **Enable dark mode by default** - Auto-apply on all pages
- **Color theme** - Select a built-in preset or custom theme
- **Process background images** - Apply filters to background images

### Background Image Filters

When enabled, choose how to handle background images (icons, avatars, etc.):

| Mode | Description |
|------|-------------|
| Color shift | Shifts hues toward your theme color |
| Color overlay | Applies a monochromatic tint of your theme color |
| Invert | Flips light/dark colors |
| Grayscale | Removes color saturation |
| Darken | Reduces brightness only |
| Sepia | Applies a warm vintage tone |

Adjust intensity with the slider (0-100%).

### Color Palette

Customize your theme colors:

- **Primary** - Main page background
- **Secondary** - Cards, panels, nested containers
- **Tertiary** - Buttons and interactive elements
- **Contrast** - Text and labels
- **Highlight** - Links and clickable text
- **Call to Action** - Primary buttons
- **Accent** - Borders and focus states

### Color Shift

The color wheel visualizes how colors are shifted toward your theme:

- **Shift Value** - Target hue based on your primary color
- **Shift Strength** - How much to pull colors (0% = original, 100% = fully shifted)

### Site Exceptions

Configure in the Settings page:

- **Disabled Sites** - Domains where dark mode won't activate
- **Element Exceptions** - Skip specific elements (e.g., game boards, video players)

## Files

- `manifest.json` - Extension configuration
- `popup.html` / `popup.js` - Toggle interface
- `options.html` / `options.js` - Settings page
- `content.js` - Dark mode logic
- `color-themes.js` - Theme definitions
