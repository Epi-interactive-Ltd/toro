library(shiny)
library(dplyr)
library(sf)
library(spData)
library(toro)

nz_data <- spData::nz |>
  dplyr::rename(geometry = geom) |>
  sf::st_transform(4326)

ui <- fluidPage(
  toro::mapOutput("map"),
  actionButton("add_control", "Add control"),
  actionButton("remove_control", "Remove control"),
  checkboxInput("toggle_control", "Toggle control", value = TRUE),
  selectInput("drawn_shapes", "Drawn shapes", choices = c()),
  actionButton("delete_selected_shape", "Delete selected shape"),
  actionButton("update_selected_shape", "Randomise selected shape"),
  selectInput("regions", "Regions", choices = nz_data$Name),
  actionButton("add_selected_shape", "Add selected shape")
)

server <- function(input, output, session) {
  # Render UI -------------------------------------------------------

  output$map <- toro::renderMap({
    toro::map() |>
      add_draw_control(
        modes = c("polygon", "circle", "delete"),
        mode_labels = list(polygon = "POLYGON", circle = "&#11044;"),
        active_colour = "#fff",
        inactive_colour = "#000",
        config = list(direction = "h")
      ) |>
      set_bounds(nz_data)
  })

  # Add the draw control
  observe({
    req(input$map_loaded)
    mapProxy("map") |>
      add_draw_control(
        modes = c("polygon", "circle", "delete"),
        mode_labels = list(polygon = "POLYGON", circle = "&#11044;"),
        active_colour = "#fff",
        inactive_colour = "#000",
        config = list(direction = "h")
      )
  }) |>
    bindEvent(input$add_control)

  # Remove the draw control
  observe({
    req(input$map_loaded)
    mapProxy("map") |>
      remove_draw_control()
  }) |>
    bindEvent(input$remove_control)

  # Toggle the draw control
  observe({
    req(input$map_loaded)
    mapProxy("map") |>
      toggle_draw_control(show = input$toggle_control)
  }) |>
    bindEvent(input$toggle_control)

  # Add a shape
  observe({
    req(input$map_loaded)
    req(input$regions)

    region <- nz_data |>
      filter(Name == input$regions) |>
      rename(id = Name)

    mapProxy("map") |>
      add_drawn_shape(region) |>
      set_bounds(region)
  }) |>
    bindEvent(input$add_selected_shape)

  # Update a shape
  observe({
    req(input$map_loaded)
    req(input$map_all_drawn_shapes)
    req(input$drawn_shapes)

    random_region <- nz_data[round(runif(1, 1, nrow(nz_data))), ]

    mapProxy("map") |>
      update_drawn_shape(shape_id = input$drawn_shapes, random_region)
  }) |>
    bindEvent(input$update_selected_shape)

  # Delete a shape
  observe({
    req(input$map_loaded)
    req(input$map_all_drawn_shapes)
    req(input$drawn_shapes)

    mapProxy("map") |>
      delete_drawn_shape(input$drawn_shapes)
  }) |>
    bindEvent(input$delete_selected_shape)

  # Update the drawn shapes select input with all IDs of current shapes
  observe({
    req(input$map_loaded)

    all_shapes <- get_drawn_shape(input$map_all_drawn_shapes)
    choices <- all_shapes$id
    if (length(choices) == 0) {
      choices <- c()
    }
    selected <- input$drawn_shapes

    if (!selected %in% choices) {
      selected <- NULL
    }
    updateSelectInput(session, "drawn_shapes", choices = choices, selected = selected)
  }) |>
    bindEvent(input$map_all_drawn_shapes)

  # Observe clicks on a feature
  observe({
    req(input$map_feature_click)
    print(get_clicked_feature(input$map_feature_click))
  }) |>
    bindEvent(input$map_feature_click)

  # Observers -------------------------------------------------------------
}

if (interactive()) {
  shinyApp(ui, server)
}
