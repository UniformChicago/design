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

## Markup

```html
<figure class="u-panorama" aria-label="Look around the Bungalow">
  <nav class="u-panorama__rooms" aria-label="Choose a room">
    <a class="u-button u-button--quiet" href="#look-living">Living room</a>
    <a class="u-button u-button--quiet" href="#look-kitchen">Kitchen</a>
    <a class="u-button u-button--quiet" href="#look-primary-bedroom">Primary bedroom</a>
  </nav>
  <figure class="u-panorama__room" id="look-living">
    <div
      class="u-panorama__strip"
      role="region"
      aria-label="Living room panorama; scroll horizontally"
      tabindex="0"
    >
      <img
        src="/design/media/bungalow/pano-living-2048.webp"
        alt="Seamless 360-degree equirectangular architectural blueprint panorama of the open living and dining room"
        width="2048"
        height="1024"
      />
    </div>
    <figcaption>Living room</figcaption>
  </figure>
  <figure class="u-panorama__room" id="look-kitchen">
    <div
      class="u-panorama__strip"
      role="region"
      aria-label="Kitchen panorama; scroll horizontally"
      tabindex="0"
    >
      <img
        src="/design/media/bungalow/pano-kitchen-2048.webp"
        alt="Seamless 360-degree equirectangular architectural blueprint panorama of the renovated kitchen"
        width="2048"
        height="1024"
      />
    </div>
    <figcaption>Kitchen</figcaption>
  </figure>
  <figure class="u-panorama__room" id="look-primary-bedroom">
    <div
      class="u-panorama__strip"
      role="region"
      aria-label="Primary bedroom panorama; scroll horizontally"
      tabindex="0"
    >
      <img
        src="/design/media/bungalow/pano-primary-bedroom-2048.webp"
        alt="Seamless 360-degree equirectangular architectural blueprint panorama of the rear primary suite"
        width="2048"
        height="1024"
      />
    </div>
    <figcaption>Primary bedroom</figcaption>
  </figure>
  <figcaption class="u-hint">
    AI-generated sample. Drag to look around or use the arrow keys; Home resets the view. Without the
    interactive view, scroll each room image horizontally.
  </figcaption>
</figure>
```
