// The tool list. The extension and the app both read it.
export const GROUPS = [['text', 'Clipboard and typing'], ['capture', 'Capture'],
    ['windows', 'Windows'], ['system', 'System']];

export const MODULES = [
    {id: 'clipboard', group: 'text', title: 'Clipboard history', text: 'Text and pictures you copied, with search and pins', icon: 'edit-paste-symbolic', shortcut: '<Super>v'},
    {id: 'plaintext', group: 'text', title: 'Paste as plain text', text: 'Paste without fonts, colours or links', icon: 'format-text-rich-symbolic', shortcut: '<Super><Shift>v'},
    {id: 'snip', group: 'capture', title: 'Snip and mark up', text: 'Take a screenshot, then draw on it or blur parts', icon: 'applets-screenshooter-symbolic', shortcut: '<Super><Shift>s'},
    {id: 'record', group: 'capture', title: 'Screen recording', text: 'Record an area or the whole screen', icon: 'media-record-symbolic', shortcut: '<Super><Shift>r'},
    {id: 'textgrab', group: 'capture', title: 'Copy text from screen', text: 'Drag over text in a picture or video to copy it', icon: 'edit-find-symbolic', shortcut: '<Super><Shift>t'},
    {id: 'colorpicker', group: 'capture', title: 'Colour picker', text: 'Click anywhere to copy its colour', icon: 'color-select-symbolic', shortcut: '<Super><Shift>c'},
    {id: 'snippets', group: 'text', title: 'Text snippets', text: 'Paste text you use often, such as an address or a reply', icon: 'text-x-generic-symbolic', shortcut: '<Super><Shift>x'},
    {id: 'emoji', group: 'text', title: 'Emoji and symbols', text: 'Find and paste emoji and symbols', icon: 'face-smile-symbolic', shortcut: '<Super>period'},
    {id: 'snap', group: 'windows', title: 'Snap layouts', text: 'Place the current window in a layout', icon: 'view-grid-symbolic', shortcut: '<Super>z'},
    {id: 'ontop', group: 'windows', title: 'Keep on top', text: 'Hold a window above the others', icon: 'view-pin-symbolic', shortcut: '<Super><Control>t'},
    {id: 'positions', group: 'windows', title: 'Remember window positions', text: 'Open each app where you left it last time', icon: 'window-symbolic', shortcut: null, offByDefault: true},
    {id: 'launcher', group: 'system', title: 'Launcher and calculator', text: 'Type to open an app or to do a sum', icon: 'system-search-symbolic', shortcut: '<Alt>space'},
    {id: 'awake', group: 'system', title: 'Keep awake', text: 'A switch in Quick Settings that stops sleep', icon: 'weather-clear-symbolic', shortcut: null},
];
