# Karan Rana — engineering portfolio

Personal portfolio at [www.karanrana.co.in](https://www.karanrana.co.in/). Static HTML/CSS, minimal JavaScript, optional self-hosted GSAP. The default homepage is a chronological Story edition. The native-WebGL Orbit, dimensional Atlas, editorial Light and original Dark designs remain available at /editions.html (linked from the Story footer). Includes a separate WebGL graphics lab. See [DESIGN.md](DESIGN.md) for the design direction.

Local preview: `python3 -m http.server 8000`, then open the local server in a browser. No build step required.

Production is deployed through the existing Git-connected Vercel project. Content links to publicly inspectable project evidence; personal prototypes are not represented as production deployments.

## Reproduce browser checks

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
python tests/verify.py
```

Checks the Story homepage and four prior archive appearances at 14 viewport widths (320–1920 px, including breakpoint edges), keyboard/touch filters, detail disclosure, theme persistence and storage fallback, internal anchors, 200% text-size reflow, failed font fallback, no-JS navigation, reduced motion, short landscape and both Orbit native-WebGL controls/poster fallback and the separate graphics lab's interactive/Canvas fallback controls. Use `PORTFOLIO_URL` to test the deployed URL, or `PORTFOLIO_BROWSER` for an installed Chromium executable. The GitHub Actions workflow runs these checks and retains representative screenshots.
