// Prepares the app's UI kit as a "library" for /design-sync. Run from the repo root:
//   node .design-sync/build.mjs
// Writes the gitignored frontend/dist/ds (entry barrel, compiled CSS + fonts) and frontend/dist/types (.d.ts).
import {execFileSync} from 'node:child_process'
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const frontend = path.resolve('frontend')
const work = path.join(frontend, 'dist', 'ds')
const types = path.join(frontend, 'dist', 'types')

// Keep in step with componentSrcMap in config.json.
const modules = [
  'ui/alert',
  'ui/avatar',
  'ui/button',
  'ui/card',
  'ui/dialog',
  'ui/dropdown-menu',
  'ui/input',
  'ui/label',
  'ui/tabs',
  'Logo',
  'TagBadge',
]

rmSync(work, {recursive: true, force: true})
rmSync(types, {recursive: true, force: true})
mkdirSync(work, {recursive: true})

writeFileSync(path.join(work, 'index.ts'), modules.map((m) => `export * from '../../src/components/${m}'\n`).join(''))

writeFileSync(
  path.join(work, 'tsconfig.json'),
  JSON.stringify({
    extends: '../../tsconfig.app.json',
    compilerOptions: {
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      declarationDir: '../types',
      rootDir: '../../src',
    },
    include: [],
    files: ['../../src/vite-env.d.ts', ...modules.map((m) => `../../src/components/${m}.tsx`)],
  }),
)
const require = createRequire(path.join(frontend, 'package.json'))
const tsc = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
execFileSync(process.execPath, [tsc, '-p', path.join(work, 'tsconfig.json')], {stdio: 'inherit'})

// The app only generates the utilities it uses; designs built with this system need layout glue and every role colour.
const colors =
  '{background,foreground,card,card-foreground,popover,primary,primary-foreground,secondary,muted,muted-foreground,' +
  'accent,accent-foreground,destructive,border,input,ring,owe,owed,success-muted,surface-2,line-strong,ink,on-ink,' +
  'volt,ai-spark,hero,hero-foreground,hero-muted,hero-line,hero-credit,hero-debt,cyan,flare}'
const space = '{0,0.5,1,1.5,2,2.5,3,3.5,4,5,6,7,8,10,12,16,20,24}'
const safelist = [
  `{bg,text,border}-${colors}`,
  `{sm:,md:,lg:,}{flex,inline-flex,grid,block,inline-block,hidden}`,
  `{sm:,md:,lg:,}{flex-row,flex-col}`,
  `{sm:,md:,lg:,}grid-cols-{1,2,3,4,6,12}`,
  `{sm:,md:,lg:,}col-span-{1,2,3,4,6,12}`,
  `{flex-wrap,flex-1,shrink-0,grow,min-w-0,relative,absolute,overflow-hidden,overflow-auto,truncate}`,
  `{items,self}-{start,center,end,stretch,baseline}`,
  `justify-{start,center,end,between,around}`,
  `{sm:,md:,}{p,px,py,gap}-${space}`,
  `{pt,pr,pb,pl,m,mx,my,mt,mr,mb,ml,gap-x,gap-y,space-y,space-x}-${space}`,
  `{mx-auto,ml-auto,mr-auto}`,
  `{w,h,size}-{full,fit,auto,4,5,6,8,10,12,14,16,20,24,32,40,48,64}`,
  `{min-h-screen,w-screen}`,
  `max-w-{xs,sm,md,lg,xl,2xl,3xl,4xl,5xl,6xl,full}`,
  `{sm:,md:,}text-{xs,sm,base,lg,xl,2xl,3xl,4xl,5xl}`,
  `text-{left,center,right}`,
  `font-{sans,display,mono,normal,medium,semibold,bold}`,
  `{tabular-nums,uppercase,tracking-tight,tracking-wide,leading-none,leading-tight,leading-normal}`,
  `rounded-{none,sm,md,lg,xl,2xl,full}`,
  `shadow-{xs,card,pop,glow,glow-volt,none}`,
  `{border,border-0,border-t,border-b,border-l,border-r,border-dashed,divide-y}`,
  `hero-panel`,
]
writeFileSync(
  path.join(work, 'styles.css'),
  [
    `@import '../../src/index.css';`,
    `@source '../../src';`,
    `@source '../../../.design-sync/previews';`,
    ...safelist.map((s) => `@source inline("${s}");`),
    '',
  ].join('\n'),
)

const {build} = await import(pathToFileURL(require.resolve('vite')).href.replace('index.cjs', 'dist/node/index.js'))
const {default: tailwindcss} = await import(
  pathToFileURL(path.join(frontend, 'node_modules/@tailwindcss/vite/dist/index.mjs')).href
)
await build({
  configFile: false,
  root: work,
  base: './',
  logLevel: 'warn',
  plugins: [tailwindcss()],
  build: {
    outDir: path.join(work, 'css'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: path.join(work, 'styles.css'),
      output: {assetFileNames: '[name][extname]'},
    },
  },
})
