/**
 * @file layer-utils.js
 * @summary Layer utilities for MapLibre maps.
 *
 * @description
 * Utilities to assist with layer management, compatible with MapLibre GL JS.
 */

/**
 *  Add all necessary tiles to the map instance once it has loaded.
 *
 * @param {object} el HTML widget element containing the map instance.
 * @param {object} mapParams Map options containing loaded tiles and initial tile layer.
 * @returns {void}
 *
 * @see {@link hideLayer}
 * @see {@link showLayer}
 * @see {@link addSatelliteTiles}
 * @see {@link addTopoTiles}
 * @see {@link addNatGeoTiles}
 * @see {@link addTerrainTiles}
 * @see {@link addShadedTiles}
 * @see {@link addStreetsTiles}
 */
function initiateTiles(el, mapParams) {
  const loadedTiles = mapParams.options.loadedTiles || ['lightgrey'];
  var initialTiles = mapParams.options.initialTileLayer || mapParams.style || null;
  const fallbackColour = mapParams.options.backgroundColour || '#FFFFFF';
  el.mapInstance.addLayer({
    id: 'background-blue',
    type: 'background',
    paint: { 'background-color': fallbackColour },
  });
  const loadedTileIds = getTileIds(loadedTiles);
  // First add all the tiles that are needed
  if (loadedTileIds.includes('satellite')) {
    const satelliteOptions = mapParams.options.loadedTiles?.satellite || {};
    addSatelliteTiles(el.mapInstance, satelliteOptions);
    el.tileLayers.push('satellite');
    // Do not hide this layer by default
  }
  if (loadedTileIds.includes('lightgrey')) {
    const lightGreyOptions = mapParams.options.loadedTiles?.lightgrey || {};
    addLightGreyTiles(el.mapInstance, lightGreyOptions);
    el.tileLayers.push('lightgrey');
    hideLayer(el.mapInstance, 'lightgrey');
  }
  if (loadedTileIds.includes('topo')) {
    const topoOptions = mapParams.options.loadedTiles?.topo || {};
    addTopoTiles(el.mapInstance, topoOptions);
    el.tileLayers.push('topo');
    hideLayer(el.mapInstance, 'topo');
  }
  if (loadedTileIds.includes('natgeo')) {
    const natgeoOptions = mapParams.options.loadedTiles?.natgeo || {};
    addNatGeoTiles(el.mapInstance, natgeoOptions);
    el.tileLayers.push('natgeo');
    hideLayer(el.mapInstance, 'natgeo');
  }
  if (loadedTileIds.includes('terrain')) {
    const terrainOptions = mapParams.options.loadedTiles?.terrain || {};
    addTerrainTiles(el.mapInstance, terrainOptions);
    el.tileLayers.push('terrain');
    hideLayer(el.mapInstance, 'terrain');
  }
  if (loadedTileIds.includes('shaded')) {
    const shadedOptions = mapParams.options.loadedTiles?.shaded || {};
    addShadedTiles(el.mapInstance, shadedOptions);
    el.tileLayers.push('shaded');
    hideLayer(el.mapInstance, 'shaded');
  }
  if (loadedTileIds.includes('streets')) {
    const streetsOptions = mapParams.options.loadedTiles?.streets || {};
    addStreetsTiles(el.mapInstance, streetsOptions);
    el.tileLayers.push('streets');
    hideLayer(el.mapInstance, 'streets');
  }
  // if (loadedTiles.includes("bathymetric")) {
  //   addBathymetricTiles(el.mapInstance);
  //   el.tileLayers.push("bathymetric");
  //   hideLayer(el.mapInstance, "bathymetric");
  // }

  if (initialTiles == null) {
    initialTiles = el.tileLayers[0]; // Default to the first tile layer if none specified
  }
  // Make sure the initial tile layer is showing
  if (initialTiles && el.tileLayers.includes(initialTiles)) {
    showLayer(el.mapInstance, initialTiles);
  }
}

/**
 * Add a layer to the map instance.
 * Handle popups, hovers, and clustering for the layer.
 *
 * @param {object} el Widget element containing the map instance.
 * @param {object} layer Message containing layer options and other properties.
 * @returns {void}
 */
function addLayerToMap(el, layer) {
  const layerObj = {
    id: layer.id,
    type: layer.type,
    source: layer.source,
    layout: layer.layout || {},
    paint: layer.paint || {},
  };
  const map = el.widgetInstance.getMap();

  if (layer.filter) {
    layerObj.filter = layer.filter; // Add filter if specified
  }

  let sourceId;
  if (typeof layer.source === 'object' && layer.source.type === 'geojson') {
    // Create unique source ID for inline GeoJSON sources
    sourceId = `source-${layer.id}`;

    // Always enable clustering for GeoJSON sources to handle overlapping coordinates
    let sourceOptions = {
      ...layer.source,
      generateId: false,
      ...getClusterOptions(
        {
          cluster: layer.canCluster !== false,
        },
        layer.type,
      ),
    };

    // Add the source to the map
    addDataSourceToMap(map, sourceId, sourceOptions);

    // Update layerObj to reference the source ID
    layerObj.source = sourceId;
  } else if (typeof layer.source === 'string') {
    // Handle string source ID reference
    sourceId = layer.source;
    layerObj.source = layer.source;
  }
  if (layerObj.type === 'text') {
    // Text is actually a symbol layer in MapLibre
    layerObj.type = 'symbol';
  }
  map.addLayer(layerObj, layer.beforeId || 'spiderfy-lines');
  el.ourLayers.push(layerObj.id); // Store the layer ID for later reference

  if (layer.popupColumn) {
    addLayerPopup(map, layerObj.id, layer.popupColumn);
  }
  if (layer.hoverColumn) {
    addLayerHover(map, layerObj.id, layer.hoverColumn);
  }

  // Always add cluster layers for GeoJSON sources to handle overlapping coordinates
  if (
    (typeof layer.source === 'object' &&
      layer.source.type === 'geojson' &&
      layer.canCluster !== false) ||
    layer.type === 'symbol'
  ) {
    addClusterLayer(
      el,
      layerObj.id,
      sourceId,
      layer.popupColumn,
      layer.canCluster,
      layer.clusterOptions,
      layer.stackedOptions,
    );
  }

  // if (layer.onFeatureClick) {
  addLayerOnFeatureClick(el, layerObj.id);
  // }
}

/**
 * Add a feature click event to a specific layer in a MapLibre map.
 *
 * @param {object} el Widget element containing the map instance.
 * @param {string} layerId Layer ID to add the feature click event to.
 * @returns {void}
 */
function addLayerOnFeatureClick(el, layerId) {
  if (HTMLWidgets.shinyMode) {
    el.mapInstance.on('click', layerId, (e) => {
      const feature = e.features[0];
      setShinyClickedFeature(el.id, layerId, feature);
    });
  }
}

/**
 * Set the map tile layer.
 *
 * @param {object} el Widget element containing the map instance.
 * @param {string} layerId Selected tile layer ID to set.
 * @returns {void}
 */
function setTileLayer(el, layerId) {
  // Check if it's an image Tile layer - want to keep the old selected tiles under it

  const currentTileSet = el.widgetInstance.getCurrentTiles();
  const isImageTile = el.widgetInstance.getAvailableImageLayerTiles().includes(layerId);

  el.tileLayers.forEach(function (id) {
    var visibility = id === layerId ? 'visible' : 'none';
    if (id === 'satellite' || (isImageTile && id === currentTileSet)) {
      visibility = 'visible'; // Always show satellite layer underneath
    }
    el.mapInstance.setLayoutProperty(id, 'visibility', visibility);
  });

  // Update any tile selector controls to reflect the current tile
  if (el.mapInstance._tileSelectorControl && el.mapInstance._tileSelectorControl.setTile) {
    const currentControlTile = el.mapInstance._tileSelectorControl.getCurrentTile();
    if (currentControlTile !== layerId) {
      const tileSelectorId = `tile-selector-${widgetInstance.getId()}`;
      // Use setTile method but without triggering the callback to avoid infinite loops
      const tileSelector = document.getElementById(tileSelectorId);
      if (tileSelector) {
        tileSelector.value = layerId;
      }
      // Directly update the stored current tile without triggering callback
      if (el.mapInstance._tileSelectorControl.getCurrentTile) {
        el.mapInstance._tileSelectorControl.currentTile = layerId;
      }
    }
  }
}

/**
 * Hide a specific layer in a MapLibre map.
 *
 * @param {object} map MapLibre map instance.
 * @param {string} layerId ID of the layer to hide.
 * @returns {void}
 */
function hideLayer(map, layerId) {
  const visibility = map.getLayoutProperty(layerId, 'visibility');
  if (visibility !== 'none' && layerId !== 'satellite') {
    map.setLayoutProperty(layerId, 'visibility', 'none');
    syncLegendVisibilityByMap(map, layerId);
  }
}

/**
 * Show a specific layer in a MapLibre map.
 *
 * @param {object} map MapLibre map instance.
 * @param {string} layerId ID of the layer to show.
 * @returns {void}
 */
function showLayer(map, layerId) {
  const visibility = map.getLayoutProperty(layerId, 'visibility');
  if (visibility !== 'visible') {
    map.setLayoutProperty(layerId, 'visibility', 'visible');
    syncLegendVisibilityByMap(map, layerId);
  }
}

/**
 * Add the National Geographic World Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @note The National Geographic world map tiles are only fully available up to
 *        zoom level 11. After that, the tiles in the middle of the ocean are blank.
 *        They can still zoom a bit further on land, but set this as max
 *        so that there are no blank tiles overall.
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addNatGeoTiles(map, options) {
  const maxZoom = options.maxZoom || 11;
  map.addSource('natgeo', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution:
      'National Geographic, Esri, Garmin, HERE, UNEP-WCMC, USGS, NASA, ESA, METI, NRCAN, GEBCO, NOAA, increment P Corp.',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'natgeo',
    type: 'raster',
    source: 'natgeo',
    paint: {},
  });
}

/**
 * Add the Light Grey Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addLightGreyTiles(map, options) {
  const maxZoom = options.maxZoom || 11;
  map.addSource('lightgrey', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/arcgis/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution: 'Esri, HERE, Garmin, (c) OpenStreetMap contributors, and the GIS user community',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'lightgrey',
    type: 'raster',
    source: 'lightgrey',
    paint: {},
  });
}

/**
 * Add tiles from a custom map server to the MapLibre map.
 *
 * @param {object} widgetInstance Map widget instance containing the map.
 * @param {string} tileId ID to use for the tile layer source and layer.
 * @param {string} mapServiceUrl URL template for the tile service, e.g., "https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer".
 * @param {boolean} isImageTileset Whether this tileset should be treated as an image layer (to be kept under other layers) or a base tile layer.
 * @param {object} options Options for the tile layer, such as maxZoom.
 */
function addTilesFromMapServer(
  widgetInstance,
  tileId,
  mapServiceUrl,
  isImageTileset = false,
  ...options
) {
  const map = widgetInstance.getMap();
  map.addSource(tileId, {
    type: 'raster',
    tiles: [mapServiceUrl + '/tile/{z}/{y}/{x}'],
    tileSize: 256,
    // attribution:
    //   "National Geographic, Esri, Garmin, HERE, UNEP-WCMC, USGS, NASA, ESA, METI, NRCAN, GEBCO, NOAA, increment P Corp.",
    maxzoom: options.maxZoom || 11,
  });
  map.addLayer({
    id: tileId,
    type: 'raster',
    source: tileId,
    paint: {},
  });
  var availableTiles = widgetInstance.getAvailableTiles();
  var imageLayerTiles = widgetInstance.getAvailableImageLayerTiles();

  if (isImageTileset === true) {
    if (!imageLayerTiles.includes(tileId)) {
      imageLayerTiles.push(tileId);
      widgetInstance.setAvailableImageLayerTiles(imageLayerTiles);
    }
  }

  if (!availableTiles.includes(tileId) && !isImageTileset) {
    availableTiles.push(tileId);
    widgetInstance.setAvailableTiles(availableTiles);
  }

  if (widgetInstance.getInitialTiles() !== tileId) {
    hideLayer(map, tileId);
  }
}

/**
 * Add all layers from the ArcGIS FeatureServer as a single combined source/layer.
 * Each feature gets a `zoom_id` property corresponding to its layer index.
 *
 * @param {object} el Widget element containing the map instance.
 * @param {string} gridColour Line color for the grid.
 * @returns {void}
 */
function addLatLngGrid(el, gridColour = '#000000') {
  // There are 4 layers
  const minZoomLevels = [0, 2.5, 3.5, 4.5];
  const maxZoomLevels = [2.5, 3.5, 4.5, 20];
  const baseUrl =
    'https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/World_Latitude_and_Longitude_Grids/FeatureServer';
  fetch(baseUrl + '?f=json')
    .then((response) => response.json())
    .then((serviceInfo) => {
      if (!serviceInfo.layers) return;
      // Fetch all layers in parallel
      return Promise.all(
        serviceInfo.layers.map((layer) => {
          const layerId = layer.id;
          if (layerId > 3) return Promise.resolve(); // Skip layers beyond 3
          const queryUrl = `${baseUrl}/${layerId}/query?where=1=1&outFields=*&f=geojson`;
          return fetch(queryUrl)
            .then((response) => response.json())
            .then((data) => {
              // Add zoom_id property to each feature
              if (data && data.features) {
                const combined = {
                  type: 'FeatureCollection',
                  features: data.features,
                };
                el.mapInstance.addSource(`lat-lng-grid${layerId}`, {
                  type: 'geojson',
                  data: combined,
                });
                el.mapInstance.addLayer(
                  {
                    id: `lat-lng-grid-zoom${layerId}`,
                    type: 'line',
                    source: `lat-lng-grid${layerId}`,
                    paint: {
                      'line-color': gridColour,
                      'line-width': 1,
                      'line-opacity': 0.6,
                    },
                    maxzoom: maxZoomLevels[layerId],
                    minzoom: minZoomLevels[layerId],
                  },
                  el.ourLayers[0], // Add before any other layer added by user
                );
                el.ourLayers.push(`lat-lng-grid-zoom${layerId}`);
              }
            });
        }),
      );
    });
}

/**
 * Hide or show the lat/lng grid layers on the map.
 * Does nothing if the layers are not present.
 *
 * @param {object} el Widget element containing the map instance.
 * @param {boolean} show Hide or show the lat/lng grid layers.
 * @returns {void}
 */
function toggleLatLngGrid(el, show) {
  el.ourLayers.forEach((layerId) => {
    if (layerId.startsWith('lat-lng-grid-zoom')) {
      const visibility = show === true ? 'visible' : 'none';
      el.mapInstance.setLayoutProperty(layerId, 'visibility', visibility);
    }
  });
}

/**
 * Add the Topographic World Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @note The Topographic world map tiles are only fully available up to
 *        zoom level 14. After that, the tiles in the middle of the ocean are blank.
 *        They can still zoom a bit further on land, but set this as max
 *        so that there are no blank tiles overall.
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addTopoTiles(map, options) {
  const maxZoom = options.maxZoom || 14;
  map.addSource('topo', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/arcgis/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution:
      'Sources: Esri, HERE, Garmin, Intermap, increment P Corp., GEBCO, USGS, FAO, NPS, NRCAN, GeoBase, IGN, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), (c) OpenStreetMap contributors, and the GIS User Community',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'topo',
    type: 'raster',
    source: 'topo',
    paint: {},
  });
}

/**
 * Add the Terrain Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @note The Terrain world map tiles are only fully available up to
 *        zoom level 8. After that, the tiles in the middle of the ocean are blank.
 *        They can still zoom a bit further on land, but set this as max
 *        so that there are no blank tiles overall.
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addTerrainTiles(map, options) {
  const maxZoom = options.maxZoom || 8;
  map.addSource('terrain', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/arcgis/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution: 'Sources: Esri, USGS, NOAA',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'terrain',
    type: 'raster',
    source: 'terrain',
    paint: {},
  });
}

/**
 * Add the Streets Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @note The Streets world map tiles are only fully available up to
 *        zoom level 14. After that, the tiles in the middle of the ocean are blank.
 *        They can still zoom a bit further on land, but set this as max
 *        so that there are no blank tiles overall.
 
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addStreetsTiles(map, options) {
  const maxZoom = options.maxZoom || 14;
  map.addSource('streets', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/arcgis/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution:
      'Sources: Esri, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCan, Esri Japan, METI, Esri China (Hong Kong), Esri Korea, Esri (Thailand), NGCC, (c) OpenStreetMap contributors, and the GIS User Community',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'streets',
    type: 'raster',
    source: 'streets',
    paint: {},
  });
}

/**
 * Add the Shaded Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @note The shaded world map tiles are only fully available up to
 *        zoom level 12. After that, the tiles in the middle of the ocean are blank.
 *        They can still zoom a bit further on land, but set this as max
 *        so that there are no blank tiles overall.
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addShadedTiles(map, options) {
  const maxZoom = options.maxZoom || 12;
  map.addSource('shaded', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/arcgis/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution: 'Copyright:(c) 2014 Esri',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'shaded',
    type: 'raster',
    source: 'shaded',
    paint: {},
  });
}

/**
 * Add the Satellite Imagery Map tiles to the MapLibre map.
 *
 * This is needed if the map tiles ever need to be changed to this tile set
 * regardless of what tiles show initially.
 *
 * @note The Satellite map tiles are only available up to zoom level 12.
 *        After that, the tiles in the middle of the ocean are blank.
 *        They can still zoom a bit further on land, but set this as max
 *        so that there are no blank tiles overall.
 *
 * @param {object} map A MapLibre map instance.
 * @param {object} options Options for the tile layer, such as maxZoom.
 * @returns {void}
 */
function addSatelliteTiles(map, options) {
  const maxZoom = options.maxZoom || 12;
  map.addSource('satellite', {
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    attribution: 'Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxzoom: maxZoom,
  });
  map.addLayer({
    id: 'satellite',
    type: 'raster',
    source: 'satellite',
    paint: {},
  });
}

/**
 * Filter the data that appears in a specific layer of a MapLibre map.
 *
 * @param {object} map A MapLibre map instance.
 * @param {string} layerId Layer ID to filter data for.
 * @param {string[]} filter Filter to apply to the layer.
 * @returns {void}
 */
function addFilterToLayer(map, layerId, filter) {
  map.setFilter(layerId, filter);
}

/**
 * Open the popup of a feature, replacing any open popup.
 *
 * @param {object} map MapLibre map instance.
 * @param {object} feature The feature to show the popup of.
 * @param {object} lngLat The location of the click/tap that opened it, used when the feature is
 *   not a point and to pick the copy of the world to show the popup in.
 * @param {string} popupColumn Column name in the feature's properties to use for the popup content.
 * @returns {void}
 */
function openFeaturePopup(map, feature, lngLat, popupColumn) {
  // Close any existing popups before opening a new one
  closeAllPopups(map);

  const description = feature.properties[popupColumn];

  // Don't show popup if the property doesn't exist or is undefined/null
  if (description === undefined || description === null) {
    return;
  }

  // For non-Point geometries (LineString, Polygon), use the clicked location
  let coordinates =
    feature.geometry.type === 'Point'
      ? feature.geometry.coordinates.slice()
      : [lngLat.lng, lngLat.lat];

  // Ensure that if the map is zoomed out such that multiple
  // copies of the feature are visible, the popup appears
  // over the copy being pointed to.
  coordinates[0] = getNearestWorldLng(lngLat.lng, coordinates[0]);

  const popup = new maplibregl.Popup({ className: 'popup-overlay' })
    .setLngLat(coordinates)
    .setHTML(description)
    .addTo(map);
  map._popup = popup;
}

/**
 * Add a popup to a specific layer in a MapLibre map.
 *
 * @param {object} map MapLibre map instance.
 * @param {string} layerId ID of the layer to add a popup to.
 * @param {string} popupColumn Column name in the layer's properties to use for the popup content.
 */
function addLayerPopup(map, layerId, popupColumn) {
  // Remember which layers have popups (used for touch taps)
  map._popupColumns = { ...map._popupColumns, [layerId]: popupColumn };

  map.on('click', layerId, (e) => {
    openFeaturePopup(map, e.features[0], e.lngLat, popupColumn);
  });

  addLayerCursor(map, [layerId]);
}

/**
 * Make taps on touch screens find pins near the tap, as the hit area of a pin is small and a tap
 * often misses it. A tap is a single finger touch that is short and moves little. The popup of the
 * nearest pin (of a layer with a popup, or a spread out pin) within `radius` pixels is opened. If
 * there is none, popups are closed.
 *
 * The map starts moving as a tap ends on some devices, which would close the popup that was just
 * opened, so popup closes from moving are ignored for a short time after (see
 * `setupPopupCloseHandlers`).
 *
 * @param {object} map MapLibre map instance.
 * @param {number} radius Distance in pixels around a tap to look for pins.
 * @returns {void}
 */
function addTouchTapPopups(map, radius) {
  const MAX_TAP_MS = 500;
  const MAX_TAP_MOVE_PX = 30;
  const IGNORE_MOVE_CLOSE_MS = 400;
  const canvas = map.getCanvas();
  let start = null;

  canvas.addEventListener(
    'touchstart',
    (e) => {
      // Only a single finger touch can be a tap
      start =
        e.touches.length === 1
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() }
          : null;
    },
    { passive: true },
  );

  canvas.addEventListener(
    'touchend',
    (e) => {
      const touch = e.changedTouches[0];
      const wasTap =
        start &&
        e.touches.length === 0 &&
        e.changedTouches.length === 1 &&
        Date.now() - start.time < MAX_TAP_MS &&
        Math.hypot(touch.clientX - start.x, touch.clientY - start.y) < MAX_TAP_MOVE_PX;
      start = null;
      if (!wasTap) return;

      const rect = canvas.getBoundingClientRect();
      const point = { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
      const popupColumns = map._popupColumns || {};
      const layers = Object.keys(popupColumns).filter((id) => map.getLayer(id));

      const features = layers.length
        ? map.queryRenderedFeatures(
            [
              [point.x - radius, point.y - radius],
              [point.x + radius, point.y + radius],
            ],
            { layers },
          )
        : [];

      // Pick the pin nearest the tap
      let nearest = null;
      let nearestDistance = Infinity;
      for (const feature of features) {
        if (feature.geometry.type !== 'Point') continue;
        const projected = map.project(feature.geometry.coordinates);
        const distance = Math.hypot(projected.x - point.x, projected.y - point.y);
        if (distance < nearestDistance) {
          nearest = feature;
          nearestDistance = distance;
        }
      }

      if (nearest) {
        map._ignoreMoveCloseUntil = Date.now() + IGNORE_MOVE_CLOSE_MS;
        openFeaturePopup(map, nearest, map.unproject(point), popupColumns[nearest.layer.id]);
      } else {
        closeAllPopups(map);
      }
    },
    { passive: true },
  );
}
/**
 * Move a longitude to the copy of the world that is nearest a reference longitude.
 * Needed when the map is zoomed out so that several copies of the world are visible.
 *
 * @param {number} referenceLng The longitude to be nearest to (e.g. the map centre or a click).
 * @param {number} lng The longitude to move.
 * @returns {number} The longitude `lng` (plus or minus a multiple of 360) nearest `referenceLng`.
 */
function getNearestWorldLng(referenceLng, lng) {
  while (Math.abs(referenceLng - lng) > 180) {
    lng += referenceLng > lng ? 360 : -360;
  }
  return lng;
}

/**
 * Show a popup at a point on the map, replacing any open popup.
 * The popup is stored in `map._popup`, so it is closed in the same ways as layer popups (when the
 * map moves or zooms, a layer is toggled, or a spiderfy closes).
 *
 * @param {object} map MapLibre map instance.
 * @param {number} lng Longitude of the popup.
 * @param {number} lat Latitude of the popup.
 * @param {string} html HTML content of the popup.
 * @param {string} [className='popup-overlay'] CSS class of the popup.
 * @returns {void}
 *
 * @see {@link closeAllPopups}
 */
function showPopup(map, lng, lat, html, className = 'popup-overlay') {
  closeAllPopups(map);
  // If the map shows several copies of the world, use the one nearest the centre
  lng = getNearestWorldLng(map.getCenter().lng, lng);
  map._popup = new maplibregl.Popup({ className }).setLngLat([lng, lat]).setHTML(html).addTo(map);
}
/**
 * Add a hover to a specific layer in a MapLibre map.
 *
 * @param {object} map MapLibre map instance.
 * @param {string} layerId ID of the layer to add a hover to.
 * @param {string} hoverColumn Column name in the layer's properties to use for the hover content.
 */
function addLayerHover(map, layerId, hoverColumn) {
  let popup;
  map.on('mouseenter', layerId, (e) => {
    map.getCanvas().style.cursor = 'pointer';
    const coordinates = e.lngLat;
    const description = e.features[0].properties[hoverColumn];

    popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      className: 'hover-overlay',
    })
      .setLngLat(coordinates)
      .setHTML(description)
      .addTo(map);
  });

  map.on('mousemove', layerId, (e) => {
    if (popup) {
      const coordinates = e.lngLat;
      const description = e.features[0].properties[hoverColumn];
      popup.setLngLat(coordinates).setHTML(description); // update both position and content
    }
  });

  map.on('mouseleave', layerId, () => {
    map.getCanvas().style.cursor = '';
    if (popup) {
      popup.remove();
      popup = null;
    }
  });
}

/**
 * Add a cursor style to a specific layer on hover in a MapLibre map.
 *
 * @param {object} map MapLibre map instance.
 * @param {string[]} layerIds Array of layer IDs to add the cursor style to.
 * @param {string} [cursorStyle="pointer"] The cursor style to apply when hovering over the layer(s).
 * @returns {void}
 */
function addLayerCursor(map, layerIds, cursorStyle = 'pointer') {
  // Change the cursor to a pointer when the mouse is over the places layer.
  map.on('mouseenter', layerIds, () => {
    map.getCanvas().style.cursor = cursorStyle;
  });

  // Change it back to a pointer when it leaves.
  map.on('mouseleave', layerIds, () => {
    map.getCanvas().style.cursor = '';
  });
}

/**
 * Close all open popups on the map.
 * This function closes both click-based popups (stored in map._popup) and any other popups that may exist.
 *
 * @param {object} map MapLibre map instance.
 * @returns {void}
 */
function closeAllPopups(map) {
  // Close the main popup stored in map._popup (from addLayerPopup clicks)
  if (map._popup && map._popup.isOpen()) {
    map._popup.remove();
    map._popup = null;
  }

  // Close any other popups that might exist on the map
  // Note: This covers any popups created by other parts of the code
  const popups = document.querySelectorAll('.maplibregl-popup');
  popups.forEach((popupElement) => {
    const popup = popupElement._popup;
    if (popup && popup.isOpen && popup.isOpen()) {
      popup.remove();
    } else {
      // Fallback: remove the DOM element directly if popup object is not accessible
      popupElement.remove();
    }
  });
}

/**
 * Copy the style from one layer to another in a MapLibre map.
 *
 * Used in spiderfying to copy the style from the original layer to the spiderfy layers, so that they look the same.
 *
 * @param {object} map MapLibre map instance.
 * @param {string} fromLayerId ID of the layer to copy style from.
 * @param {string} toLayerId ID of the layer to copy style to.
 * @returns {void}
 */
function copyLayerStyle(map, fromLayerId, toLayerId) {
  const fromLayer = map.getLayer(fromLayerId);
  if (!fromLayer) return;

  const toLayer = map.getLayer(toLayerId);
  if (!toLayer) return;

  try {
    // Copy paint properties
    const paintProps = map.getStyle().layers.find((l) => l.id === fromLayerId).paint || {};
    Object.keys(paintProps).forEach((prop) => {
      try {
        const value = map.getPaintProperty(fromLayerId, prop);
        // Only set property if the value is defined and not null
        if (value !== undefined && value !== null) {
          map.setPaintProperty(toLayerId, prop, value);
        }
      } catch (error) {
        console.warn(
          `Failed to copy paint property ${prop} from ${fromLayerId} to ${toLayerId}:`,
          error,
        );
      }
    });

    // Copy layout properties
    const layoutProps = map.getStyle().layers.find((l) => l.id === fromLayerId).layout || {};
    Object.keys(layoutProps).forEach((prop) => {
      try {
        const value = map.getLayoutProperty(fromLayerId, prop);
        // Only set property if the value is defined and not null
        if (value !== undefined && value !== null) {
          map.setLayoutProperty(toLayerId, prop, value);
        }
      } catch (error) {
        console.warn(
          `Failed to copy layout property ${prop} from ${fromLayerId} to ${toLayerId}:`,
          error,
        );
      }
    });
  } catch (error) {
    console.warn(`Failed to copy layer style from ${fromLayerId} to ${toLayerId}:`, error);
  }
}
