mock_proxy <- function(env) {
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

test_that("show_popup sends the popup to the map", {
  env <- new.env()
  proxy <- mock_proxy(env)
  result <- show_popup(proxy, lng = 174, lat = -41, html = "<b>Hi</b>")
  expect_identical(result, proxy)
  expect_identical(env$sent[[1]]$type, "showPopup")
  expect_identical(env$sent[[1]]$message$id, "m")
  expect_identical(env$sent[[1]]$message$lng, 174)
  expect_identical(env$sent[[1]]$message$lat, -41)
  expect_identical(env$sent[[1]]$message$html, "<b>Hi</b>")
  expect_identical(env$sent[[1]]$message$className, "popup-overlay")
})

test_that("show_popup passes a custom class name", {
  env <- new.env()
  show_popup(mock_proxy(env), 0, 0, "x", class_name = "my-popup")
  expect_identical(env$sent[[1]]$message$className, "my-popup")
})

test_that("close_popups sends a close message", {
  env <- new.env()
  close_popups(mock_proxy(env))
  expect_identical(env$sent[[1]]$type, "closePopups")
  expect_identical(env$sent[[1]]$message$id, "m")
})
