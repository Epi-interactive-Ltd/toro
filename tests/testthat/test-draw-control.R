mock_draw_proxy <- function(env) {
  structure(
    list(
      id = "m",
      session = list(
        sendCustomMessage = function(type, message) {
          env$sent <- c(env$sent, list(list(type = type, message = message)))
        }
      )
    ),
    class = "mapProxy"
  )
}

square_sf <- function(id = "a") {
  sf::st_sf(
    id = id,
    geometry = sf::st_sfc(
      sf::st_polygon(list(rbind(c(0, 0), c(1, 0), c(1, 1), c(0, 0)))),
      crs = 4326
    )
  )
}

test_that("add_draw_control adds the control to the map", {
  m <- add_draw_control(map(), id = "draw", modes = c("polygon", "delete"), position = "top-left")
  control <- m$x$controls[[1]]
  expect_identical(control$type, "draw")
  expect_identical(control$controlId, "draw")
  expect_identical(control$position, "top-left")
  expect_identical(control$modes, list(c("polygon", "delete")))
  expect_identical(control$config$direction, "v")
})

test_that("add_draw_control merges config", {
  m <- add_draw_control(map(), config = list(direction = "h"))
  expect_identical(m$x$controls[[1]]$config$direction, "h")
})

test_that("add_draw_control sends the control to a proxy", {
  env <- new.env()
  add_draw_control(mock_draw_proxy(env), id = "draw")
  expect_identical(env$sent[[1]]$type, "addDraw")
  expect_identical(env$sent[[1]]$message$options$controlId, "draw")
})

test_that("add_draw_control accepts sf and GeoJSON features", {
  skip_if_not_installed("sf")
  from_sf <- add_draw_control(map(), features = square_sf())$x$controls[[1]]$features
  expect_identical(from_sf$type, "FeatureCollection")
  expect_identical(from_sf$features[[1]]$id, "a")
  expect_identical(from_sf$features[[1]]$geometry$type, "Polygon")

  geojson <- geojsonsf::sf_geojson(square_sf())
  from_json <- add_draw_control(map(), features = geojson)$x$controls[[1]]$features
  expect_identical(from_json$features[[1]]$geometry$type, "Polygon")
})

test_that("remove and toggle draw control send messages", {
  env <- new.env()
  proxy <- mock_draw_proxy(env)
  remove_draw_control(proxy, id = "draw")
  toggle_draw_control(proxy, show = TRUE, id = "draw")
  toggle_draw_control(proxy, show = FALSE)
  types <- vapply(env$sent, function(x) x$type, character(1))
  expect_identical(types, c("removeDraw", "showDrawControl", "hideDrawControl"))
  expect_identical(env$sent[[1]]$message$controlId, "draw")
  expect_identical(env$sent[[3]]$message$controlId, "draw_control")
})

test_that("shape functions send messages to the draw control", {
  skip_if_not_installed("sf")
  env <- new.env()
  proxy <- mock_draw_proxy(env)
  delete_drawn_shape(proxy, "shape-1", draw_control_id = "draw")
  update_drawn_shape(proxy, "shape-1", square_sf())
  add_drawn_shape(proxy, square_sf("b"))

  expect_identical(env$sent[[1]]$type, "deleteDrawnShape")
  expect_identical(env$sent[[1]]$message$shapeId, "shape-1")
  expect_identical(env$sent[[1]]$message$controlId, "draw")

  expect_identical(env$sent[[2]]$type, "updateDrawnShape")
  expect_identical(env$sent[[2]]$message$shapeId, "shape-1")
  expect_identical(env$sent[[2]]$message$geometry$features[[1]]$id, "shape-1")

  expect_identical(env$sent[[3]]$type, "addDrawnShape")
  expect_identical(env$sent[[3]]$message$controlId, "draw_control")
  expect_identical(env$sent[[3]]$message$geometry$features[[1]]$id, "b")
})

test_that("shape coordinates are rounded to 9 decimal places", {
  skip_if_not_installed("sf")
  shape <- sf::st_sf(
    id = "a",
    geometry = sf::st_sfc(
      sf::st_polygon(list(rbind(c(0.1234567891234, 0), c(1, 0), c(1, 1), c(0.1234567891234, 0)))),
      crs = 4326
    )
  )
  result <- .normalise_draw_geometry(shape)
  expect_identical(result$features[[1]]$geometry$coordinates[[1]][[1]][[1]], 0.123456789)
})

test_that("multi-part geometries are converted to the largest part with a warning", {
  skip_if_not_installed("sf")
  small <- list(rbind(c(0, 0), c(1, 0), c(1, 1), c(0, 0)))
  large <- list(rbind(c(10, 10), c(20, 10), c(20, 20), c(10, 10)))
  multi <- sf::st_sf(
    id = "a",
    geometry = sf::st_sfc(sf::st_multipolygon(list(small, large)), crs = 4326)
  )
  expect_warning(result <- .fix_feature(multi), "MULTIPOLYGON")
  expect_identical(nrow(result), 1L)
  expect_identical(as.character(sf::st_geometry_type(result)), "POLYGON")
  expect_identical(as.numeric(sf::st_bbox(result)[["xmin"]]), 10)
})

test_that("non sf input is left alone by .fix_feature", {
  geojson <- '{"type":"Feature","geometry":{"type":"Point","coordinates":[1,2]},"properties":{}}'
  expect_identical(.fix_feature(geojson), geojson)
})

test_that("get_drawn_shape reads one shape and a list of shapes", {
  skip_if_not_installed("sf")
  shape <- paste0(
    '{"id":"abc","type":"Feature","geometry":{"type":"Point","coordinates":[1,2]},',
    '"properties":{"mode":"point"}}'
  )
  one <- get_drawn_shape(shape)
  expect_identical(one$id, "abc")

  many <- get_drawn_shape(paste0("[", shape, ",", shape, "]"))
  expect_identical(nrow(many), 2L)
  expect_identical(many$id, c("abc", "abc"))
})
