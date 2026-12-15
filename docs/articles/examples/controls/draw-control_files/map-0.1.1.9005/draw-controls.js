function normalizeDrawGeometryPayload(geometry) {
  if (!geometry) {
    return null;
  }

  // Accept JSON strings sent over custom messages
  if (typeof geometry === 'string') {
    try {
      geometry = JSON.parse(geometry);
    } catch (e) {
      console.warn('addDrawnShape: invalid geometry JSON string', e);
      return null;
    }
  }

  // Legacy payload support from tabular serialisation:
  // { geometry: [<geom>, ...], id: [<id>, ...] }
  if (!geometry.type && Array.isArray(geometry.geometry)) {
    const ids = Array.isArray(geometry.id) ? geometry.id : [];
    const features = geometry.geometry.map((geom, index) => {
      const feature = {
        type: 'Feature',
        geometry: geom,
        properties: {},
      };

      if (ids[index] !== undefined && ids[index] !== null) {
        feature.id = String(ids[index]);
      }

      return feature;
    });

    return { type: 'FeatureCollection', features };
  }

  const promoteFeatureId = (feature) => {
    if (!feature || feature.type !== 'Feature') {
      return feature;
    }

    if ((feature.id === undefined || feature.id === null) && feature.properties?.id !== undefined) {
      feature.id = String(feature.properties.id);
    } else if (feature.id !== undefined && feature.id !== null) {
      feature.id = String(feature.id);
    }

    return feature;
  };

  if (geometry.type === 'FeatureCollection' && Array.isArray(geometry.features)) {
    geometry.features = geometry.features.map(promoteFeatureId);
    return geometry;
  }

  if (geometry.type === 'Feature') {
    return promoteFeatureId(geometry);
  }

  return geometry;
}

/**
 * Add a shape to the map as a drawn shape object.
 */
function addDrawnShape(widgetInstance, geometry) {
  const drawObject = widgetInstance.getDraw();
  const normalizedGeometry = normalizeDrawGeometryPayload(geometry);

  if (!normalizedGeometry) {
    return;
  }

  try {
    // Accept a FeatureCollection, a single Feature, or an array of Features
    if (Array.isArray(normalizedGeometry)) {
      drawObject.add({ type: 'FeatureCollection', features: normalizedGeometry });
    } else if (normalizedGeometry.type === 'FeatureCollection') {
      drawObject.add(normalizedGeometry);
    } else {
      drawObject.add(normalizedGeometry); // single Feature
    }
    updateAllDrawnFeatures(widgetInstance);
  } catch (e) {
    console.warn('addDrawnShape: failed to add/update drawn shape', e);
  }
}

// Update a Shiny input to hold all current drawn shape data
function updateAllDrawnFeatures(widgetInstance) {
  if (!widgetInstance || typeof widgetInstance.getDraw !== 'function') {
    return;
  }

  const drawObject = widgetInstance.getDraw();
  if (!drawObject || typeof drawObject.getAll !== 'function') {
    return;
  }

  const mapId =
    typeof widgetInstance.getId === 'function' ? widgetInstance.getId() : widgetInstance.id;
  if (!mapId) {
    return;
  }

  const allFeatures = drawObject.getAll();
  const allGeoJSON = JSON.stringify(allFeatures);
  updateShiny(mapId + '_all_drawn_shapes', allGeoJSON);
}

/**
 * Report when drawing starts, finishes or is cancelled.
 *
 * In Shiny, `input$<mapId>_draw_state` is set to `list(mode, state)`, where `mode` is the Mapbox
 * Draw mode (e.g. "draw_polygon") and `state` is "started", "finished" or "cancelled".
 * The class `toro-drawing` is on the map container while drawing. Pressing Escape while drawing
 * cancels it wherever focus is on the page (Mapbox Draw only does this when the map has focus).
 *
 * Drawing finishes when a shape is created (`draw.create`) and is cancelled when the drawing mode
 * is left without creating one (e.g. Escape, or another control was used).
 *
 * @param {object} el HTML widget element containing the map instance and `el.draw`.
 * @returns {void}
 */
function watchDrawState(el) {
  const map = el.mapInstance;
  const container = map.getContainer();
  let drawingMode = null; // The drawing mode in progress

  const setState = (mode, state) => {
    container.classList.toggle('toro-drawing', state === 'started');
    updateShiny(`${el.id}_draw_state`, { mode, state });
  };

  map.on('draw.modechange', (e) => {
    const previousMode = drawingMode;
    drawingMode = e.mode.startsWith('draw_') ? e.mode : null;
    // Left a drawing mode without a shape being created
    if (previousMode && previousMode !== drawingMode) {
      setState(previousMode, 'cancelled');
    }
    if (drawingMode && drawingMode !== previousMode) {
      setState(drawingMode, 'started');
    }
  });

  // A shape is created before the mode changes back, so the mode change then has nothing to cancel
  map.on('draw.create', () => {
    if (drawingMode) {
      const mode = drawingMode;
      drawingMode = null;
      setState(mode, 'finished');
    }
  });

  // Replace the listener of any earlier draw control on this element
  if (el._drawEscapeListener) {
    document.removeEventListener('keydown', el._drawEscapeListener);
  }
  el._drawEscapeListener = (e) => {
    // `trash()` drops the shape being drawn and leaves the mode, which reports "cancelled"
    if (e.key === 'Escape' && drawingMode) {
      el.draw.trash();
    }
  };
  document.addEventListener('keydown', el._drawEscapeListener);
}
