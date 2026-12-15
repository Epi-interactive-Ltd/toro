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
    layout: { ...spiderfyOptions?.layout },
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
 * @returns {void}
 *
 * @see {@link addClusterSpiderfying}
 * @see {@link toggleLayerClustering}
 */
function addClusterLayer(el, layerId, sourceId, popupColumn, canCluster, clusterOptions) {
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

  addClusterSpiderfying(el, layerId, sourceId, popupColumn, clusterOptions);
  toggleLayerClustering(el.mapInstance, layerId, canCluster);
  addLayerCursor(el.mapInstance, [layerId, `${layerId}-clusters`, `${layerId}-cluster-count`]);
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
  const spiderfyLayers = [
    'spiderfy-lines',
    'spiderfy-pins',
    `${layerId}-cluster-count`,
    `${layerId}-clusters`,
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
  el.mapInstance.on('click', `${layerId}-clusters`, (e) => {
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
}

/**
 * Update the coordinates of cluster features to spiderfy them around a center point.
 *
 * @param {object} map MapLibre map instance.
 * @param {object[]} features Cluster features to spiderfy.
 * @param {number[]} centerLngLat Cluster center coordinates as [lng, lat].
 * @param {object} [options={}] Optional spiderfy options to configure spiderfying behavior.
 * @param {string} [options.orderKey] Optional property key to order the features by before
 *   spiderfying.
 * @param {string} [options.orderDirection='asc'] Optional order direction ('asc' or 'desc') for
 *   ordering features.
 * @param {number} [options.baseRadiusPx=50] Initial radius in pixels for the spiderfy circles.
 * @param {number} [options.spacing=40] Distance in pixels between points in the spiral.
 * @param {number} [options.maxCircleCount=10] Max number of points to have in a circle before
 *   switching to a spiral pattern.
 * @returns {object[]} Cluster features with updated coordinates for spiderfying.
 */
function getSpiderfiedFeatures(map, features, centerLngLat, options = {}) {
  const {
    baseRadiusPx = 50,
    spacing = 40,
    maxCircleCount = 10,
    orderKey,
    orderDirection = 'asc',
  } = options;
  if (orderKey) {
    features = features?.sort((a, b) => {
      const aOrderVal = a.properties?.[orderKey];
      const bOrderVal = b.properties?.[orderKey];
      const beforeVal = orderDirection === 'asc' ? -1 : 1;
      const afterVal = orderDirection === 'asc' ? 1 : -1;
      if (aOrderVal == null) return 1;
      if (bOrderVal == null) return -1;

      return aOrderVal < bOrderVal ? beforeVal : aOrderVal > bOrderVal ? afterVal : 0; // Sort both number or strings
    });
  }
  const center = map.project(centerLngLat);
  const result = [];
  const total = features.length;

  if (total <= maxCircleCount) {
    // Simple circle
    const angleStep = (2 * Math.PI) / total;

    for (let i = 0; i < total; i++) {
      const angle = i * angleStep;
      const x = center.x + baseRadiusPx * Math.cos(angle);
      const y = center.y + baseRadiusPx * Math.sin(angle);
      const coord = map.unproject([x, y]);

      const feature = structuredClone(features[i]);
      feature.geometry.coordinates = [coord.lng, coord.lat];
      result.push(feature);
    }
  } else {
    // Spiral with constant arc length between points
    let θ = 0;
    const b0 = 5; // base growth
    const bGrowth = 0.1; // growth per radian

    for (let i = 0; i < total; i++) {
      const currentB = b0 + bGrowth * θ;
      const r = baseRadiusPx + currentB * θ;
      const x = center.x + r * Math.cos(θ);
      const y = center.y + r * Math.sin(θ);
      const coord = map.unproject([x, y]);

      const feature = structuredClone(features[i]);
      feature.geometry.coordinates = [coord.lng, coord.lat];
      result.push(feature);

      // Approximate next Δθ to maintain constant arc length
      const dθ = spacing / Math.sqrt(currentB * currentB + r * r);
      θ += dθ;
    }
  }
  return result;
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

  // Get all features that are in the cluster
  const clusterFeatures = await el.mapInstance
    .getSource(sourceId)
    .getClusterLeaves(clusterId, maxSpiderfyPins);
  // Copy the features and change coords for spiderfying
  const spiderfiedFeatures = getSpiderfiedFeatures(el.mapInstance, clusterFeatures, clusterCoords, {
    orderKey: clusterOptions.orderKey || el.clusterOptions.orderKey,
    orderDirection: clusterOptions.orderDirection || el.clusterOptions.orderDirection,
  });
  // Get the lines between the spiderfied points
  const spiderfyLines = getSpiderfyLines(clusterCoords, spiderfiedFeatures);
  el.mapInstance.getSource('spiderfy-lines-source').setData(spiderfyLines);
  el.mapInstance.getSource('spiderfy-pins-source').setData({
    type: 'FeatureCollection',
    features: spiderfiedFeatures,
  });
  copyLayerStyle(el.mapInstance, layerId, 'spiderfy-pins'); // Make sure the style matches the original layer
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
  const features = map.queryRenderedFeatures(e.point, {
    layers: [`${layerId}-clusters`],
  });
  if (features.length === 0) return;
  const clusterId = features[0].properties.cluster_id;
  const clusterCoords = features[0].geometry.coordinates;

  // Check this before closing, as closing clears the open cluster ID
  const wasOpen = el.openClusterId === clusterId;
  closeSpiderfy(el); // Close any open cluster before opening a new one
  if (wasOpen) return; // Click was to close spiderfy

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
    const visibility = haveClustering ? 'visible' : 'none';
    map.setLayoutProperty(`${layerId}-clusters`, 'visibility', visibility);
    map.setLayoutProperty(`${layerId}-cluster-count`, 'visibility', visibility);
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
}
