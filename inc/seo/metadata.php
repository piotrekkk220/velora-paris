<?php
defined('ABSPATH') || exit();

// Leave metadata and sitemap generation to an active SEO plugin.
function velora_external_seo(): bool {
    return defined('WPSEO_VERSION') || defined('RANK_MATH_VERSION')
        || defined('AIOSEO_VERSION') || defined('SEOPRESS_VERSION');
}

function velora_indexable_demo(): bool {
    return (bool) apply_filters('velora_indexable_demo', true);
}

function velora_routes(): array {
    return [home_url('/')];
}

// This landing site serves its public routes from the front-page template only.
add_filter('wp_sitemaps_add_provider', static function ($provider, $name) {
    if (!velora_external_seo() && in_array($name, ['users', 'taxonomies', 'posts'], true)) {
        return false;
    }
    return $provider;
}, 10, 2);

add_action('wp_sitemaps_init', static function ($server) {
    if (velora_external_seo() || !$server->sitemaps_enabled() || !velora_indexable_demo()) {
        return;
    }
    $server->registry->add_provider('showcase', new class extends WP_Sitemaps_Provider {
        public function __construct() {
            $this->name = 'showcase';
            $this->object_type = 'showcase';
        }

        public function get_url_list($page_num, $object_subtype = '') {
            if ((int) $page_num !== 1 || $object_subtype !== '') {
                return [];
            }
            return array_map(static fn($url) => ['loc' => $url], velora_routes());
        }

        public function get_max_num_pages($object_subtype = '') {
            return $object_subtype === '' ? 1 : 0;
        }
    });
});

add_filter('wp_robots', static function (array $robots): array {
    if (!velora_indexable_demo() || is_single('hello-world') || is_page('sample-page') || is_search() || is_404()) {
        unset($robots['index']);
        return wp_robots_no_robots($robots);
    }
    return $robots;
});

add_filter('wp_sitemaps_enabled', static function ($enabled) {
    return $enabled && velora_indexable_demo();
});

add_action('wp', static function () {
    if (is_front_page() && !velora_external_seo()) {
        remove_action('wp_head', 'rel_canonical');
    }
});

add_action('wp_head', static function () {
    if (!is_front_page() || is_404() || is_search() || velora_external_seo()) {
        return;
    }
    $brand = 'Vélora Paris';
    $language = 'en';
    $title = wp_get_document_title();
    $description = 'Explore Essence No. 01, a fragrance concept with bergamot, amber and sandalwood, in an interactive 3D presentation of the glass bottle.';
    $image = get_theme_file_uri('dist/velora-preview.jpg');
    $url = home_url('/');
    printf("<link rel=\"canonical\" href=\"%s\">\n", esc_url($url));
    $properties = [
        'og:url' => $url,
        'og:site_name' => $brand,
        'og:image' => $image,
        'og:image:alt' => $title,
    ];
    printf('<meta name="description" content="%s">' . PHP_EOL, esc_attr($description));
    $properties += [
        'og:type' => 'website',
        'og:locale' => 'en_US',
        'og:title' => $title,
        'og:description' => $description,
    ];
    foreach ($properties as $key => $value) {
        printf("<meta property=\"%s\" content=\"%s\">\n", esc_attr($key), esc_attr($value));
    }
    foreach (['card' => 'summary_large_image', 'title' => $title, 'description' => $description, 'image' => $image] as $key => $value) {
        printf("<meta name=\"twitter:%s\" content=\"%s\">\n", esc_attr($key), esc_attr($value));
    }
    $site_id = home_url('/') . '#website';
    $schema = [
        '@context' => 'https://schema.org',
        '@graph' => [
            ['@type' => 'WebSite', '@id' => $site_id, 'url' => home_url('/'), 'name' => $brand],
            [
                '@type' => 'WebPage',
                '@id' => $url . '#webpage',
                'url' => $url,
                'name' => $title,
                'description' => $description,
                'image' => $image,
                'inLanguage' => $language,
                'isPartOf' => ['@id' => $site_id],
            ],
        ],
    ];
    printf(
        "<script type=\"application/ld+json\">%s</script>\n",
        wp_json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG)
    );
}, 6);

add_filter('pre_get_document_title', static function ($title) {
    return is_front_page() ? 'VÉLORA PARIS – Essence No. 01 | Eau de Parfum' : $title;
});
