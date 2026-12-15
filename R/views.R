#' Set the map zoom level
#'
#' @param map The map or map proxy object.
#' @param zoom The zoom level to set. Default is 2.
#' @return The map or map proxy object for chaining.
#' @export
#'
#' @examples
#'  map() |>
#'   set_zoom(5)
set_zoom <- function(map, zoom) {
  if (inherits(map, "mapProxy")) {
    map$session$sendCustomMessage("setMapZoom", list(id = map$id, zoom = zoom))
  }
  if (is.null(map$x$setZoom)) {
    map$x$setZoom <- zoom
  }
  map
}

#' Compute a bounding box for an `sf` object that correctly handles antimeridian crossings
#'
#' A naive `sf::st_bbox()` calculation on data that straddles the antimeridian (180th meridian) -
#' for example, data centered around Fiji - produces a bounding box spanning almost the entire
#' globe. This happens because some coordinates are stored as longitudes just under 180 (e.g. 179)
#' and others just under -180 (e.g. -179), even though they are geographically close together. The
#' naive `xmin`/`xmax` then span nearly -180 to 180, centering the box near longitude 0 (over
#' Africa) instead of over the actual data.
#'
#' This function detects that case by comparing the naive longitude span against the span you get
#' if you "unroll" negative longitudes into the 0-360 range (so e.g. 179 and -179 become 179 and
#' 181, a span of 2 rather than 358), and uses whichever span is narrower.
#'
#' @param bounds An `sf` object.
#' @param dateline_aware If `FALSE`, the plain bounding box is returned.
#' @return A list with `xmin`, `ymin`, `xmax`, and `ymax` elements. Note that `xmax` (and, in
#'    principle, `xmin`) may fall outside the usual -180 to 180 range when the bounding box crosses
#'    the antimeridian - this is intentional, and is supported directly by MapLibre GL JS's
#'    `fitBounds()`.
#' @keywords internal
#' @noRd
.antimeridian_safe_bbox <- function(bounds, dateline_aware = TRUE) {
  coords <- sf::st_coordinates(bounds)
  lons <- coords[, "X"]
  lats <- coords[, "Y"]

  # The "naive" bounding box, equivalent to what sf::st_bbox() would give you.
  naive_xmin <- min(lons)
  naive_xmax <- max(lons)
  naive_span <- naive_xmax - naive_xmin

  # The bounding box if negative longitudes are shifted into the 0-360 range, giving a contiguous
  # range for data that crosses the antimeridian.
  shifted_lons <- ifelse(lons < 0, lons + 360, lons)
  shifted_xmin <- min(shifted_lons)
  shifted_xmax <- max(shifted_lons)
  shifted_span <- shifted_xmax - shifted_xmin

  if (dateline_aware && shifted_span < naive_span) {
    xmin <- shifted_xmin
    xmax <- shifted_xmax
  } else {
    xmin <- naive_xmin
    xmax <- naive_xmax
  }

  list(
    xmin = xmin,
    ymin = min(lats),
    xmax = xmax,
    ymax = max(lats)
  )
}

#' Get the bounds in the correct format
#'
#' This function takes either a list of two coordinate pairs or an sf object and returns the bounds
#' in the correct format for the JS function.
#'
#' @param bounds A list of two coordinate pairs or an sf object.
#' @param dateline_aware Whether bounds of an sf object are calculated across the antimeridian. See
#'   [get_bounds()].
#' @return A list of two coordinate pairs in the format `list(list(lon1, lat1), list(lon2, lat2))`.
#' @keywords internal
validate_bounds <- function(bounds, dateline_aware = TRUE) {
  if (inherits(bounds, "sf")) {
    bounds <- get_bounds(bounds, dateline_aware = dateline_aware)
  }
  bounds
}

#' Get the bounds of an sf object
#'
#' Get the bounding box of an `sf` object as a list of two coordinate pairs, which can be passed
#' to [set_bounds()].
#'
#' With `dateline_aware = TRUE` the bounds are correct for data on both sides of the antimeridian
#' (the 180th meridian), such as Fiji, or New Zealand and the Chatham Islands. The plain longitude
#' span of that data is nearly the whole world (e.g. -178 to 178). If shifting negative longitudes by
#' +360 gives a smaller span, the shifted span is used (e.g. 178 to 182). `xmax` can then be above
#' 180, which MapLibre accepts.
#'
#' @param sf_df An `sf` object in longitude/latitude (EPSG:4326).
#' @param dateline_aware Whether to use the smaller span across the antimeridian. Default is `TRUE`.
#'   Use `FALSE` for the plain bounding box.
#' @return A list of two coordinate pairs, in the format
#'   `list(list(xmin, ymin), list(xmax, ymax))`.
#' @export
#'
#' @seealso [set_bounds()]
#'
#' @examples
#' fiji <- sf::st_as_sf(
#'   data.frame(lng = c(178, -178), lat = c(-17, -18)),
#'   coords = c("lng", "lat"),
#'   crs = 4326
#' )
#'
#' # list(list(178, -18), list(182, -17))
#' get_bounds(fiji)
#'
#' # list(list(-178, -18), list(178, -17))
#' get_bounds(fiji, dateline_aware = FALSE)
get_bounds <- function(sf_df, dateline_aware = TRUE) {
  bbox <- .antimeridian_safe_bbox(sf_df, dateline_aware = dateline_aware)
  list(
    list(bbox$xmin, bbox$ymin),
    list(bbox$xmax, bbox$ymax)
  )
}

#' Set the map bounds
#'
#' @param map The map or map proxy object.
#' @param bounds One of two formats:
#' - A list of two coordinate pairs: `list(list(lon1, lat1), list(lon2, lat2))`
#' - An `sf` object, which will be converted to a bounding box (see [get_bounds()])
#' @param padding The padding around the bounds in pixels. Default is 50.
#' @param options A list of extra options to pass directly to the
#'   [MapLibre GL JS `fitBounds` function](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/FitBoundsOptions/).
#'   \itemize{
#'     \item maxZoom: The maximum zoom level to set. Default is the object's `maxZoom`.
#'     \item linear: The type of map transition, see the above `fitBounds` function documentation
#'       for more information.
#'   }
#' @param dateline_aware Whether the bounds of an `sf` object are calculated across the
#'   antimeridian, so that data either side of it (e.g. Fiji) is not fitted as nearly the whole
#'   world. Default is `TRUE`. See [get_bounds()]. Ignored if `bounds` is a list.
#' @return The map or map proxy object for chaining.
#' @export
#'
#' @examples
#' # Load libraries
#' library(toro)
#' library(spData)
#' library(sf)
#'
#' nz_data <- spData::nz_height |>
#'   sf::st_transform(4326)
#'
#' map() |>
#'   set_bounds(list(list(-79, 43), list(-73, 45)))
#'
#' map() |>
#'  set_bounds(bounds = nz_data)
set_bounds <- function(
  map,
  bounds,
  padding = 50,
  options = list(
    maxZoom = map$maxZoom,
    linear = FALSE
  ),
  dateline_aware = TRUE
) {
  bounds <- validate_bounds(bounds, dateline_aware = dateline_aware)
  options <- list(
    bounds = bounds,
    padding = padding,
    options = options
  )
  # For JS need to be: [[-79, 43], [-73, 45]]
  # We use lists to achieve this: list(list(-79, 43), list(-73, 45))

  if (inherits(map, "mapProxy")) {
    map$session$sendCustomMessage(
      "setMapBounds",
      list(id = map$id, options = options)
    )
  }
  map$x$setBounds <- options
  map
}
