/**
 * @file cluster-utils.js
 * @summary Clustering utilities for MapLibre maps.
 *
 * @description
 * Utilities to assist with clustering, compatible with MapLibre GL JS.
 */

/**
 * Get cluster circle options with defaults for color, radius, and stroke settings.
 * These will be overridden by any user-provided options in `clusterOptions.circleOptions`.
 *
 * For ease there is a direct `clusterColour` option that will set both the circle color and stroke
 * color to the same value with some default opacity for the stroke.
 * This can be overridden by providing specific colors in `clusterOptions.circleOptions.paint`.
 *
 * @param {string} clusterColour Default color for cluster circles.
 * @param {object} clusterOptions Optional cluster options that may contain `circleOptions` to configure cluster circle styling.
 * @returns {object} Cluster circle options with defaults applied.
 */
function getClusterCircleOptions(clusterColour, clusterOptions) {
  return {
    paint: {
      'circle-color': clusterColour,
      'circle-radius': 20,
      'circle-stroke-width': 4,
      'circle-stroke-color': clusterColour,
      'circle-stroke-opacity': 0.5,
      ...clusterOptions?.circleOptions?.paint,
    },
    layout: {
      ...clusterOptions?.circleOptions?.layout,
    },
  };
}
/**
 * Get cluster text options with defaults for font, size, and overlap settings.
 * These will be overridden by any user-provided options in `clusterOptions.textOptions`.
 *
 * @param {object} clusterOptions Optional cluster options that may contain `textOptions` to configure cluster text styling.
 * @returns {object} Cluster text options with defaults applied.
 */
function getClusterTextOptions(clusterOptions) {
  return {
    layout: {
      'text-field': '{point_count_abbreviated}',
      'text-font': ['Open Sans Regular'],
      'text-size': 12,
      'icon-overlap': 'always',
      'text-allow-overlap': true,
      ...clusterOptions?.textOptions?.layout,
    },
    paint: {
      ...clusterOptions?.textOptions?.paint,
    },
  };
}

/**
 * Get spiderfy options with defaults for line color, width, and opacity.
 * These will be overridden by any user-provided options in `clusterOptions.spiderfyOptions`.
 *
 * @param {object} spiderfyOptions Optional spiderfy options to configure spiderfying behavior.
 * @returns {object} Spiderfy options with defaults applied.
 */
function getSpiderfyOptions(spiderfyOptions) {
  return {
    paint: {
      'line-color': '#000000',
      'line-width': 1,
      'line-opacity': 0.3,
      ...spiderfyOptions?.paint,
    },
    // layout can also be the pin layout ('auto', 'circle' or 'spiral'), which is not a line property
    layout: typeof spiderfyOptions?.layout === 'object' ? { ...spiderfyOptions.layout } : {},
  };
}

/**
 * Add layers needed for clustering a specific layer.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {string} layerId ID of the layer to add clusters to.
 * @param {string} sourceId ID of the source that contains the cluster data.
 * @param {string} popupColumn Optional popup column for spiderfy pins.
 * @param {boolean} canCluster Optional flag to enable or disable clustering for the layer.
 * @param {object} clusterOptions Optional cluster options to configure clustering behavior.
 * @param {object} stackedOptions Optional options for the pin drawn for a group of pins at the same
 *   point when clustering is off. Without them (and without global `stackedOptions`) the cluster
 *   circles are used.
 * @returns {void}
 *
 * @see {@link addClusterSpiderfying}
 * @see {@link addStackedLayer}
 * @see {@link toggleLayerClustering}
 */
function addClusterLayer(
  el,
  layerId,
  sourceId,
  popupColumn,
  canCluster,
  clusterOptions,
  stackedOptions,
) {
  el.mapInstance.addLayer(
    {
      id: `${layerId}-clusters`,
      type: 'circle',
      source: sourceId,
      filter: ['has', 'point_count'],
      paint: {
        ...el.clusterOptions?.circleOptions?.paint,
        ...clusterOptions?.circleOptions?.paint,
      },
      layout: {
        ...el.clusterOptions?.circleOptions?.layout,
        ...clusterOptions?.circleOptions?.layout,
      },
    },
    layerId,
  );

  // Add a symbol layer for cluster counts
  el.mapInstance.addLayer(
    {
      id: `${layerId}-cluster-count`,
      type: 'symbol',
      source: sourceId,
      filter: ['has', 'point_count'],
      layout: {
        ...el.clusterOptions?.textOptions?.layout,
        ...clusterOptions?.textOptions?.layout,
      },
      paint: {
        ...el.clusterOptions?.textOptions?.paint,
        ...clusterOptions?.textOptions?.paint,
      },
    },
    layerId,
  );
  el.ourLayers.push(`${layerId}-cluster-count`);
  el.ourLayers.push(`${layerId}-clusters`);

  stackedOptions =
    stackedOptions ?? clusterOptions?.stackedOptions ?? el.clusterOptions?.stackedOptions;
  if (stackedOptions && el.mapInstance.getLayer(layerId)?.type === 'symbol') {
    addStackedLayer(el, layerId, sourceId, stackedOptions);
  }

  addClusterSpiderfying(el, layerId, sourceId, popupColumn, clusterOptions);
  toggleLayerClustering(el.mapInstance, layerId, canCluster);
  addLayerCursor(el.mapInstance, [
    layerId,
    `${layerId}-clusters`,
    `${layerId}-cluster-count`,
    ...(el.mapInstance.getLayer(`${layerId}-stacked`) ? [`${layerId}-stacked`] : []),
  ]);
}

const DEFAULT_STACKED_OPTIONS = {
  size: 0.65,
  text: '*',
  layout: {
    'text-font': ['Open Sans Regular'],
    'text-size': 20,
    'text-anchor': 'left',
    'text-offset': [0.7, -0.6],
  },
  paint: {
    'text-color': '#000000',
    'text-halo-color': '#FFFFFF',
    'text-halo-width': 1.5,
  },
};

/**
 * Add a symbol layer that draws a group of pins at the same point as a single pin, for use when
 * clustering is off. It is on the same source as the pins layer and shows the clusters, so it is
 * clicked like a cluster (and spreads the pins out).
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {string} layerId ID of the pins layer.
 * @param {string} sourceId ID of the source that contains the cluster data.
 * @param {object} stackedOptions Options for the stacked pin.
 * @param {string} [stackedOptions.icon] Image ID of the stacked pin. Defaults to the pins layer's
 *   `icon-image`.
 * @param {number} [stackedOptions.size=0.65] `icon-size` of the stacked pin.
 * @param {string} [stackedOptions.text='*'] Text beside the pin, `null` for none.
 * @param {object} [stackedOptions.layout] Extra layout properties of the symbol layer.
 * @param {object} [stackedOptions.paint] Extra paint properties of the symbol layer.
 * @returns {void}
 */
function addStackedLayer(el, layerId, sourceId, stackedOptions) {
  const map = el.mapInstance;
  const options = { ...DEFAULT_STACKED_OPTIONS };
  for (const [key, value] of Object.entries(stackedOptions)) {
    if (value === undefined) continue;
    if (key === 'layout' || key === 'paint') {
      options[key] = { ...DEFAULT_STACKED_OPTIONS[key], ...value };
    } else {
      options[key] = value;
    }
  }
  const icon = options.icon ?? map.getLayoutProperty(layerId, 'icon-image');
  const iconAnchor = map.getLayoutProperty(layerId, 'icon-anchor');

  map.addLayer(
    {
      id: `${layerId}-stacked`,
      type: 'symbol',
      source: sourceId,
      filter: ['has', 'point_count'],
      layout: {
        ...options.layout,
        'icon-image': icon,
        'icon-size': options.size,
        'icon-allow-overlap': true,
        'text-allow-overlap': true,
        ...(iconAnchor ? { 'icon-anchor': iconAnchor } : {}),
        ...(options.text ? { 'text-field': options.text } : {}),
      },
      paint: options.paint,
    },
    layerId,
  );
  el.ourLayers.push(`${layerId}-stacked`);
}

/**
 * Add spiderfying to clusters.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {string} layerId ID of the layer to add clusters to.
 * @param {string} sourceId ID of the source that contains the cluster data.
 * @param {string} popupColumn Optional popup column for spiderfy pins.
 * @param {object} clusterOptions Optional cluster options to configure clustering behavior.
 * @returns {void}
 *
 * @see {@link closeSpiderfy}
 * @see {@link onClusterClick}
 */
function addClusterSpiderfying(el, layerId, sourceId, popupColumn, clusterOptions) {
  // Close the spiderfy when clicking outside of the spiderfy layers.
  const stackedLayerId = `${layerId}-stacked`;
  const clusterClickLayers = [`${layerId}-clusters`];
  if (el.mapInstance.getLayer(stackedLayerId)) clusterClickLayers.push(stackedLayerId);
  const spiderfyLayers = [
    'spiderfy-lines',
    'spiderfy-pins',
    `${layerId}-cluster-count`,
    ...clusterClickLayers,
    layerId,
  ];
  el.mapInstance.on('click', async (e) => {
    const features = el.mapInstance.queryRenderedFeatures(e.point, {
      layers: spiderfyLayers,
    });
    if (features.length === 0) {
      // Click was NOT on any of the spiderfyLayers - close any open spiderfy
      closeSpiderfy(el);
    }
  });
  el.mapInstance.on('click', clusterClickLayers, (e) => {
    onClusterClick(e, el, layerId, sourceId, clusterOptions || {});
  });

  // When a zoom is started, close any open spiderfy
  el.mapInstance.on('zoomstart', function () {
    if (el.openClusterId) {
      closeSpiderfy(el); // Close any open cluster when zooming starts
    }
  });

  // Add popup functionality to spiderfy-pins if popup column is provided
  if (popupColumn) {
    addLayerPopup(el.mapInstance, 'spiderfy-pins', popupColumn);
  }
}

/**
 * Add the layers (and sources) required for spiderfying clusters on a MapLibre map.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @returns {void}
 *
 * @see {@link addLayerPopup}
 */
function addSpiderfyingLayers(el) {
  el.mapInstance.addSource('spiderfy-lines-source', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: false,
  });
  el.mapInstance.addLayer({
    id: 'spiderfy-lines',
    type: 'line',
    source: 'spiderfy-lines-source',
    paint: el.clusterOptions?.spiderfyOptions?.paint,
    layout: el.clusterOptions?.spiderfyOptions?.layout,
  });
  el.mapInstance.addSource('spiderfy-pins-source', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: false,
  });
  el.mapInstance.addLayer({
    id: 'spiderfy-pins',
    type: 'symbol',
    source: 'spiderfy-pins-source',
  });

  // Report clicks on spread pins to Shiny as a click on the layer they came from.
  // This is done once here (not per layer), as the spiderfy pins layer is shared by all layers.
  if (HTMLWidgets.shinyMode) {
    el.mapInstance.on('click', 'spiderfy-pins', (e) => {
      setShinyClickedFeature(el.id, el.spiderfyLayerId || 'spiderfy-pins', e.features[0], true);
    });
  }
}

const DEFAULT_SPIDERFY_LAYOUT_OPTIONS = {
  layout: 'auto',
  maxCircleCount: 10,
  orderDirection: 'asc',
  spiral: { startRadius: 45, ringGap: 44, spacing: 44 },
  labelOptions: {
    layout: {
      'text-font': ['Open Sans Regular'],
      'text-size': 11,
      'text-offset': [0, 1.6],
      'text-anchor': 'top',
    },
    paint: {
      'text-color': '#08306B',
      'text-halo-color': '#FFFFFF',
      'text-halo-width': 1.5,
    },
  },
};

/**
 * Merge spiderfy layout options. Later sources win, missing (null) values are skipped, and the
 * nested `spiral` and `labelOptions` objects are merged key by key.
 *
 * Note that `spiderfyOptions.layout` is also the name of the line layer's layout properties, so
 * `layout` is only taken as the spiderfy layout ("auto", "circle" or "spiral") when it is a string.
 *
 * @param {...object} sources Spiderfy options, in increasing priority.
 * @returns {object} The merged options.
 */
function mergeSpiderfyLayoutOptions(...sources) {
  const result = {};
  for (const source of sources) {
    if (!source) continue;
    for (const [key, value] of Object.entries(source)) {
      if (value === null || value === undefined) continue;
      if (key === 'layout' && typeof value !== 'string') continue;
      if (key === 'paint') continue;
      if (key === 'spiral') {
        result.spiral = { ...result.spiral, ...value };
      } else if (key === 'labelOptions') {
        result.labelOptions = {
          layout: { ...result.labelOptions?.layout, ...value.layout },
          paint: { ...result.labelOptions?.paint, ...value.paint },
        };
      } else {
        result[key] = value;
      }
    }
  }
  return result;
}

/**
 * Work out the spiderfy layout options for a cluster. Priority, lowest to highest: defaults, the
 * map's cluster options, the layer's cluster options, and then `groupBy.options` when the
 * cluster's pins have more than one distinct value of `groupBy.column`.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {object} clusterOptions Layer level cluster options.
 * @param {object[]} features The pins in the cluster.
 * @returns {object} The spiderfy layout options to use.
 */
function getSpiderfyLayoutOptions(el, clusterOptions, features) {
  const legacyOrder = (options) => ({
    orderKey: options?.orderKey,
    orderDirection: options?.orderDirection,
  });
  const options = mergeSpiderfyLayoutOptions(
    DEFAULT_SPIDERFY_LAYOUT_OPTIONS,
    legacyOrder(el.clusterOptions),
    el.clusterOptions?.spiderfyOptions,
    legacyOrder(clusterOptions),
    clusterOptions?.spiderfyOptions,
  );

  const groupBy = options.groupBy;
  if (groupBy?.column) {
    const values = new Set();
    features.forEach((f) => {
      const value = f.properties?.[groupBy.column];
      if (value !== null && value !== undefined) values.add(value);
    });
    if (values.size > 1) {
      return mergeSpiderfyLayoutOptions(options, groupBy.options);
    }
  }
  return options;
}

/**
 * Update the coordinates of cluster features to spiderfy them around a center point.
 *
 * Pins are laid out on a circle, on a spiral, or on a circle up to `maxCircleCount` pins and a
 * spiral for more. The spiral is Archimedean with a constant distance between neighbouring pins.
 *
 * @param {object} map MapLibre map instance.
 * @param {object[]} features Cluster features to spiderfy.
 * @param {number[]} centerLngLat Cluster center coordinates as [lng, lat].
 * @param {object} [options={}] Optional spiderfy options to configure spiderfying behavior.
 * @param {string} [options.orderKey] Optional property key to order the features by before
 *   spiderfying, nearest the centre first. Missing values go last.
 * @param {string} [options.orderDirection='asc'] Optional order direction ('asc' or 'desc') for
 *   ordering features.
 * @param {string} [options.layout='auto'] 'auto' uses a circle up to `maxCircleCount` pins and then
 *   a spiral, 'circle' and 'spiral' always use that layout.
 * @param {number} [options.baseRadiusPx=50] Minimum radius in pixels of the circle layout. The
 *   circle grows beyond this so that neighbouring pins are `spiral.spacing` apart.
 * @param {number} [options.maxCircleCount=10] Max number of points to have in a circle before
 *   switching to a spiral pattern (when `layout` is 'auto').
 * @param {object} [options.spiral] Spiral sizes in pixels. `startRadius` is the distance of the
 *   first pin from the centre, `ringGap` the distance between turns and `spacing` the distance
 *   between neighbouring pins along the spiral.
 * @returns {object[]} Cluster features with updated coordinates for spiderfying.
 */
function getSpiderfiedFeatures(map, features, centerLngLat, options = {}) {
  const {
    baseRadiusPx = 50,
    maxCircleCount = DEFAULT_SPIDERFY_LAYOUT_OPTIONS.maxCircleCount,
    layout = 'auto',
    orderKey,
    orderDirection = 'asc',
  } = options;
  const { startRadius, ringGap, spacing } = {
    ...DEFAULT_SPIDERFY_LAYOUT_OPTIONS.spiral,
    ...options.spiral,
  };
  if (orderKey) {
    features = features?.sort((a, b) => {
      const aOrderVal = a.properties?.[orderKey];
      const bOrderVal = b.properties?.[orderKey];
      const beforeVal = orderDirection === 'asc' ? -1 : 1;
      const afterVal = orderDirection === 'asc' ? 1 : -1;
      if (aOrderVal == null && bOrderVal == null) return 0;
      if (aOrderVal == null) return 1;
      if (bOrderVal == null) return -1;

      return aOrderVal < bOrderVal ? beforeVal : aOrderVal > bOrderVal ? afterVal : 0; // Sort both number or strings
    });
  }
  const center = map.project(centerLngLat);
  const result = [];
  const total = features.length;

  const place = (feature, x, y) => {
    const coord = map.unproject([x, y]);
    const placed = structuredClone(feature);
    placed.geometry.coordinates = [coord.lng, coord.lat];
    result.push(placed);
  };

  const useCircle = layout === 'circle' || (layout !== 'spiral' && total <= maxCircleCount);
  if (useCircle) {
    // Grow the circle so that neighbouring pins are at least `spacing` apart
    const radius =
      total > 1 ? Math.max(baseRadiusPx, spacing / (2 * Math.sin(Math.PI / total))) : baseRadiusPx;
    const angleStep = (2 * Math.PI) / total;
    for (let i = 0; i < total; i++) {
      const angle = i * angleStep;
      place(features[i], center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle));
    }
  } else {
    // Archimedean spiral with a constant distance between neighbouring points
    const growth = ringGap / (2 * Math.PI); // Radius gained per radian
    let theta = 0;
    for (let i = 0; i < total; i++) {
      const r = startRadius + growth * theta;
      place(features[i], center.x + r * Math.cos(theta), center.y + r * Math.sin(theta));
      theta += spacing / Math.sqrt(r * r + growth * growth);
    }
  }
  return result;
}

/**
 * Show a label from a property under the spiderfied pins, or clear the labels.
 * The spiderfy pins layer is shared by all clusters, so labels from a previous cluster must be
 * cleared when the new cluster has none.
 *
 * @param {object} map MapLibre map instance.
 * @param {object} options Spiderfy layout options, with `labelColumn` and `labelOptions`.
 * @returns {void}
 */
function setSpiderfyLabels(map, options) {
  const layerId = 'spiderfy-pins';
  if (!options.labelColumn) {
    map.setLayoutProperty(layerId, 'text-field', '');
    return;
  }
  Object.entries(options.labelOptions?.layout || {}).forEach(([prop, value]) =>
    map.setLayoutProperty(layerId, prop, value),
  );
  Object.entries(options.labelOptions?.paint || {}).forEach(([prop, value]) =>
    map.setPaintProperty(layerId, prop, value),
  );
  map.setLayoutProperty(layerId, 'text-field', ['coalesce', ['get', options.labelColumn], '']);
}
/**
 * Get the GeoJSON data for the lines used in the spiderfied cluster.
 *
 * @param {number[]} center Cluster center coordinates as [lng, lat].
 * @param {object[]} features Spiderfied cluster features.
 * @returns {object} GeoJSON FeatureCollection with spiderfy lines.
 */
function getSpiderfyLines(center, features) {
  return {
    type: 'FeatureCollection',
    features: features.map((f) => ({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [center, f.geometry.coordinates],
      },
    })),
  };
}

/**
 * Read a cluster option, preferring the layer's options over the map's global cluster options.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {object} clusterOptions Layer level cluster options.
 * @param {string} name Name of the option.
 * @returns {*} The layer option if set, otherwise the global option.
 */
function getClusterOption(el, clusterOptions, name) {
  return clusterOptions?.[name] ?? el.clusterOptions?.[name];
}

/**
 * Open the spiderfy for a cluster.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {string} layerId Layer ID that the cluster belongs to.
 * @param {string} sourceId Source ID of the cluster.
 * @param {number} clusterId ID of the cluster to spiderfy.
 * @param {number[]} clusterCoords Cluster centre as [lng, lat].
 * @param {object} clusterOptions Layer level cluster options.
 * @returns {Promise<void>}
 *
 * @see {@link getSpiderfiedFeatures}
 * @see {@link getSpiderfyLines}
 * @see {@link copyLayerStyle}
 */
async function spiderfyCluster(el, layerId, sourceId, clusterId, clusterCoords, clusterOptions) {
  const spiderfyOptions = clusterOptions?.spiderfyOptions || {};
  const maxSpiderfyPins =
    spiderfyOptions.maxSpiderfyPins || el.clusterOptions.spiderfyOptions?.maxSpiderfyPins;

  el.openClusterId = clusterId; // Store the currently open cluster ID
  el.spiderfyLayerId = layerId; // The layer the spread pins came from

  // Get all features that are in the cluster
  const clusterFeatures = await el.mapInstance
    .getSource(sourceId)
    .getClusterLeaves(clusterId, maxSpiderfyPins);
  const layoutOptions = getSpiderfyLayoutOptions(el, clusterOptions, clusterFeatures);
  // Copy the features and change coords for spiderfying
  const spiderfiedFeatures = getSpiderfiedFeatures(
    el.mapInstance,
    clusterFeatures,
    clusterCoords,
    layoutOptions,
  );
  // Get the lines between the spiderfied points
  const spiderfyLines = getSpiderfyLines(clusterCoords, spiderfiedFeatures);
  el.mapInstance.getSource('spiderfy-lines-source').setData(spiderfyLines);
  el.mapInstance.getSource('spiderfy-pins-source').setData({
    type: 'FeatureCollection',
    features: spiderfiedFeatures,
  });
  // Draw the spread pins over layers that were added after the map was created
  el.mapInstance.moveLayer('spiderfy-lines');
  el.mapInstance.moveLayer('spiderfy-pins');
  copyLayerStyle(el.mapInstance, layerId, 'spiderfy-pins'); // Make sure the style matches the original layer
  // Never hide a spread pin where it touches another symbol (after the style copy, which would
  // otherwise bring the original layer's setting back)
  el.mapInstance.setLayoutProperty('spiderfy-pins', 'icon-allow-overlap', true);
  setSpiderfyLabels(el.mapInstance, layoutOptions);
}
/**
 * Perform actions when a cluster is clicked on the map.
 *
 * With `maxClickZoom` set, the map zooms to the zoom level where the cluster splits up, unless
 * that is beyond `maxClickZoom` (this includes pins at the same point), in which case the cluster
 * is spiderfied. Without it, the cluster is spiderfied at max zoom (or when `zoomOnClick` is
 * `false`) and otherwise the map zooms to fit the cluster's pins.
 * Clicking a cluster that is already spiderfied closes it.
 *
 * @param {object} e Map click event.
 * @param {object} el HTML widget element containing the map instance.
 * @param {string} layerId  Layer ID that the clusters belong to.
 * @param {string} sourceId Source ID of the cluster.
 * @param {object} clusterOptions Cluster options to configure cluster behavior. This includes the
 *   `spiderfyOptions` object for customising spiderfying and `maxClickZoom`.
 * @returns {void}
 *
 * @see {@link closeSpiderfy}
 * @see {@link spiderfyCluster}
 */
async function onClusterClick(e, el, layerId, sourceId, clusterOptions) {
  const map = el.mapInstance;
  clusterOptions = clusterOptions || {};
  const spiderfyOptions = clusterOptions.spiderfyOptions || {};

  // Get the cluster that was clicked
  const stackedLayerId = `${layerId}-stacked`;
  const features = map.queryRenderedFeatures(e.point, {
    layers: [`${layerId}-clusters`, ...(map.getLayer(stackedLayerId) ? [stackedLayerId] : [])],
  });
  if (features.length === 0) return;
  const clusterId = features[0].properties.cluster_id;
  const clusterCoords = features[0].geometry.coordinates;

  // Check this before closing, as closing clears the open cluster ID
  const wasOpen = el.openClusterId === clusterId;
  closeSpiderfy(el); // Close any open cluster before opening a new one
  if (wasOpen) return; // Click was to close spiderfy

  // A stacked pin only stands for pins at the same point, so there is nothing to zoom into
  if (features[0].layer.id === stackedLayerId) {
    await spiderfyCluster(el, layerId, sourceId, clusterId, clusterCoords, clusterOptions);
    return;
  }

  const source = map.getSource(sourceId);
  const maxClickZoom = getClusterOption(el, clusterOptions, 'maxClickZoom');

  if (maxClickZoom != null) {
    const expansionZoom = await source.getClusterExpansionZoom(clusterId);
    if (expansionZoom <= maxClickZoom && map.getZoom() < expansionZoom) {
      map.easeTo({ center: clusterCoords, zoom: expansionZoom, duration: 500 });
      return;
    }
    await spiderfyCluster(el, layerId, sourceId, clusterId, clusterCoords, clusterOptions);
    return;
  }

  const zoomOnClick = clusterOptions.zoomOnClick
    ? clusterOptions.zoomOnClick
    : el.clusterOptions.zoomOnClick;
  // Cluster clicked on max zoom - spiderfy
  if (map.getZoom() >= el.maxZoom || zoomOnClick === false) {
    await spiderfyCluster(el, layerId, sourceId, clusterId, clusterCoords, clusterOptions);
    return;
  }
  // Zoom in on the cluster
  const maxSpiderfyPins =
    spiderfyOptions.maxSpiderfyPins || el.clusterOptions.spiderfyOptions?.maxSpiderfyPins;
  const clusterFeatures = await source.getClusterLeaves(clusterId, maxSpiderfyPins);
  const bounds = getPointFeaturesBounds(clusterFeatures);
  if (bounds) {
    map.fitBounds(bounds, { padding: 100, duration: 500 });
  }
}
const DEFAULT_CLUSTER_OPTS = {
  cluster: true,
  clusterRadius: 50,
  clusterMaxZoom: 24,
  clusterMinPoints: 2,
};
const DEFAULT_NO_CLUSTER_OPTS = {
  cluster: true,
  clusterRadius: 0, // Ensure that points with same coords still cluster
  clusterMaxZoom: 24,
  clusterMinPoints: 2,
};

/**
 * Get cluster options based on the provided clusterOptions object.
 *
 * @param {object} clusterOptions Cluster options object that may contain `cluster` or
 * `can_cluster` properties.
 * @param {string} layerType Type of the layer (e.g., 'symbol', 'circle') to determine default
 * clustering behavior. Symbol layers will always cluster to handle points with the same
 * coordinates.
 * @returns {object} Cluster options to be used in MapLibre source configuration.
 */
function getClusterOptions(clusterOptions, layerType) {
  if (!clusterOptions || layerType !== 'symbol')
    return {
      ...DEFAULT_NO_CLUSTER_OPTS,
      cluster: layerType === 'symbol',
    };

  if (clusterOptions?.cluster === true || clusterOptions?.can_cluster === true) {
    return {
      ...DEFAULT_CLUSTER_OPTS,
      ...clusterOptions,
      cluster: layerType === 'symbol' ? true : false,
    };
  }
  return {
    ...DEFAULT_NO_CLUSTER_OPTS,
    ...clusterOptions,
    cluster: layerType === 'symbol' ? true : false,
  };
}

/**
 * Turn clustering on/off for a specific layer in a MapLibre map.
 *
 * @param {object} map A MapLibre map instance.
 * @param {string} layerId Layer ID to toggle clustering for.
 * @param {boolean} enable Enable or disable clustering for the layer.
 * @returns {void}
 *
 * @see {@link addFilterToLayer}
 */
function toggleLayerClustering(map, layerId, enable) {
  const layer = map.getLayer(layerId);
  if (layer) {
    const sourceId = layer.source; // Assuming layerId is the source ID
    map.getSource(sourceId).setClusterOptions({
      ...getClusterOptions({ cluster: enable }, layer.type),
    });
    const haveClustering = layer.type === 'symbol' ? true : enable;

    if (haveClustering) {
      addFilterToLayer(map, layerId, ['!', ['has', 'point_count']]);
    } else {
      addFilterToLayer(map, layerId, null); // Remove filter to show all points
    }
    // With clustering off, a stacked pin (if the layer has one) replaces the cluster circles
    const hasStacked = !!map.getLayer(`${layerId}-stacked`);
    const showStacked = hasStacked && !enable;
    const visibility = haveClustering && !showStacked ? 'visible' : 'none';
    map.setLayoutProperty(`${layerId}-clusters`, 'visibility', visibility);
    map.setLayoutProperty(`${layerId}-cluster-count`, 'visibility', visibility);
    if (hasStacked) {
      map.setLayoutProperty(`${layerId}-stacked`, 'visibility', showStacked ? 'visible' : 'none');
    }
  }
}

/**
 * Clear the spiderfy layer data to close any open spiderfy clusters.
 *
 * @param {object} el toro element instance.
 * @returns {void}
 */
function closeSpiderfy(el) {
  const map = el.mapInstance;
  // Hide any open spiderfy popup
  if (map._popup) {
    map._popup.remove();
    map._popup = null;
  }
  map.getSource('spiderfy-pins-source').setData({
    type: 'FeatureCollection',
    features: [],
  });
  map.getSource('spiderfy-lines-source').setData({
    type: 'FeatureCollection',
    features: [],
  });
  el.openClusterId = null;
  el.spiderfyLayerId = null;
}
