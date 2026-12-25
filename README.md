# Vélora Paris

A scroll-driven fragrance presentation with a 3D bottle and an interactive atomizer.

## Live demo

[Open in LocalWP](http://velora-paris.local/) · Requires the matching local site. The screenshots below work directly on GitHub.

## Technologies

WordPress · PHP · React · TypeScript · Three.js · React Three Fiber · GSAP · Vite

## Features

- Scroll-controlled scene changes
- Mobile camera framing
- Spray interaction and animated lighting

## Technical challenge

Desktop framing can hide copy in a narrow viewport. The [scene configuration](src/config.ts) defines mobile zoom and vertical position for the same object. The [WordPress loader](inc/theme/assets.php) reads the Vite manifest to locate the latest bundles.

## Screenshots

| Desktop | Mobile |
| --- | --- |
| ![Vélora Paris desktop](docs/desktop.jpg) | <img src="docs/mobile.jpg" width="220" alt="Vélora Paris mobile"> |

## Technical SEO

The [PHP template](template-parts/home/experience.php) renders the fragrance notes and bottle design as HTML before React loads. Disable JavaScript to check the heading structure. The [metadata module](inc/seo/metadata.php) supplies the canonical URL, social preview, WebPage schema and XML sitemap.

## Performance

- [ ] Lighthouse — add a dated screenshot with the URL and device profile.
- [ ] PageSpeed Insights — add the measurement date, public URL and mobile and desktop screenshots.

## Installation

Start with a local WordPress installation. Place the theme files under `wp-content/themes` and activate the theme after setup. Use the folder `velora-paris-studio`. Run `npm ci`, `npm run typecheck` and `npm run build` before activation. Deploy the entire generated dist directory, including `dist/.vite/manifest.json`. No additional WordPress plugin is required.

The repository excludes the database, user uploads, credentials and site configuration.

## Manual check

Scroll through the scenes at desktop and phone widths, then activate the spray control.

## Author

[Piotr Okonek](https://github.com/piotrekkk220)
