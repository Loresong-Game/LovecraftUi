// Create a public Pages tree from one commit. Local examples and library
// consumers keep using ordinary relative imports without a build step.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--verify', 'HEAD');
const rev = commit.slice(0, 12);
const repo = git('remote', 'get-url', 'origin').replace(/\.git$/i, '');
if (!/^https:\/\/github\.com\/[\w.-]+\/LovecraftUi$/i.test(repo)) {
  throw new Error('The source redirects require an HTTPS GitHub origin for LovecraftUI.');
}

const include = ['index.html', '404.html', 'favicon.ico', 'README.md', 'LICENSE',
  'VERSION', 'assets', 'docs', 'examples', 'src', 'types', 'vendor'];
const files = git('ls-tree', '-r', '--name-only', commit, '--', ...include).split('\n');
const archive = execFileSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=tar', commit, '--', ...include],
  { maxBuffer: 128 * 1024 * 1024 });
const out = mkdtempSync('.site-release-' + rev + '-');
execFileSync('tar', ['-xf', '-', '-C', out], { input: archive });

// Version every module, including transitive imports. Query parameters on
// the entry point alone do not propagate through relative ES imports.
const version = url => url + '?v=' + rev;
const imports = {};
for (const file of files.filter(name => /^(src|examples\/shared|vendor)\/.*\.js$/.test(name))) {
  const path = posix.relative('examples', file);
  const key = path.startsWith('../') ? path : './' + path;
  imports[key] = version(key);
}

for (const file of files.filter(name => /\.(html|css)$/.test(name))) {
  const path = join(out, file);
  let source = readFileSync(path, 'utf8');
  if (file.endsWith('.html')) {
    source = source.replace(/(\b(?:src|srcset|href)=")([^"?:]+\.(?:css|js|webp|png|jpg|ico|woff2))"/g,
      (_, attr, url) => attr + version(url) + '"');
    if (file.startsWith('examples/') && file !== 'examples/index.html') {
      const map = /<script type="importmap">([\s\S]*?)<\/script>/;
      const original = JSON.parse(source.match(map)?.[1] ?? '{}');
      if (!original.imports?.three) throw new Error('Missing import map in ' + file);
      Object.assign(original.imports, imports, { three: version(original.imports.three) });
      source = source.replace(map, '<script type="importmap">' + JSON.stringify(original) + '</script>');
    }
  } else {
    source = source.replace(/url\("([^"?:]+\.(?:woff2|webp))"\)/g, (_, url) => 'url("' + version(url) + '")');
  }
  writeFileSync(path, source);
}

writeFileSync(join(out, '_redirects'), [
  '/source ' + repo + ' 302',
  '/source/* ' + repo + '/blob/main/:splat 302',
  '/git/LovecraftUi.git/* ' + repo + '.git/:splat 302',
  '',
].join('\n'));
console.log(out);
