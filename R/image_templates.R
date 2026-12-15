#' Add an image template to a map or map proxy
#'
#' An image template is a shape (an SVG path) that can be drawn in any colour. Once a template is
#' added, a layer can use an image ID from [get_image_template_id()] for any colour (e.g. as
#' `icon_image`, or in a "colour by" rule), and the map draws the image the first time it is needed.
#' This saves making and adding one image per colour with [add_image()].
#'
#' @param map The map object or map proxy to add the template to.
#' @param prefix The prefix of image IDs that use this template (e.g. `"pin"`).
#' @param svg_path The SVG path data (the `d` attribute of a `<path>`) of the shape. Use this or
#'   `svg_file`.
#' @param svg_file The path to an SVG file to read the path data from (the first `<path>` is used).
#'   Use this or `svg_path`.
#' @param width,height The size of the shape in pixels, as in the SVG.
#' @param scale The scale the image is drawn at. Default is 1. Use 2 to draw at 2x (like 2x PNG
#'   images), and show it with an `icon_size` of 0.5.
#' @param stroke The default outline colour. Default is `"#162F3F"`.
#' @param stroke_width The outline width in pixels, 0 for no outline. Default is 1.
#' @param fill_rule The SVG fill rule, `"nonzero"` (default) or `"evenodd"`.
#' @return The updated map object.
#' @export
#'
#' @seealso [get_image_template_id()] for the image ID of a colour.
#'
#' @examples
#' map() |>
#'   add_image_template(
#'     prefix = "pin",
#'     svg_path = "M12.16 0.5C5.72 0.5 0.5 5.72 0.5 12.16C0.5 20.9 12.16 32.5 12.16 32.5Z",
#'     width = 25,
#'     height = 33,
#'     scale = 2,
#'     fill_rule = "evenodd"
#'   )
add_image_template <- function(
  map,
  prefix,
  svg_path = NULL,
  svg_file = NULL,
  width,
  height,
  scale = 1,
  stroke = "#162F3F",
  stroke_width = 1,
  fill_rule = c("nonzero", "evenodd")
) {
  fill_rule <- match.arg(fill_rule)
  if (!is.character(prefix) || length(prefix) != 1 || is.na(prefix) || !nzchar(prefix)) {
    stop("`prefix` must be a single non-empty string.", call. = FALSE)
  }
  if (is.null(svg_path) == is.null(svg_file)) {
    stop("Provide one of `svg_path` or `svg_file`.", call. = FALSE)
  }
  if (!is.null(svg_file)) {
    svg_path <- .read_svg_path(svg_file)
  }

  template <- list(
    svgPath = svg_path,
    width = width,
    height = height,
    scale = scale,
    stroke = .image_template_colour(stroke),
    strokeWidth = stroke_width,
    fillRule = fill_rule
  )

  if (inherits(map, "mapProxy")) {
    map$session$sendCustomMessage(
      "addImageTemplate",
      list(id = map$id, prefix = prefix, template = template)
    )
  }
  map$x$imageTemplates[[prefix]] <- template
  map
}

#' The default pin image template
#'
#' Every map has a pin template with the prefix `"toro-pin"`, so pins of any colour can be used
#' without adding a template first. The shape is 25 x 33 pixels, drawn at 2x (show it with an
#' `icon_size` of 0.5) with a dark outline and a hole in the middle. Add a template with the same
#' prefix using [add_image_template()] to replace it.
#'
#' @return A template list, as stored by [add_image_template()].
#' @keywords internal
#' @noRd
.default_pin_template <- function() {
  list(
    svgPath = paste0(
      "M12.1642 0.5C5.72226 0.5 0.5 5.72224 0.5 12.1642C0.5 14.3186 0.92168 16.5436 2.13177 ",
      "18.1474L12.1642 31.4434L22.1966 18.1474C23.2958 16.6907 23.8284 14.1156 23.8284 ",
      "12.1642C23.8284 5.72224 18.6062 0.5 12.1642 0.5ZM12.1642 7.25563C14.8747 7.25563 ",
      "17.0728 9.45367 17.0728 12.1642C17.0728 14.8747 14.8747 17.0728 12.1642 17.0728C9.45367 ",
      "17.0728 7.25566 14.8747 7.25566 12.1642C7.25566 9.45367 9.45367 7.25563 12.1642 7.25563Z"
    ),
    width = 25,
    height = 33,
    scale = 2,
    stroke = "#162F3F",
    strokeWidth = 1,
    fillRule = "evenodd"
  )
}
#' Get the image ID of a colour of an image template
#'
#' Use the result for any layout value or expression that takes an image ID (e.g. `icon_image`).
#' The default "toro-pin" template is on every map. Other templates need to be added with
#' [add_image_template()].
#'
#' @param prefix The prefix of the image template. Default is `"toro-pin"`, the default pin.
#' @param fill The fill colour(s), as a hex code (`"#3182BD"`) or a colour name. `NA` gives `NA`.
#' @param stroke The outline colour(s). Default is `"#162F3F"`, the default of
#'   [add_image_template()].
#' @return A character vector of image IDs, such as `"pin:#3182BD/#162F3F"`, the length of the
#'   longest of `fill` and `stroke`. `NA` where a colour is `NA`.
#' @export
#'
#' @seealso [add_image_template()]
#'
#' @examples
#' # The default pin
#' get_image_template_id(fill = "#3182BD")
#'
#' get_image_template_id("pin", fill = "#3182BD")
#'
#' # Vectorised, and NA stays NA
#' get_image_template_id("pin", fill = c("#FFDF7F", NA), stroke = "#000000")
get_image_template_id <- function(prefix = "toro-pin", fill, stroke = "#162F3F") {
  fill <- .image_template_colour(fill)
  stroke <- .image_template_colour(stroke)
  id <- paste0(prefix, ":", fill, "/", stroke)
  id[is.na(fill) | is.na(stroke)] <- NA_character_
  id
}

#' Turn colours into upper case `#RRGGBB` hex codes, keeping `NA`
#'
#' @param colour A vector of colours (names or hex codes).
#' @return A character vector of hex codes.
#' @keywords internal
.image_template_colour <- function(colour) {
  colour <- as.character(colour)
  result <- rep(NA_character_, length(colour))
  known <- !is.na(colour)
  if (any(known)) {
    rgb <- tryCatch(
      grDevices::col2rgb(colour[known]),
      error = function(e) {
        stop("Not a valid colour: ", paste(colour[known], collapse = ", "), call. = FALSE)
      }
    )
    result[known] <- grDevices::rgb(t(rgb), maxColorValue = 255)
  }
  result
}

#' Read the path data of the first path in an SVG file
#'
#' @param svg_file The path to an SVG file.
#' @return The `d` attribute of the first `<path>`.
#' @keywords internal
.read_svg_path <- function(svg_file) {
  if (!file.exists(svg_file)) {
    stop("SVG file not found: ", svg_file, call. = FALSE)
  }
  svg <- paste(readLines(svg_file, warn = FALSE), collapse = " ")
  match <- regmatches(
    svg,
    regexec("<path\\b[^>]*?\\sd\\s*=\\s*(\"([^\"]*)\"|'([^']*)')", svg, perl = TRUE)
  )[[1]]
  if (length(match) == 0) {
    stop("No <path> with a `d` attribute found in: ", svg_file, call. = FALSE)
  }
  path <- if (nzchar(match[3])) match[3] else match[4]
  trimws(gsub("\\s+", " ", path))
}
