# Vélora Paris

A scroll-driven fragrance presentation with a 3D bottle and an interactive atomizer.

## Live demo

[Open the public demo](https://zevoristudio.pl/realizacje/velora-paris/) · [Screenshots](#screenshots)

Scroll through the scenes and use the spray control.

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

Lighthouse 13.9.1 · 27 December 2026 · [Public demo](https://zevoristudio.pl/realizacje/velora-paris/)

| Device | Performance | Accessibility | Best practices | SEO | LCP | CLS | PageSpeed performance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 50 | 100 | 100 | 63 | 4.2 s | 0.081 | [47/100](https://pagespeed.web.dev/analysis/https-zevoristudio-pl-realizacje-velora-paris/xvvwmslph26vvm6cl1vpbb?form_factor=mobile) |
| Desktop | 60 | 100 | 100 | 63 | 1.0 s | 0.071 | [47/100](https://pagespeed.web.dev/analysis/https-zevoristudio-pl-realizacje-velora-paris/xvvwmslph26vvm6cl1vpbb?form_factor=desktop) |

The last column links to separate Google PageSpeed Insights lab runs. All other columns come from one Lighthouse CLI run per device profile. The demo uses `noindex`, which affects the SEO score. These measurements describe the demo homepage and can vary between runs.

## Installation

Start with a local WordPress installation. Place the theme files under `wp-content/themes` and activate the theme after setup. Use the folder `velora-paris-studio`. Run `npm ci`, `npm run typecheck` and `npm run build` before activation. Deploy the entire generated dist directory, including `dist/.vite/manifest.json`. No additional WordPress plugin is required.

The repository excludes the database, user uploads, credentials and site configuration.

## Manual check

Scroll through the scenes at desktop and phone widths, then activate the spray control.

## Author

[Piotr Okonek](https://github.com/piotrekkk220)
