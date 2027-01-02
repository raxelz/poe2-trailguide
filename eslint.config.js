// The code checker: `npm run lint`. It finds mistakes (a name that doesn't exist, a variable nothing uses)
// and keeps watch on size: the big functions and files that a refactor is meant to shrink.
//
// Mistakes are errors and fail the check. Size and complexity are warnings, and CI allows no MORE warnings than
// the number in package.json ("lint" script, --max-warnings). When a refactor removes some, lower that number;
// it only ever goes down. See docs/TESTING.md.

// What each kind of file may use without importing it. Written out here (not taken from a package) so nothing new is installed.
const browser = ['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'fetch', 'URL', 'URLSearchParams', 'Image', 'Audio',
  'Blob', 'FileReader', 'DOMParser', 'MutationObserver', 'ResizeObserver', 'IntersectionObserver', 'AbortController', 'TextEncoder', 'TextDecoder',
  'HTMLElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'CSS', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame',
  'cancelAnimationFrame', 'performance', 'alert', 'confirm', 'prompt', 'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
  'queueMicrotask', 'structuredClone', 'atob', 'btoa', 'crypto', 'Intl', 'CustomEvent', 'FormData', 'Headers', 'Request', 'Response', 'screen',
  'addEventListener', 'removeEventListener', 'getSelection', 'innerWidth', 'innerHeight', 'ClipboardEvent', 'DataTransfer', 'XMLSerializer', 'HTMLImageElement', 'Option', 'DOMPoint'];
const node = ['require', 'module', 'exports', '__dirname', '__filename', 'process', 'Buffer', 'console', 'setTimeout', 'clearTimeout', 'setInterval',
  'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'structuredClone', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder',
  'AbortController', 'fetch', 'Intl', 'atob', 'btoa', 'performance', 'Blob', 'FormData', 'Headers', 'Request', 'Response'];
const g = (names) => Object.fromEntries(names.map((n) => [n, 'readonly']));

// The mistakes worth failing a build over: names that don't exist, code that can never run, comparisons that are always the same.
// (A short list picked by hand, so the only new dependency is eslint itself.)
const mistakes = Object.fromEntries(['no-undef', 'no-unused-vars', 'no-redeclare', 'no-dupe-keys', 'no-dupe-args', 'no-dupe-else-if', 'no-duplicate-case',
  'no-unreachable', 'no-self-assign', 'no-self-compare', 'no-unsafe-negation', 'no-unsafe-finally', 'no-const-assign', 'no-func-assign', 'no-class-assign',
  'no-import-assign', 'no-cond-assign', 'no-constant-condition', 'no-empty', 'no-empty-pattern', 'no-fallthrough', 'no-sparse-arrays', 'no-shadow-restricted-names',
  'no-this-before-super', 'no-unused-labels', 'no-useless-catch', 'no-compare-neg-zero', 'no-extra-boolean-cast', 'no-prototype-builtins', 'no-regex-spaces',
  'no-global-assign', 'no-delete-var', 'no-octal', 'no-with', 'use-isnan', 'valid-typeof', 'getter-return', 'for-direction', 'require-yield', 'no-setter-return',
  'no-loss-of-precision', 'no-misleading-character-class', 'no-obj-calls', 'no-invalid-regexp', 'no-irregular-whitespace', 'no-async-promise-executor',
  'no-case-declarations', 'no-inner-declarations', 'no-useless-backreference', 'no-unsafe-optional-chaining', 'no-unexpected-multiline', 'no-ex-assign',
  'no-new-native-nonconstructor', 'no-dupe-class-members', 'no-debugger'].map((r) => [r, 'error']));

// Style that is not worth failing a build over, and the noise it would add on code that works.
const quiet = {
  ...mistakes,
  'no-empty': ['error', { allowEmptyCatch: true }], // `catch {}` is how the app ignores a file that isn't there yet
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
};

// How big is too big. Warnings, held to a ceiling by --max-warnings.
const size = {
  complexity: ['warn', 20],
  'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
  'max-lines': ['warn', { max: 800, skipBlankLines: true, skipComments: true }],
};

module.exports = [
  { ignores: ['node_modules/**', 'dist/**', 'test/.out/**', 'test/snapshots/**', 'test/fixtures/**', 'data/**'] },
  {
    // Everything that runs in Node or Electron's main process, plus the tools and tests.
    files: ['**/*.js'],
    ignores: ['renderer/**'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: g(node) },
  },
  {
    // The size limits and the mistake list apply everywhere.
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2023 },
    rules: { ...quiet, ...size },
  },
  {
    // The page: native modules, with the browser's names.
    files: ['renderer/app.js', 'renderer/boot.js', 'renderer/hud.js', 'renderer/lib/**/*.js', 'renderer/features/**/*.js'],
    languageOptions: { sourceType: 'module', globals: g(browser) },
  },
  {
    // The other pages are plain scripts; itemparse.js also loads in Node (module.exports) for its tests.
    files: ['renderer/economy.js', 'renderer/pricecheck.js', 'renderer/pctip.js', 'renderer/waycheck.js', 'renderer/itemparse.js'],
    languageOptions: { sourceType: 'script', globals: { ...g(browser), module: 'readonly', ItemParse: 'readonly' } },
  },
  {
    // Code that runs inside a page the test opens, written as strings or functions evaluated in the page.
    files: ['test/ui/**/*.js'],
    languageOptions: { globals: g([...node, ...browser.filter((n) => !node.includes(n))]) },
  },
];
