# Fuse Tools - Chromebook app

Published copy of the Fuse Tools Chromebook app (no Linux needed). It is built from the private FuseTools repo.
Pushing here publishes it to GitHub Pages (Settings > Pages > Source = GitHub Actions).
Users open the Pages address in Chrome once and click Install in the address bar. Works offline after that.

To test on a computer: `node fetch_vendor.mjs`, then `cd app && python3 -m http.server 8000`.
