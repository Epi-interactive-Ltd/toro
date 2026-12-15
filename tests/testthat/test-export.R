test_that("request_map_image asks the map for an image", {
  sent <- NULL
  proxy <- structure(
    list(
      id = "m",
      session = list(sendCustomMessage = function(type, message) sent <<- list(type, message))
    ),
    class = "mapProxy"
  )
  expect_identical(request_map_image(proxy), proxy)
  expect_identical(sent[[1]], "requestMapImage")
  expect_identical(sent[[2]]$id, "m")
})
