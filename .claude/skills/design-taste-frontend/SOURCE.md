Source: https://github.com/Leonxlnx/taste-skill (v2.6.0, MIT)
Commit: 033b4aa63209158a6a8dd90c8a20bc2e782efbca
Built with `node tools/pack.mjs` (compact package: no Stop hook, no 2.5 kit).

## Browser check as root (cloud container)

`look.mjs` has no `--no-sandbox` option, so Chrome will not start as root. Use a wrapper, for trusted local pages only:

```sh
printf '#!/bin/sh\nexec /opt/pw-browsers/chromium --no-sandbox "$@"\n' > /tmp/chrome && chmod +x /tmp/chrome
CHROME_PATH=/tmp/chrome node .claude/skills/design-taste-frontend/scripts/look.mjs index.html --kind site
```
