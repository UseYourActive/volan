# The look of Volan

The owner chose this look on 2026-12-31, for the web client and the Android app. The drawings show **where things are and how they feel**. The [design guide](../../web/docs/design.md) stays the rule for how a page behaves, and the tickets say what a page can do. The drawings may change; whoever changes the look changes them here first.

It should feel like the instruments of a well-made car: much quiet space, one number that matters most, fine lines instead of cards, and one colour for what is urgent.

## Values

| Role | Light | Dark |
| --- | --- | --- |
| Ground | `#F5F5F2` | `#111315` |
| A little apart from the ground | `#EAEAE5` | `#1A1D21` |
| Text | `#111315` | `#F2F0EC` |
| Text that helps | `#62666E` | `#A0A4AB` |
| Line that only separates | `#D8D8D2` | `#33373D` |
| Border of a field | `#62666E` | `#A0A4AB` |
| Accent | `#D93D1A` | `#D93D1A` |

- **The accent** is for what ends soon or has ended, for the main button of a page and for the plus button. Nothing else has it, neither a link nor the chosen entry of a menu. White on it has a contrast of 4.5, but the accent itself as text only 4.1 on the light and 4.1 on the dark ground. So it is a text only from 24 px on, and small text next to it has the colour of text
- **Light and dark** follow the setting of the phone or computer. The layout is the same
- **Type:** Sofia Sans, and Sofia Sans Semi Condensed for the one large number. Both are free (SIL Open Font License) and have Bulgarian letters. They are part of the client and the app, and are never loaded from another server. Digits have equal width. No text is smaller than 14 px
- **Corners** 4 px, distances in steps of 4 px, 24 px to the edge of a phone
- **No** cards, shadows, gradients, signs in coloured circles, or slogans

## What makes it Volan

- **The one large number:** what ends next, in days
- **The line of twelve months** below it: today on the left, a mark for each paper at its day. Two papers that end on the same day stand at the same place
- **The car,** large and without a background. It is the photo of the owner, whose background is taken away. Without a photo there is the outline of a car. The Audi of the drawings is only an example and never part of the client or the app

## What must differ from the drawings

| In a drawing | Build instead |
| --- | --- |
| Prices in "лв." | Euro |
| A menu in English beside Bulgarian texts | Every text in the chosen language |
| Dates such as 02/27/2026 | As `Language` writes them |
| An insurance from 4 March to 4 March | To 3 March, one year less a day |
| All four forms for papers on one page | Only the chosen one, on the whole page |
| The last day of a paper as a large number | A field, because the person can change it |
| A light patch below the car in dark mode | A dark shadow or none |
| Text below 14 px | At least 14 px |
| The lower half of the page empty, for costs and papers | A larger chart, more rows |
| History without a sum | The sum of each month |
| A street name on the dotted way of the map | Beside it |
| Fields and values that no ticket has | Leave them out |

## Web client

| Page | Light | Dark |
| --- | --- | --- |
| Sign in | ![Sign in, light](web-sign-in-light.png) | ![Sign in, dark](web-sign-in-dark.png) |
| My car | ![My car, light](web-my-car-light.png) | ![My car, dark](web-my-car-dark.png) |
| No car yet | ![No car yet, light](web-no-car-light.png) | ![No car yet, dark](web-no-car-dark.png) |
| Add a car | ![Add a car, light](web-add-car-light.png) | ![Add a car, dark](web-add-car-dark.png) |
| Add a paper | ![Add a paper, light](web-add-paper-light.png) | ![Add a paper, dark](web-add-paper-dark.png) |
| Costs | ![Costs, light](web-costs-light.png) | ![Costs, dark](web-costs-dark.png) |

## Phone

| Page | Light | Dark |
| --- | --- | --- |
| Home | ![Home, light](phone-home-light.png) | ![Home, dark](phone-home-dark.png) |
| The plus button | ![The plus button, light](phone-add-light.png) | ![The plus button, dark](phone-add-dark.png) |
| Map | ![Map, light](phone-map-light.png) | ![Map, dark](phone-map-dark.png) |
| Navigation | ![Navigation, light](phone-navigation-light.png) | ![Navigation, dark](phone-navigation-dark.png) |
| Costs | ![Costs, light](phone-costs-light.png) | ![Costs, dark](phone-costs-dark.png) |
| History | ![History, light](phone-history-light.png) | ![History, dark](phone-history-dark.png) |
| Add a car | ![Add a car, light](phone-add-car-light.png) | ![Add a car, dark](phone-add-car-dark.png) |
| Photo of the car | ![Photo of the car, light](phone-car-photo-light.png) | ![Photo of the car, dark](phone-car-photo-dark.png) |
| Add a paper, here a vignette | ![Add a paper, here a vignette, light](phone-add-vignette-light.png) | ![Add a paper, here a vignette, dark](phone-add-vignette-dark.png) |
| Read a receipt | ![Read a receipt, light](phone-receipt-light.png) | ![Read a receipt, dark](phone-receipt-dark.png) |

Map and navigation are drawn with MapLibre from real data, © OpenStreetMap contributors, © OpenMapTiles. The car is small on the map, about 70 px wide, so that the streets around it stay visible. While driving the map is tilted, the buildings are flat, and names stand beside the route.
