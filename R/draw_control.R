#' Add a draw control to the map
#'
#' The draw control allows users to draw shapes (polygons, lines, points, circles and freehand
#' shapes) on the map, using [Terra Draw](https://terradraw.io/). Drawn shapes are static: once
#' finished they can be clicked and deleted (with the `"delete"` mode) but not edited.
#'
#' In Shiny, the control reports to these inputs (where `map` is the ID of the map):
#'  \itemize{
#'    \item `input$map_shape_created`: A GeoJSON string of a shape when it is finished. Use
#'      [get_drawn_shape()] to convert it to an `sf` object.
#'    \item `input$map_all_drawn_shapes`: A GeoJSON string of all shapes, when a shape is created,
#'      added, updated or deleted. Use [get_drawn_shape()] to convert it to an `sf` object.
#'    \item `input$map_shape_deleted`: The ID of a shape deleted with the `"delete"` mode.
#'    \item `input$map_feature_click`: The clicked shape, as for clicks on layers. Use
#'      [get_clicked_feature()]. `layerId` is the ID of the draw control, and the shape's ID is in
#'      `properties$id`.
#'    \item `input$map_draw_state`: A list with `mode` (`"polygon"`, `"line"`, `"point"`,
#'      `"circle"` or `"freehand"`) and `state` (`"started"`, `"finished"` or `"cancelled"`), as a
#'      shape starts to be drawn, is finished, or drawing stops without a shape (e.g. another mode
#'      was chosen or Escape was pressed). The map has the class `toro-drawing` while drawing, and
#'      Escape cancels drawing wherever focus is on the page.
#'    \item `input$map_added_shape`: Only when [add_drawn_shape()] could not add a shape, with the
#'      reason.
#'  }
#'
#' Shapes get an ID when they are created. Shapes added with [add_drawn_shape()] also get a new
#' ID, and the `id` they were added with is kept in their `toro_id` property.
#'
#' For a more in-depth example see the
#' [Draw control](https://epi-interactive-ltd.github.io/toro/articles/examples/controls/draw-control.html)
#' article.
#'
#' @param map The map or map proxy object.
#' @param id The ID for the draw control. Default is `"draw_control"`. Adding a control with an ID
#'    that is already used replaces that control.
#' @param position The position of the draw control on the map. Default is `"top-right"`.
#'    Options are "top-left", "top-right", "bottom-left", "bottom-right".
#' @param modes A vector of modes to enable in the draw control. Default is `c("polygon")`.
#'    Options include "polygon", "delete", "line", "circle", "freehand", and "point".
#'    With "delete", clicking a shape removes it.
#' @param active_colour The colour of the shape that is selected (clicked). Default is
#'    `"#04AAC1"`.
#' @param inactive_colour The colour for the other shapes. Default is `"#04AAC1"`.
#' @param mode_labels A named list of labels (which can be HTML) for each mode.
#'    For example, `list(polygon = "Draw Polygon", delete = "Delete Shape")`. Modes without a label
#'    use their name.
#' @param features Optional. An `sf` object or GeoJSON string of pre-drawn shapes to
#'    populate the draw control with on initialisation. Multi-part geometries are converted
#'    to single parts (see [add_drawn_shape()]).
#' @param config A list of extra options. `direction` is `"v"` (the default, buttons in a column)
#'    or `"h"` (buttons in a row).
#' @return The map or map proxy object for chaining.
#' @export
#'
#' @seealso [get_drawn_shape()] to retrieve the drawn shape as an `sf` object in Shiny,
#'   [remove_draw_control()], [toggle_draw_control()].
#'
#' @example inst/examples/draw-control.R
add_draw_control <- function(
  map,
  id = "draw_control",
  position = "top-right",
  modes = c("polygon"),
  active_colour = "#04AAC1",
  inactive_colour = "#04AAC1",
  mode_labels = list(),
  features = NULL,
  config = list()
) {
  # Convert sf or GeoJSON string to a plain list for JSON serialisation
  if (!is.null(features)) {
    features <- .normalise_draw_geometry(features)
  }

  default_config <- list(
    # editable = FALSE, # This is not currently supported
    direction = "v"
  )
  draw_config <- utils::modifyList(default_config, config)

  control <- list(
    type = "draw",
    controlId = id,
    position = position,
    modes = list(modes),
    activeColour = active_colour,
    inactiveColour = inactive_colour,
    modeLabels = mode_labels,
    features = features,
    config = draw_config
  )

  if (inherits(map, "mapProxy")) {
    map$session$sendCustomMessage(
      "addDraw",
      list(id = map$id, options = control)
    )
  } else {
    if (is.null(map$x$drawControl)) {
      map$x$drawControl <- control
      map$x$controls <- c(map$x$controls, list(control))
    }
  }
  map
}
#' Remove the draw control from the map
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @param id The ID of the draw control to remove. Default is `"draw_control"`.
#' @return The map proxy object for chaining.
#' @export
#'
#' @example inst/examples/draw-control.R
remove_draw_control <- function(proxy, id = "draw_control") {
  if (inherits(proxy, "mapProxy")) {
    proxy$session$sendCustomMessage(
      "removeDraw",
      list(id = proxy$id, controlId = id)
    )
  }
  proxy
}

#' Toggle the visibility of the draw control on a map
#'
#' Hiding the control also hides the shapes drawn with it, and showing it again brings them back.
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @param show Logical indicating whether to show or hide the control. Default is `TRUE`.
#' @param id The ID of the draw control to show or hide. Default is `"draw_control"`.
#' @return The map proxy object for chaining.
#' @export
#'
#' @example inst/examples/draw-control.R
toggle_draw_control <- function(proxy, show = TRUE, id = "draw_control") {
  if (inherits(proxy, "mapProxy")) {
    proxy$session$sendCustomMessage(
      ifelse(show, "showDrawControl", "hideDrawControl"),
      list(id = proxy$id, controlId = id)
    )
  }
  proxy
}

#' Delete a drawn shape from the map
#'
#' The ID of the shape is provided by the draw control when a shape is created (in the `id` of the
#' sf object from [get_drawn_shape()]).
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @param shape_id The ID of the shape to delete.
#' @param draw_control_id The ID of the draw control the shape belongs to. Default is
#'   `"draw_control"`.
#' @return The map proxy object for chaining.
#' @export
#'
#' @example inst/examples/draw-control.R
delete_drawn_shape <- function(proxy, shape_id, draw_control_id = "draw_control") {
  proxy$session$sendCustomMessage(
    "deleteDrawnShape",
    list(id = proxy$id, shapeId = shape_id, controlId = draw_control_id)
  )
  proxy
}

#' Update the geometry of an existing drawn shape on the map
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @param shape_id The ID of the shape to update, as provided by the draw control.
#' @param new_geometry The new geometry for the shape, provided as an `sf`
#' object, GeoJSON string, or list that can be converted to GeoJSON. Its properties replace the
#' properties of the shape.
#' @param draw_control_id The ID of the draw control the shape belongs to. Default is
#'   `"draw_control"`.
#' @return The map proxy object for chaining.
#' @export
#'
#' @example inst/examples/draw-control.R
update_drawn_shape <- function(proxy, shape_id, new_geometry, draw_control_id = "draw_control") {
  new_geometry <- .normalise_draw_geometry(new_geometry, shape_id = shape_id)

  proxy$session$sendCustomMessage(
    "updateDrawnShape",
    list(id = proxy$id, geometry = new_geometry, controlId = draw_control_id, shapeId = shape_id)
  )
  proxy
}

#' Add a shape to the map as a drawn shape object
#'
#' Terra draw only handles single part POLYGON, LINESTRING and POINT shapes. Multi-part geometries
#' (MULTIPOLYGON and MULTILINESTRING) are converted with a warning, keeping only the largest
#' polygon or longest line of each. Coordinates are rounded to 9 decimal places.
#'
#' The shape gets a new ID. The `id` it is added with (if any) is kept in its `toro_id` property.
#' If a shape can't be added, the reason is in `input$<mapId>_added_shape`.
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @param new_geometry The geometry for the new shape, provided as an `sf`
#' object, GeoJSON string, or list that can be converted to GeoJSON.
#' @param draw_control_id The ID of the draw control to add the shape to. Default is
#'   `"draw_control"`.
#' @return The map proxy object for chaining.
#' @export
#'
#' @example inst/examples/draw-control.R
add_drawn_shape <- function(proxy, new_geometry, draw_control_id = "draw_control") {
  new_geometry <- .normalise_draw_geometry(new_geometry)

  proxy$session$sendCustomMessage(
    "addDrawnShape",
    list(id = proxy$id, geometry = new_geometry, controlId = draw_control_id)
  )
  proxy
}

#' Normalise the geometry input for adding/updating drawn shapes.
#'
#' @keywords internal
#' @noRd
.normalise_draw_geometry <- function(features, shape_id = NULL) {
  features <- .fix_feature(features)

  if (inherits(features, c("sf", "data.frame", "tbl"))) {
    features <- .validate_source_data(features)
  }

  if (is.character(features)) {
    features <- jsonlite::fromJSON(features, simplifyVector = FALSE)
  }

  if (!is.list(features) || is.null(features$type)) {
    stop("new_geometry must be a GeoJSON Feature or FeatureCollection")
  }

  if (!is.null(shape_id)) {
    shape_id <- as.character(shape_id[[1]])
  }

  .clean_feature <- function(feature) {
    if (is.null(feature$id) && !is.null(feature$properties$id)) {
      feature$id <- feature$properties$id
    }

    # Terra draw does not accept coordinates with more than 9 decimal places
    feature$geometry$coordinates <- rapply(
      feature$geometry$coordinates,
      round,
      classes = "numeric",
      how = "replace",
      digits = 9
    )

    feature
  }

  if (identical(features$type, "FeatureCollection")) {
    feats <- features$features
    if (is.null(feats)) {
      feats <- list()
    }

    feats <- lapply(feats, .clean_feature)

    # update_drawn_shape should target a single existing feature id
    if (!is.null(shape_id) && length(feats) == 1) {
      feats[[1]]$id <- shape_id
    }

    features$features <- feats
    return(features)
  }

  if (identical(features$type, "Feature")) {
    features <- .clean_feature(features)
    if (!is.null(shape_id)) {
      features$id <- shape_id
    }
    return(features)
  }

  stop("new_geometry must be a GeoJSON Feature or FeatureCollection")
}

#' Convert multi-part geometries to the single-part geometries that terra draw can handle
#'
#' Terra draw only accepts POLYGON, LINESTRING and POINT features. A MULTIPOLYGON or
#' MULTILINESTRING row is split into its parts and only the largest (by area) or longest (by
#' length) part is kept, with a warning. Anything that is not an `sf` object (e.g. GeoJSON) is
#' returned as it is.
#'
#' @param geometry An `sf` object, or something else to return unchanged.
#' @return The geometry with multi-part rows converted.
#' @keywords internal
#' @noRd
.fix_feature <- function(geometry) {
  if (!inherits(geometry, c("sf", "sfc"))) {
    return(geometry)
  }
  if (inherits(geometry, "sfc")) {
    geometry <- sf::st_sf(geometry = geometry)
  }
  if (nrow(geometry) == 0) {
    return(geometry)
  }

  features <- lapply(seq_len(nrow(geometry)), function(i) {
    geom <- geometry[i, ]
    geom_type <- as.character(sf::st_geometry_type(geom))

    if (!geom_type %in% c("MULTIPOLYGON", "MULTILINESTRING")) {
      return(geom)
    }

    converting_to <- if (geom_type == "MULTIPOLYGON") "POLYGON" else "LINESTRING"
    # Casting repeats the attributes for each part, which warns
    geom <- suppressWarnings(sf::st_cast(geom, converting_to))

    extra_message <- ""
    if (nrow(geom) > 1) {
      # Draw can only handle a feature for each shape. Keep the largest polygon or longest line.
      size <- if (geom_type == "MULTIPOLYGON") sf::st_area(geom) else sf::st_length(geom)
      geom <- geom[which.max(size), ]
      extra_message <- paste(
        "\n The conversion has resulted in multiple features, only the largest will be kept."
      )
    }

    warning(
      paste(
        "The geometry being added is of type",
        geom_type,
        "which is not an accepted type (POLYGON, POINT, LINESTRING), attempting conversion to",
        converting_to,
        extra_message
      ),
      call. = FALSE
    )
    geom
  })
  do.call(rbind, features)
}