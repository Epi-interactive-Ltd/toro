#' Show a popup at a point on the map
#'
#' Show a popup with HTML content at a longitude/latitude from the server. This is for apps that
#' fetch the popup content when a pin is clicked (e.g. from an API, to keep the map data small),
#' instead of building it in advance for `popup_column`.
#'
#' Any popup that is open is replaced. The popup is closed in the same ways as popups from
#' `popup_column`: when the map moves or zooms, when a layer is toggled and when a spread out
#' cluster is closed.
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @param lng,lat The longitude and latitude of the popup.
#' @param html The HTML content of the popup.
#' @param class_name The CSS class of the popup. Default is `"popup-overlay"`.
#' @return The map proxy object.
#' @export
#'
#' @seealso [close_popups()]
#'
#' @examples
#' if(interactive()){
#' library(shiny)
#' library(toro)
#'
#' ui <- fluidPage(
#'  mapOutput("map"),
#'  actionButton("show", "Show popup")
#' )
#' server <- function(input, output, session) {
#'  output$map <- renderMap({
#'    map()
#'  })
#'
#'  observe({
#'    mapProxy("map") |>
#'      show_popup(lng = 174, lat = -41, html = "<b>Hello</b>")
#'  }) |>
#'    bindEvent(input$show)
#' }
#' }
show_popup <- function(proxy, lng, lat, html, class_name = "popup-overlay") {
  proxy$session$sendCustomMessage(
    "showPopup",
    list(
      id = proxy$id,
      lng = lng,
      lat = lat,
      html = html,
      className = class_name
    )
  )
  proxy
}

#' Close all popups on the map
#'
#' @param proxy The map proxy object created by `mapProxy()`.
#' @return The map proxy object.
#' @export
#'
#' @seealso [show_popup()]
close_popups <- function(proxy) {
  proxy$session$sendCustomMessage("closePopups", list(id = proxy$id))
  proxy
}