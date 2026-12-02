const fs = require('node:fs');
const ts = require('typescript');

const prior = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => {
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  module._compile(source, filename);
};
try {
  module.exports = {
    ...require('../src/lib/theme/appearance.ts'),
    ...require('../src/lib/theme/pondTheme.ts'),
    ...require('../src/lib/theme/skyCatalogue.ts'),
  };
} finally {
  if (prior) require.extensions['.ts'] = prior;
  else delete require.extensions['.ts'];
}
