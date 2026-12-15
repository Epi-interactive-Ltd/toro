# Additional utility and control tests

# Control panel function that was missing
test_that("add_control_to_panel adds control to specific panel", {
  # Create a proper mock session
  mock_session <- list(
    sendCustomMessage = function(type, message) {
      # Do nothing in test
    }
  )

  proxy <- list(
    id = "test_map",
    session = mock_session
  )
  class(proxy) <- "mapProxy"

  result <- add_control_to_panel(
    proxy,
    panel_id = "test_panel",
    control_type = "custom",
    control_options = list(html = "<div>Test Control</div>"),
    section_title = "Test Section",
    group_id = "test_group"
  )

  expect_s3_class(result, "mapProxy")
})

test_that("add_control_to_panel with positioning options", {
  # Create a proper mock session
  mock_session <- list(
    sendCustomMessage = function(type, message) {
      # Do nothing in test
    }
  )

  proxy <- list(
    id = "test_map",
    session = mock_session
  )
  class(proxy) <- "mapProxy"

  result <- add_control_to_panel(
    proxy,
    panel_id = "main_panel",
    control_type = "timeline",
    control_options = list(startDate = "2024-01-01", endDate = "2024-12-31"),
    section_title = "Timeline Control",
    group_id = "controls_group"
  )

  expect_s3_class(result, "mapProxy")
})

# View control tests if any additional ones exist
test_that("set_zoom handles edge cases", {
  # Create a proper mock session
  mock_session <- list(
    sendCustomMessage = function(type, message) {
      # Do nothing in test
    }
  )

  proxy <- list(
    id = "test_map",
    session = mock_session
  )
  class(proxy) <- "mapProxy"

  # Test minimum zoom
  result_min <- set_zoom(proxy, 0)
  expect_s3_class(result_min, "mapProxy")

  # Test maximum zoom
  result_max <- set_zoom(proxy, 24)
  expect_s3_class(result_max, "mapProxy")
})

test_that("set_bounds validates bounds format", {
  # Create a proper mock session
  mock_session <- list(
    sendCustomMessage = function(type, message) {
      # Do nothing in test
    }
  )

  proxy <- list(
    id = "test_map",
    session = mock_session
  )
  class(proxy) <- "mapProxy"

  # Test with list format bounds
  bounds_list <- list(list(174.6, -36.9), list(174.9, -36.7)) # [[lon1, lat1], [lon2, lat2]]
  result <- set_bounds(proxy, bounds_list, padding = 50)

  expect_s3_class(result, "mapProxy")
})

test_that("map passes cluster click options through to the widget", {
  m <- map(clusterOptions = list(maxClickZoom = 12))
  expect_identical(m$x$options$clusterOptions$maxClickZoom, 12)
  expect_null(map()$x$options$clusterOptions$maxClickZoom)
})

test_that("map passes spiderfy layout options through to the widget", {
  m <- map(
    clusterOptions = list(
      spiderfyOptions = list(
        layout = "spiral",
        spiral = list(startRadius = 60, ringGap = 68, spacing = 68),
        labelColumn = "depth_label"
      )
    )
  )
  opts <- m$x$options$clusterOptions$spiderfyOptions
  expect_identical(opts$layout, "spiral")
  expect_identical(opts$spiral$spacing, 68)
  expect_identical(opts$labelColumn, "depth_label")
})

test_that("map passes touchTapRadius through to the widget", {
  expect_identical(map(touchTapRadius = 20)$x$options$touchTapRadius, 20)
  expect_null(map()$x$options$touchTapRadius)
})

test_that("get_bounds handles data either side of the antimeridian", {
  skip_if_not_installed("sf")
  across <- sf::st_as_sf(
    data.frame(lng = c(178, -178), lat = c(-17, -18)),
    coords = c("lng", "lat"),
    crs = 4326
  )
  expect_identical(get_bounds(across), list(list(178, -18), list(182, -17)))
  expect_identical(
    get_bounds(across, dateline_aware = FALSE),
    list(list(-178, -18), list(178, -17))
  )
})

test_that("get_bounds gives the plain bounds away from the antimeridian", {
  skip_if_not_installed("sf")
  nz <- sf::st_as_sf(
    data.frame(lng = c(170, 175), lat = c(-45, -36)),
    coords = c("lng", "lat"),
    crs = 4326
  )
  expect_identical(get_bounds(nz), list(list(170, -45), list(175, -36)))
  expect_identical(get_bounds(nz, dateline_aware = FALSE), get_bounds(nz))
})

test_that("set_bounds uses dateline aware bounds for sf objects", {
  skip_if_not_installed("sf")
  across <- sf::st_as_sf(
    data.frame(lng = c(178, -178), lat = c(-17, -18)),
    coords = c("lng", "lat"),
    crs = 4326
  )
  expect_identical(set_bounds(map(), across)$x$setBounds$bounds, get_bounds(across))
  expect_identical(
    set_bounds(map(), across, dateline_aware = FALSE)$x$setBounds$bounds,
    get_bounds(across, dateline_aware = FALSE)
  )
})
