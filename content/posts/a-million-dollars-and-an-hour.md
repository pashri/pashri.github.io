Title: A million dollars and an hour from Town Hall
Date: 2026-12-16
Ref: 26/002
Tags: Housing, Transport, Sydney
Summary: Can you find a home in Sydney for A$1 million or less, within an hour of Town Hall by public transport? For a unit, yes. For a house, not really.
Image: houses.svg

As I prepare a move from Cambridge to Sydney, I was wondering if I could afford a home in Sydney. I've got kids, so I'd like to not have _too_ long a commute, because I want to be able to eat dinner as a family. I thought, maybe one hour, max. I don't know where I'd work, so I just used Sydney Town Hall as a proxy for _the city centre._ I don't want to drive to work, because driving isn't fun if you have to do it every day, and I want to minimise my environmental impact. I've never bought a house before, so I don't even know what to expect in terms of a mortgage, so I thought I'd start with a $1 million cap. I have no idea if this is even remotely possible for me to afford, but the housing market in Sydney is a bit ridiculous.

I want to see where in Sydney I can find housing within a one-hour public transport commute of Sydney Town Hall, for under $1 million. The short answer: you can't really find a house, but you can find a unit (flat/apartment).

I took home sales data from September 2025 to August 2026[^1] and split Sydney into hexagons just under 1 km² each. For each hexagon with ten or more sales, I found the median price. Then I worked out how long it takes to get from there to Sydney Town Hall, at the morning rush hour[^2].

## Houses

There were 1,425 hexagons with enough house sales, and none of them fit both criteria. The cheapest areas within an hour of Town Hall were parts of Granville and Blacktown, where the median price was A$1.1 million. The closest area with a median sale price under A$1 million was in Ingleburn, 64 minutes away, for a A$996,000 median.

{% embed src="area-chart.js" data="houses.json" image="houses.svg" alt="Scatter plot of median house price by minutes to Town Hall. Prices fall as the trip gets longer. No area is in the shaded range of under A$1 million and under an hour." caption="Figure 1. Houses. Each dot is a hexagonal area. The shaded box is A$1 million or less and within an hour of Sydney Town Hall." %}

On average, houses are about 12% cheaper for every extra 10 minutes from Town Hall.

## Units

For units, about half of the hexagons (315 of 636) fit both criteria. Of those, 57 are within half an hour. One part of Redfern, 8 minutes from Town Hall, had a median of A$740,000. Unfortunately, since the sales data doesn't have the number of bedrooms, it's possible that some of those areas that _technically_ fit the criteria are one- and two-bedroom units. I'm hoping for 3+ bedrooms, given my family size.

{% embed src="area-chart.js" data="units.json" image="units.svg" alt="Scatter plot of median unit price by minutes to Town Hall. About half the areas are in the shaded range of under A$1 million and under an hour." caption="Figure 2. Units. The areas that fit are in red." %}

Distance matters less for units. They're only about 6% cheaper for every extra 10 minutes of commuting time, and the link is much weaker (a correlation of −0.29, against −0.64 for houses).

## Try it yourself

Here's a map where you can try it out yourself. It's really just here so that I have a place to keep this for when I find out how much of a mortgage I can really get.

{% embed src="price-map.js" data="price-map.json" caption="Figure 3. Areas within your budget and commute. Point at or tap an area for its prices, or use the button in the corner for full screen." %}

A median isn't the minimum: half the homes in each area sold for less and half sold for more. The trip times also assume that everything runs on time, and that you work near Sydney Town Hall, which you may not. I might not either.

If you want a house for less than a million dollars, however, you'll most probably have to live more than an hour from the city centre.

[^1]: NSW Valuer General. (2026). Property sales information [Data set]. https://valuation.property.nsw.gov.au/embed/propertySalesInformation. I left out part shares and sales marked as not at market price, and combined the rest by area. Units include townhouses on strata title.
[^2]: Timetables are from Transport for NSW. (2026). Timetables complete GTFS [Data set]. https://opendata.transport.nsw.gov.au/dataset/timetables-complete-gtfs. Streets are from OpenStreetMap contributors. https://www.openstreetmap.org/copyright. Trips are for 16 December 2026, and include walks of up to 20 minutes.
