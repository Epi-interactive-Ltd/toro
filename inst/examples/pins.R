# Pins of any colour from the default pin template, with stacked pins and a popup shown from the
# server when a pin is clicked.
library(shiny)
library(toro)
library(sf)

data(quakes)
quakes_data <- quakes |>
  sf::st_as_sf(coords = c("long", "lat"), crs = 4326)
quakes_data <- quakes_data[1:100, ]

# Colour the pins by magnitude. No image files are needed, the map draws the default pin in each
# colour the first time a layer asks for it.
mag_breaks <- c(4.5, 5, 5.5, 6)
mag_colours <- c("#C6DBEF", "#6BAED6", "#3182BD", "#08519C", "#CB181D")

# Pins at the same point, shown as one stacked pin when clustering is off
quakes_data <- rbind(quakes_data, quakes_data[rep(1, 5), ])

ui <- fluidPage(
  mapOutput("map", height = "600px")
)

server <- function(input, output, session) {
  output$map <- renderMap({
    map(
      center = c(180, -21),
      zoom = 4,
      touchTapRadius = 20,
      clusterOptions = list(maxClickZoom = 12)
    ) |>
      add_symbol_layer(
        id = "quakes",
        source = quakes_data,
        can_cluster = FALSE,
        layout = get_layout_options(
          "symbol",
          options = list(
            icon_image = get_column_steps(
              "mag",
              breaks = mag_breaks,
              values = get_image_template_id(fill = mag_colours)
            ),
            icon_size = 0.5
          )
        ),
        stacked_options = list(icon = get_image_template_id(fill = "#E6550D"))
      ) |>
      set_bounds(quakes_data)
  })

  # Pins are not given a popup column, so show one from the server instead
  observe({
    clicked <- get_clicked_feature(input$map_feature_click)
    req(clicked)
    coords <- sf::st_coordinates(clicked)
    mapProxy("map") |>
      show_popup(
        lng = coords[1],
        lat = coords[2],
        html = paste0("Magnitude: ", clicked$mag)
      )
  }) |>
    bindEvent(input$map_feature_click)
}

if (interactive()) {
  shinyApp(ui, server)
}
