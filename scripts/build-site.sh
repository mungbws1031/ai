#!/usr/bin/env bash
# 정적 앱들을 빌드해 _site/ 하나로 모은다.
# GitHub Pages(.github/workflows/deploy-pages.yml)와 Vercel(vercel.json)이 같이 쓴다.
#   - Pages : https://<user>.github.io/ai/...  → eddie basePath = /ai/eddie
#   - Vercel: https://<project>.vercel.app/... → eddie basePath = /eddie  (VERCEL=1 자동 설정)
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${VERCEL:-}" = "1" ]; then
  export EDDIE_BASE_PATH="${EDDIE_BASE_PATH:-/eddie}"
fi

# Eddie's Day (Next.js static export)
(cd eddie && npm ci && GITHUB_PAGES=true npm run build)
# 미리 (Vite PWA, base './')
(cd miri && npm ci && npm run build)

rm -rf _site
mkdir -p _site
cp -r site/. _site/
mkdir -p _site/eddie
cp -r eddie/out/. _site/eddie/
mkdir -p _site/scent-mixer
cp -r scent-mixer/. _site/scent-mixer/
rm -f _site/scent-mixer/gen_icons.py
mkdir -p _site/tina
cp -r tina/. _site/tina/
rm -f _site/tina/gen_icons.py
mkdir -p _site/miri
cp -r miri/dist/. _site/miri/
mkdir -p _site/cook
cp -r cook/. _site/cook/
mkdir -p _site/nfc
cp -r nfc-tag-review-guide/. _site/nfc/
mkdir -p _site/land-price
cp land-price/index.html land-price/phone.html _site/land-price/
mkdir -p _site/gulza
cp -r gulza/. _site/gulza/
rm -rf _site/gulza/dev _site/gulza/tools
find _site/gulza -name '*.py' -delete
mkdir -p _site/atomciv
cp -r atomciv/. _site/atomciv/
rm -rf _site/atomciv/tests
mkdir -p _site/parking-game
cp parking-game/*.html parking-game/*.js _site/parking-game/
rm -f _site/parking-game/test-*.js

echo "Built _site/ ($(du -sh _site | cut -f1))"
