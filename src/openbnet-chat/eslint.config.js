import tseslint from 'typescript-eslint';

const noHtml = {
  'no-restricted-properties': [
    'error',
    { property: 'innerHTML', message: 'Build DOM with h() from src/ui/dom.ts; server text must never become HTML.' },
    { property: 'outerHTML', message: 'Build DOM with h() from src/ui/dom.ts.' },
    { property: 'insertAdjacentHTML', message: 'Build DOM with h() from src/ui/dom.ts.' },
    { object: 'document', property: 'write', message: 'Build DOM with h() from src/ui/dom.ts.' },
  ],
  'no-restricted-syntax': [
    'error',
    { selector: "CallExpression[callee.property.name='createContextualFragment']", message: 'No HTML from strings.' },
  ],
};

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'android/', 'playwright-report/', 'test-results/'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      ...noHtml,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
