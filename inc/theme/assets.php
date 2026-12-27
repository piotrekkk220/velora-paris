<?php
defined('ABSPATH') || exit();

function velora_manifest() {
    static $assets = null;
    if (null === $assets) {
        $manifest = get_theme_file_path('dist/.vite/manifest.json');
        $assets = is_readable($manifest) ? json_decode(file_get_contents($manifest), true) : [];
    }
    return is_array($assets) ? $assets : [];
}

function velora_manifest_entry() {
    return velora_manifest()['index.html'] ?? [];
}

add_action('wp', function () {
    if (!is_front_page() || is_admin_bar_showing()) {
        return;
    }

    remove_action('wp_head', 'print_emoji_detection_script', 7);
    remove_action('wp_enqueue_scripts', 'wp_enqueue_emoji_styles');
    remove_action('wp_print_styles', 'print_emoji_styles');
    remove_action('wp_enqueue_scripts', 'wp_enqueue_global_styles');
    remove_action('wp_footer', 'wp_enqueue_global_styles', 1);
    remove_action('wp_enqueue_scripts', 'wp_enqueue_classic_theme_styles');
    remove_action('enqueue_block_assets', 'wp_enqueue_classic_theme_styles');
    add_action(
        'wp_enqueue_scripts',
        function () {
            wp_dequeue_style('wp-block-library');
            wp_dequeue_style('wp-block-library-theme');
        },
        100,
    );
});

add_action(
    'wp_head',
    function () {
        if (!is_front_page()) {
            return;
        }
        $assets = velora_manifest();
        $font = $assets['src/cormorant-garamond-latin-wght-normal.woff2']['file'] ?? '';
        if ($font) {
            printf('<link rel="preload" as="font" type="font/woff2" crossorigin href="%s">' . "\n",
                esc_url(get_theme_file_uri('dist/' . $font)));
        }
        $entry = velora_manifest_entry();
        if (!empty($entry['file'])) {
            printf('<link rel="modulepreload" crossorigin href="%s">' . "\n",
                esc_url(get_theme_file_uri('dist/' . $entry['file'])));
        }
    },
    2,
);

add_action(
    'wp_enqueue_scripts',
    function () {
        if (!is_front_page()) {
            return;
        }

        $entry = velora_manifest_entry();
        foreach ($entry['css'] ?? [] as $index => $stylesheet) {
            wp_enqueue_style('velora-style-' . $index, get_theme_file_uri('dist/' . $stylesheet), [], null);
        }
        if (!empty($entry['file'])) {
            wp_enqueue_script_module(
                'velora-experience',
                get_theme_file_uri('dist/' . $entry['file']),
                [],
                null,
            );
        }
    },
    30,
);
