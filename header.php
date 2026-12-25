<!doctype html>
<html <?php language_attributes(); ?>>
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <?php if (is_front_page()): ?>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&amp;family=Inter:wght@300;400;500&amp;display=swap">
        <?php if (!has_site_icon()): ?>
            <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 fill=%27%23251a13%27/%3E%3Ctext x=%2732%27 y=%2748%27 font-family=%27Georgia%27 font-size=%2748%27 fill=%27%23ddba82%27 text-anchor=%27middle%27%3EV%3C/text%3E%3C/svg%3E" />
        <?php endif; ?>
    <?php endif; ?>
    <?php wp_head(); ?>
</head>
<body <?php body_class(is_front_page() ? 'velora-front' : ''); ?>>
<?php wp_body_open(); ?>
