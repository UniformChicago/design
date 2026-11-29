# Panorama (panorama)

> Look around a room in a spherical 360-degree view, with native scrolling room images as a fallback.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

People need to look around rooms captured as equirectangular 360-degree images.

## Use instead

- `gallery` when the images are ordinary photographs.
- `tour` when the walkthrough is an embedded tour or video.

## Where it lives

A property detail page with a room selector and self-hosted panoramic images.

## What it balances

- Spherical projection needs WebGL; native horizontal strips keep every room available.
- Explicit gestures avoid automatic movement and continuous rendering.

## When not to use it

- For ordinary perspective photographs.
- When the images are not equirectangular.

## States

- native strips
- loading
- interactive
- image error
- context loss
- reduced motion

## Requirements

- A labelled .u-panorama figure, a .u-panorama__rooms navigation with one anchor per .u-panorama__room, and a same-origin equirectangular image per room.
- Each room needs a stable id, descriptive image alt, and a labelled keyboard-focusable .u-panorama__strip.
- Load behaviors/core.js and behaviors/panorama.js, then call UniformInteractions.mount().

## Customization

- Uses shared space, color and radius tokens; no component-specific custom properties.

## Dependencies

- design.css
- behaviors/core.js
- behaviors/panorama.js

## Limitations

- WebGL support is optional; no JavaScript, reduced motion, texture errors and context loss retain native horizontal strips.
- No autoplay or inertia. Arrow keys pan, Home resets; drag and visible controls also pan.
- Device and screen-reader checks remain unverified.

## Classes

- `u-panorama`
- `u-panorama__rooms`
- `u-button`
- `u-button--quiet`
- `u-panorama__room`
- `u-panorama__strip`
- `u-hint`

## Example markup

Read `dist/catalog/panorama.markup.html` from the same installed kit, or request `get_component` with `{ id: "panorama", detail: "full" }`. Load the example only when implementing this entry.
