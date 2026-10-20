export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [2, 'always', [
      'audit', 'dictionaries', 'users', 'auth', 'verification', 'firms', 'templates',
      'cases', 'stages', 'documents', 'chat', 'reviews', 'catalog', 'notifications', 'admin',
      'fe-app', 'fe-pages', 'fe-widgets', 'fe-features', 'fe-entities', 'fe-shared',
      'common', 'db', 'infra', 'ci', 'deps', 'adr', 'release',
    ]],
    'scope-empty': [2, 'never'],
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
  },
};
