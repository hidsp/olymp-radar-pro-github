#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
d=apps/android/app/src/main/assets
mkdir -p "$d"
npm run export:learning -- "$d"
cp -r public/lessons "$d/"
node apps/android/formulas.mjs
cp node_modules/katex/LICENSE "$d/KaTeX-LICENSE.txt"
node_modules/.bin/vite build apps/android/lab --outDir ../app/src/main/assets/lab --emptyOutDir

node scripts/python.mjs "$d/lab"

cp src/data/{rights,universities}.json "$d/"
