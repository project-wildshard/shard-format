# A patrol stand's page (lane nalati-r4)

Nalati is the last zone writing `timed.encounters`, `elite.construct` and
`elite.entry`. Enc-home moved the room fights' `arena-room.entry` onto
their stand's `page`; this does the same for the night patrol. The
patrol's `page` holds the timed row's fields (owner, draws, guest,
weather, sites, figures) and its `elites` the two elite rows' fields.
I dropped the fields no engine reads: the timed row's `species`, the
construct's `fight`, and the construct's own `weather` and `night`
(the page's weather and owner are the same ones). The engine stands the
three rows from it; once Nalati ships on it, the three kinds go.
