---
checked: 2026-12-31
---
# How to choose the look of Volan

**When:** before the theme is made, and again when the look should change · **You need:** a Google account. Google Stitch is free at the moment and has a daily limit

The pages are designed by a tool made for app screens, from the real apps the owner likes. The agents then build what was chosen.

## What the real apps do

Seen in their pictures in the App Store on 2026-12-31.

| App | What makes it look good | What we leave out |
| --- | --- | --- |
| Tesla | The car itself is the largest thing on the page, on a nearly black ground. Under it, plain rows: a sign, a name, the present value in grey. No boxes | |
| Rivian | One very large number, one car, one strong colour for what happens now (green while charging, orange while heating) | |
| Waze | The map fills the page. The next turn is a black band at the top, time and distance a sheet at the bottom, the route one thick violet line | Cartoon figures |
| CarApp.bg | A photo of the car with plate, kilometres and the papers with their end date on it; three quick actions below; days left on each reminder | Everything is the same blue, and too much stands on one page |
| CarDiary | One card for the car: photo, plate, papers in rows | Thin and slanted type, an outline round everything |
| Drivvo | The history is a line in time with a coloured sign for each kind, amounts in a column on the right; a round plus in the middle of the bar | Many tiles of equal weight |

So: the owner's own car is the picture, one thing per page is large, lists are rows and not cards, and a colour means something.

## Draw it

1. Open https://stitch.withgoogle.com and sign in. It is a website; nothing is installed
2. Click into the large box "Describe your design". Leave "Stitch Agent" as it is
3. If you like, add two or three pictures of apps with the paper clip
4. Paste this text, with the colour of your own car, and press the arrow that points up. The drafts appear on the next page

   ```text
   Design a phone app called Volan. It is a private companion for one person's own car in Bulgaria: papers that expire, fuel, costs, repairs, where the car is parked, and navigation. It is a tool people open for thirty seconds next to the car, in bright sun or at night. It is not a marketing page.

   Draw three clearly different visual directions of the same home screen, each in light and dark. Name each direction in two words.

   Home screen, from top to bottom:
   - The car as the hero: a large photo of a grey Audi A3 Sportback, cut out, about 40 percent of the screen. Name "Audi A3", plate "B 1234 KX", 187 420 km.
   - One line that matters most now, set very large: "12 days" and small under it "until the vignette ends".
   - Plain rows, no cards: Insurance, 4 March; Inspection, 27 February; Tax, paid; Parked, Slivnitsa Blvd, 5 min walk. Each has a thin sign on the left and the value on the right.
   - Three quick actions: Fuel, Repair, Scan receipt.
   - A bottom bar: Car, Map, a round plus button, Costs, History.

   Style: calm, precise, confident, like the instrument panel of a well made car. Study how the Tesla and Rivian apps use one large number, one car and a lot of quiet space, and how Waze keeps the map dominant. Do not copy their colours, signs or names.

   Type: one characterful grotesque typeface that supports Cyrillic. Numbers with equal width. Strong contrast between very large and small.
   Colour: a neutral ground and exactly one accent, chosen for each direction. Amber and red only for something that ends soon or has ended.
   Do not use: purple or blue gradients, glass effects, cards inside cards, an icon in a coloured circle before every line, everything centred, large shadows, emoji, stock slogans.
   Touch targets at least 48 px, text contrast at least 4.5 to 1.
   ```

5. Look at the three. Is none of them right, say in one sentence what is wrong ("too empty", "looks like a bank") and let it draw again
6. When one is right, send these one after the other, each beginning with **"In direction [name], keep the same style:"**

   ```text
   Map screen. The map fills the whole screen. The parked car is a clear marker, my position is a dot. A sheet at the bottom: Parked at Slivnitsa Blvd, today 08:40, 5 min walk, button "Lead me there". Two friends are markers with their initials.
   ```

   ```text
   Navigation while driving, dark. A solid band at the top: arrow, 300 m, "Tsar Osvoboditel Blvd". One thick route line. At the bottom: arrival 18:42, 24 min, 11 km. Current speed 47 and the limit 50 in the lower left. Readable at arm's length in one second.
   ```

   ```text
   History. A vertical line in time grouped by month, December 2026: Fuel 41.2 l 58.90 €, Oil and filters 142.00 €, Vignette 44.50 €, Winter tyres 380.00 €. Amounts in one column on the right. The sum of the month is large at the top.
   ```

   ```text
   Add fuel. A form that takes fifteen seconds: a button to scan the receipt first, then litres, price, kilometres and a switch "full tank". One main button at the bottom. Show also how a wrong value is explained at its field.
   ```

   ```text
   The home screen and History on a laptop, 1440 px wide, and the home screen with Bulgarian texts: "12 дни до края на винетката", "Застраховка", "Технически преглед", "Данък", "Паркирана".
   ```

## Hand it over

1. Open **Export** or **Share**, and take the pictures and, when it is offered, the file `DESIGN.md` or a ZIP
2. Give them to the agents: open a [new idea](https://github.com/UseYourActive/volan/issues/new?template=idea.yml), write "Build this look" with the name of the direction, and drag the files into the text

**It worked when:** a ticket for the theme appears with your pictures in it. The colours, the type and the spaces go into the theme of the web client, and the Android app takes them from there. Angular Material and Material for Android stay: they carry any look and already work with a keyboard, a screen reader and large type.

**If it did not:** the limit of the day is used up, so go on tomorrow. The same text also works in other tools that draw app screens.
