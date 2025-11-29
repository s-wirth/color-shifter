// Color themes for dark mode extension

const COLOR_THEMES = {
  purple: {
    name: 'Purple/Blue',
    // Depth-based backgrounds (darkest to lightest)
    depths: [
      { bg: '#0d1117', text: '#abaac2', border: '#6c71c4' },
      { bg: '#161b22', text: '#abaac2', border: '#6c71c4' },
      { bg: '#1c2333', text: '#b5b4cb', border: '#a29bfe' },
      { bg: '#242d44', text: '#b5b4cb', border: '#a29bfe' },
      { bg: '#2d3855', text: '#c0bfd4', border: '#d4a5ff' },
      { bg: '#364366', text: '#c0bfd4', border: '#d4a5ff' }
    ],
    // Base colors
    base: {
      background: '#243042',
      text: '#abaac2',
      textButton: '#d4d3e8',
      textHeader: '#d4d3e8',
      link: '#a29bfe',
      linkHover: '#d4a5ff',
      cta: '#6c71c4',
      button: '#4a4a6a'
    },
    // Accent colors for colorful elements
    accents: {
      red: '#dc322f',
      coral: '#e64a4a',
      orange: '#cb4b16',
      copper: '#b45a00',
      yellow: '#cb4b16',
      green: '#d33682',
      lime: '#6c71c4',
      cyan: '#2aa198',
      blue: '#268bd2',
      violet: '#6c71c4',
      magenta: '#d33682'
    },
    // Text accent colors (brighter for dark backgrounds)
    textAccents: {
      red: '#ff6b6b',
      orange: '#ff9f43',
      copper: '#f0a500',
      cyan: '#4ecdc4',
      blue: '#54a0ff',
      violet: '#a29bfe',
      magenta: '#fd79a8'
    },
    // Gradient conversion colors
    gradients: [
      '#08090d',
      '#0d1117',
      '#12151c',
      '#171b24',
      '#1c2130',
      '#21263b'
    ]
  },

  solarized: {
    name: 'Solarized Dark',
    depths: [
      { bg: '#002b36', text: '#839496', border: '#2aa198' },
      { bg: '#073642', text: '#839496', border: '#2aa198' },
      { bg: '#0a3d47', text: '#93a1a1', border: '#268bd2' },
      { bg: '#0d4a52', text: '#93a1a1', border: '#268bd2' },
      { bg: '#10565d', text: '#eee8d5', border: '#6c71c4' },
      { bg: '#136268', text: '#eee8d5', border: '#6c71c4' }
    ],
    base: {
      background: '#002b36',
      text: '#839496',
      textButton: '#93a1a1',
      textHeader: '#93a1a1',
      link: '#268bd2',
      linkHover: '#2aa198',
      cta: '#2aa198',
      button: '#1a5a5a'
    },
    accents: {
      red: '#dc322f',
      coral: '#dc322f',
      orange: '#cb4b16',
      copper: '#b58900',
      yellow: '#b58900',
      green: '#859900',
      lime: '#859900',
      cyan: '#2aa198',
      blue: '#268bd2',
      violet: '#6c71c4',
      magenta: '#d33682'
    },
    textAccents: {
      red: '#dc322f',
      orange: '#cb4b16',
      copper: '#b58900',
      cyan: '#2aa198',
      blue: '#268bd2',
      violet: '#6c71c4',
      magenta: '#d33682'
    },
    gradients: [
      '#001f27',
      '#002b36',
      '#073642',
      '#0a3d47',
      '#0d4a52',
      '#10565d'
    ]
  },

  midnight: {
    name: 'Midnight',
    depths: [
      { bg: '#0a0a0f', text: '#b0b0c0', border: '#4488ee' },
      { bg: '#101018', text: '#b0b0c0', border: '#4488ee' },
      { bg: '#151520', text: '#c0c0d0', border: '#5599ff' },
      { bg: '#1a1a28', text: '#c0c0d0', border: '#5599ff' },
      { bg: '#202030', text: '#d0d0e0', border: '#66aaff' },
      { bg: '#262638', text: '#d0d0e0', border: '#66aaff' }
    ],
    base: {
      background: '#0f0f18',
      text: '#b0b0c0',
      textButton: '#d0d0e0',
      textHeader: '#d0d0e0',
      link: '#5599ff',
      linkHover: '#77bbff',
      cta: '#4488ee',
      button: '#2a3a5a'
    },
    accents: {
      red: '#ff4455',
      coral: '#ff6677',
      orange: '#ff8844',
      copper: '#ddaa44',
      yellow: '#ddaa44',
      green: '#44dd88',
      lime: '#88dd44',
      cyan: '#44dddd',
      blue: '#4488ee',
      violet: '#8866ee',
      magenta: '#dd44aa'
    },
    textAccents: {
      red: '#ff6677',
      orange: '#ffaa66',
      copper: '#ffcc66',
      cyan: '#66eeee',
      blue: '#66aaff',
      violet: '#aa88ff',
      magenta: '#ff66bb'
    },
    gradients: [
      '#050508',
      '#0a0a0f',
      '#101018',
      '#151520',
      '#1a1a28',
      '#202030'
    ]
  },

  forest: {
    name: 'Forest',
    depths: [
      { bg: '#0d1210', text: '#a8b5a0', border: '#5a9a5a' },
      { bg: '#121a16', text: '#a8b5a0', border: '#5a9a5a' },
      { bg: '#1a2420', text: '#b8c5b0', border: '#7cb87c' },
      { bg: '#222e28', text: '#b8c5b0', border: '#7cb87c' },
      { bg: '#2a3830', text: '#c8d5c0', border: '#8ec88e' },
      { bg: '#324238', text: '#c8d5c0', border: '#8ec88e' }
    ],
    base: {
      background: '#161e1a',
      text: '#a8b5a0',
      textButton: '#c8d5c0',
      textHeader: '#c8d5c0',
      link: '#7cb87c',
      linkHover: '#9ed89e',
      cta: '#5a9a5a',
      button: '#3a5a4a'
    },
    accents: {
      red: '#cc6655',
      coral: '#dd8877',
      orange: '#cc8844',
      copper: '#aa8833',
      yellow: '#bbaa44',
      green: '#5a9a5a',
      lime: '#88bb55',
      cyan: '#55aa99',
      blue: '#5588aa',
      violet: '#887799',
      magenta: '#aa6688'
    },
    textAccents: {
      red: '#dd8877',
      orange: '#ddaa77',
      copper: '#ccbb66',
      cyan: '#77ccbb',
      blue: '#77aacc',
      violet: '#aa99bb',
      magenta: '#cc88aa'
    },
    gradients: [
      '#080c0a',
      '#0d1210',
      '#121a16',
      '#1a2420',
      '#222e28',
      '#2a3830'
    ]
  }
};

// Default theme
const DEFAULT_THEME = 'purple';

// Get theme by name, with fallback to default
function getTheme(themeName) {
  return COLOR_THEMES[themeName] || COLOR_THEMES[DEFAULT_THEME];
}

// Get depth colors for a given theme and depth level
function getDepthColors(themeName, depthIndex) {
  const theme = getTheme(themeName);
  const clampedIndex = Math.min(Math.max(0, depthIndex), theme.depths.length - 1);
  return theme.depths[clampedIndex];
}

// Map a hue (0-360) to an accent color name
function hueToAccentName(hue) {
  if (hue >= 345 || hue < 15) return 'red';
  if (hue >= 15 && hue < 40) return 'orange';
  if (hue >= 40 && hue < 70) return 'copper';
  if (hue >= 70 && hue < 100) return 'lime';
  if (hue >= 100 && hue < 160) return 'green';
  if (hue >= 160 && hue < 200) return 'cyan';
  if (hue >= 200 && hue < 260) return 'blue';
  if (hue >= 260 && hue < 300) return 'violet';
  return 'magenta';
}
