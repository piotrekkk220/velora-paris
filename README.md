# Vélora Paris

A scroll-driven fragrance presentation with a 3D bottle and an interactive atomizer.

## Recognition · Essence No. 01

**[Orpetron · Free Winner · 8.2/10 ↗](https://orpetron.com/sites/velora-paris-essence-no-01/)**　·　**[WD Awards · Nominee 2026 ↗](https://www.wdawards.com/web/vlora-paris-essence-no-01)**

| Orpetron usability | Design | Development |
| --- | --- | --- |
| 8.1 | 8.3 | 8.3 |

[View the WD Awards nomination certificate (PDF)](docs/wd-nominee.pdf)

## Live demo

[Open the public demo](https://velora-paris.zevoristudio.pl/) · [Screenshots](#screenshots)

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

[Demo homepage](https://velora-paris.zevoristudio.pl/) · 27 December 2026

### Google PageSpeed Insights

| Report | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| [Mobile](https://pagespeed.web.dev/analysis/https-velora-paris-zevoristudio-pl/q7atodla2p9qqm330zfaog?form_factor=mobile) | 100 | 100 | 100 | 100 |
| [Desktop](https://pagespeed.web.dev/analysis/https-velora-paris-zevoristudio-pl/q7atodla2p9qqm330zfaog?form_factor=desktop) | 100 | 100 | 100 | 100 |

### Lighthouse CLI 13.9.1

| Device | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 73 | 100 | 100 | 100 | 0.9 s | 0 |
| Desktop | 80 | 100 | 100 | 100 | 0.3 s | 0 |

Each tool measured the public homepage separately, one site at a time. These lab scores can vary with the test environment and network conditions.

## Installation

Start with a local WordPress installation. Place the theme files under `wp-content/themes` and activate the theme after setup. Use the folder `velora-paris-studio`. Run `npm ci`, `npm run typecheck` and `npm run build` before activation. Deploy the entire generated dist directory, including `dist/.vite/manifest.json`. No additional WordPress plugin is required.

The repository excludes the database, user uploads, credentials and site configuration.

## Manual check

Scroll through the scenes at desktop and phone widths, then activate the spray control.

## Author

[Piotr Okonek](https://github.com/piotrekkk220)
