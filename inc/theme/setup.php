<?php

add_action('after_setup_theme', function () {
    add_theme_support('title-tag');
    add_theme_support('automatic-feed-links');
});

add_filter('pre_get_document_title', function ($title) {
    return is_front_page() ? 'VÉLORA PARIS - Essence No. 01' : $title;
});

add_filter('language_attributes', static function ($attributes) {
    return is_front_page() ? 'lang="en"' : $attributes;
});
