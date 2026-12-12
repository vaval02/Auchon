const browserGlobals = [
    'alert',
    'clearTimeout',
    'confirm',
    'CustomEvent',
    'document',
    'Event',
    'IntersectionObserver',
    'localStorage',
    'navigator',
    'setTimeout',
    'window',
    'firebase',
    'console'
];

module.exports = [
    {
        files: ['app.js', 'www/app.js', 'firebase-sync.js', 'www/firebase-sync.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'script',
            globals: Object.fromEntries(browserGlobals.map(name => [name, 'readonly']))
        },
        rules: {
            'no-constant-binary-expression': 'error',
            'no-dupe-keys': 'error',
            'no-undef': 'error',
            'no-unreachable': 'error'
        }
    }
];
