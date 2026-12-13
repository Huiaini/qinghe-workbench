import { build as viteBuild } from 'vite';
import vue from '@vitejs/plugin-vue';
import { ART } from './src/components/art.js';
import { workspaceFile, features, themes } from './src/config/distribution.js';
import { bootstrapCSS } from './src/themes/bootstrap-build.js';
import { compile } from 'tailwindcss';
import { readFile, writeFile } from 'node:fs/promises';
import { build, transform } from 'esbuild';

const snapshotLicense = await readFile('packages/json-snapshot/LICENSE', 'utf8');

// Keep courseware functions self-contained for offline HTML export.
await build({
  entryPoints: [
    { in: 'src/main.js', out: workspaceFile.slice(0, -3) },
    { in: 'src/style.css', out: 'app' },
    ...Object.values(features).map(({ file }) => ({ in: 'src/courseware/' + file, out: file.slice(0, -3) })),
  ],
  outdir: 'dist',
  bundle: true,
  minify: true,
  target: 'esnext',
  charset: 'utf8',
  loader: { '.html': 'text', '.webp': 'dataurl' },
  banner: { js: '/*! 教师班主任工作台 © 2026 赛博老爸 · 青禾改编 © 2026 yanyu03 · 见 LICENSE */' },
});

// Include the module notice in the bundle that embeds it.
const workspace = 'dist/' + workspaceFile;
await writeFile(
  workspace,
  '/*! Only @yanyu03/json-snapshot is covered by the following license.\n' +
    snapshotLicense +
    '*/\n' +
    (await readFile(workspace, 'utf8')),
);

const shared = await readFile('src/themes/utilities.css', 'utf8');
const tokens = await readFile('node_modules/tailwindcss/theme.css', 'utf8');
for (const name of Object.keys(themes)) {
  const source = await readFile('src/themes/' + name + '.css', 'utf8');
  const css =
    name === 'tailwind'
      ? (await compile(tokens + '\n' + source + '\n' + shared)).build([])
      : (await bootstrapCSS(shared)) + '\n' + source;
  const { code } = await transform(css, { loader: 'css', minify: true });
  await writeFile('dist/' + name + '.css', code);
}

await viteBuild({
  configFile: false,
  plugins: [vue()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    __AVATARS__: JSON.stringify(
      Object.fromEntries(['F', 'M'].map((gender) => [gender, ART.teacherAvatar({ gender }, 96, false)])),
    ),
  },
  build: {
    lib: { entry: 'src/client/main.ts', formats: ['iife'], name: 'Qinghe', fileName: () => 'app.js' },
    emptyOutDir: false,
    target: 'esnext',
    minify: 'esbuild',
  },
});
