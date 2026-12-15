test_that("get_image_template_id builds IDs for any colour", {
  expect_identical(get_image_template_id("pin", fill = "#3182BD"), "pin:#3182BD/#162F3F")
  expect_identical(get_image_template_id("pin", fill = "#3182bd"), "pin:#3182BD/#162F3F")
  expect_identical(
    get_image_template_id("pin", fill = "red", stroke = "#000000"),
    "pin:#FF0000/#000000"
  )
})

test_that("get_image_template_id is vectorised and keeps NA", {
  ids <- get_image_template_id("pin", fill = c("#FFDF7F", NA, "#3182BD"), stroke = "#000000")
  expect_identical(ids, c("pin:#FFDF7F/#000000", NA, "pin:#3182BD/#000000"))
  expect_identical(get_image_template_id("pin", fill = "#FFFFFF", stroke = NA), NA_character_)
})

test_that("get_image_template_id rejects invalid colours", {
  expect_error(get_image_template_id("pin", fill = "not-a-colour"), "valid colour")
})

test_that("add_image_template stores the template on the map", {
  m <- add_image_template(
    map(),
    prefix = "pin",
    svg_path = "M0 0L10 10Z",
    width = 25,
    height = 33,
    scale = 2,
    stroke = "#162F3F",
    fill_rule = "evenodd"
  )
  template <- m$x$imageTemplates$pin
  expect_identical(template$svgPath, "M0 0L10 10Z")
  expect_identical(template$width, 25)
  expect_identical(template$scale, 2)
  expect_identical(template$stroke, "#162F3F")
  expect_identical(template$fillRule, "evenodd")
})

test_that("add_image_template reads the path from an SVG file", {
  file <- tempfile(fileext = ".svg")
  on.exit(unlink(file))
  writeLines(
    c('<svg xmlns="http://www.w3.org/2000/svg">', '<path fill="none"', ' d="M1 1 L2  2Z"/>', "</svg>"),
    file
  )
  m <- add_image_template(map(), "pin", svg_file = file, width = 25, height = 33)
  expect_identical(m$x$imageTemplates$pin$svgPath, "M1 1 L2 2Z")
})

test_that("add_image_template needs exactly one of svg_path and svg_file", {
  expect_error(add_image_template(map(), "pin", width = 1, height = 1), "one of")
  expect_error(
    add_image_template(map(), "pin", svg_path = "M0 0", svg_file = "a.svg", width = 1, height = 1),
    "one of"
  )
})

test_that("add_image_template sends the template to a proxy", {
  sent <- NULL
  proxy <- structure(
    list(
      id = "m",
      session = list(sendCustomMessage = function(type, message) sent <<- list(type, message))
    ),
    class = "mapProxy"
  )
  add_image_template(proxy, "pin", svg_path = "M0 0Z", width = 1, height = 1)
  expect_identical(sent[[1]], "addImageTemplate")
  expect_identical(sent[[2]]$prefix, "pin")
})

test_that("every map has the default pin template", {
  template <- map()$x$imageTemplates[["toro-pin"]]
  expect_identical(template$width, 25)
  expect_identical(template$height, 33)
  expect_identical(template$fillRule, "evenodd")
  expect_match(template$svgPath, "^M12\\.1642 0\\.5C.*7\\.25563Z$")
  expect_identical(get_image_template_id(fill = "#3182BD"), "toro-pin:#3182BD/#162F3F")
})

test_that("add_image_template can replace the default pin", {
  m <- add_image_template(map(), "toro-pin", svg_path = "M0 0Z", width = 1, height = 1)
  expect_identical(m$x$imageTemplates[["toro-pin"]]$svgPath, "M0 0Z")
})
