/**
 * @file image-utils.js
 * @summary Image template utilities for MapLibre maps.
 *
 * @description
 * An image template is an SVG path that is drawn in any colour the first time a layer asks for an
 * image with an ID such as `pin:#3182BD/#162F3F`. This saves making one PNG per colour in advance.
 *
 * Image IDs are `<prefix>:<fill>/<stroke>` where the colours are `#RRGGBB`. The stroke can be left
 * out (`<prefix>:<fill>`) to use the template's stroke colour.
 */

/**
 * Register an image template on the map element.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {string} prefix Prefix of the image IDs that use this template.
 * @param {object} template The template.
 * @param {string} template.svgPath SVG path data of the shape.
 * @param {number} template.width Width of the shape in pixels (before `scale`).
 * @param {number} template.height Height of the shape in pixels (before `scale`).
 * @param {number} [template.scale=1] Scale the shape is drawn at.
 * @param {string} [template.stroke='#000000'] Default outline colour.
 * @param {number} [template.strokeWidth=1] Outline width in pixels, 0 for none.
 * @param {string} [template.fillRule='nonzero'] Fill rule ('nonzero' or 'evenodd').
 * @returns {void}
 */
function addImageTemplate(el, prefix, template) {
  el.imageTemplates = el.imageTemplates || {};
  el.imageTemplates[prefix] = template;
  // The same object is kept on the map so images can be made from a map alone
  el.mapInstance._imageTemplates = el.imageTemplates;
}

/**
 * Work out the template and colours that an image ID asks for.
 *
 * @param {object} templates Image templates, by prefix.
 * @param {string} id Image ID.
 * @returns {object|null} The template with the fill and stroke colours, or `null` if the ID is not
 *   a template image ID.
 */
function parseTemplateImageId(templates, id) {
  if (typeof id !== 'string') return null;
  for (const prefix of Object.keys(templates || {})) {
    if (!id.startsWith(`${prefix}:`)) continue;
    const match = id.slice(prefix.length + 1).match(/^(#[0-9a-fA-F]{6})(?:\/(#[0-9a-fA-F]{6}))?$/);
    if (!match) continue;
    const template = templates[prefix];
    return {
      template,
      fill: match[1],
      stroke: match[2] || template.stroke || '#000000',
    };
  }
  return null;
}

/**
 * Draw a template in a colour.
 *
 * @param {object} template The image template.
 * @param {string} fill Fill colour.
 * @param {string} stroke Outline colour.
 * @returns {ImageData} The image.
 */
function drawTemplateImage(template, fill, stroke) {
  const scale = template.scale || 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(template.width * scale);
  canvas.height = Math.ceil(template.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(scale, scale);

  const path = new Path2D(template.svgPath);
  ctx.fillStyle = fill;
  ctx.fill(path, template.fillRule || 'nonzero');
  const strokeWidth = template.strokeWidth ?? 1;
  if (strokeWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.stroke(path);
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Add the image for a template image ID to the map, if it is not there yet.
 * Use this when an image is needed before a layer asks for it. IDs that are not template image IDs
 * are left alone.
 *
 * @param {object} map MapLibre map instance.
 * @param {string} id Image ID.
 * @returns {boolean} Whether the map has the image after this call.
 */
function ensureTemplateImage(map, id) {
  if (map.hasImage(id)) return true;
  const parsed = parseTemplateImageId(map._imageTemplates, id);
  if (!parsed) return false;
  map.addImage(id, drawTemplateImage(parsed.template, parsed.fill, parsed.stroke));
  return true;
}

/**
 * Draw template images when a layer asks for them. The image has to be added inside the event
 * handler, as that is all MapLibre waits for. After a style change, images are dropped and the
 * event fires again, so nothing else is needed.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @returns {void}
 */
function addImageTemplateHandler(el) {
  el.mapInstance.on('styleimagemissing', (e) => ensureTemplateImage(el.mapInstance, e.id));
}