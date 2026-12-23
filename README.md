# Għajn boat days

**Live:** https://ghajn-boat-days.vercel.app

![The painted boat in Marsaxlokk harbour](img/cover.jpg)

A concept website for a made-up boat trip company in Malta. A painted luzzu sails around the island as you scroll, from dawn in Marsaxlokk to night in Valletta.

Designed and built by [Muhammad Aawaiz Ijaz](https://portfolio1-hazel-seven.vercel.app). Għajn is not a real company, and the prices and booking form are samples.

## What's in it

- One continuous 3D scene driven by scroll: harbour, sea arch, clear lagoon, underwater, sunset and night
- A paint tool: pick a home port, a hull colour and a name, and that boat sails through the rest of the page
- Water with live reflections, foam and a see-through lagoon, plus fireworks when a booking is saved
- Trips, a wind picker, and a booking form with validation
- Responsive from phone to desktop, keyboard friendly, and respects reduced motion

## How it's made

Plain HTML, CSS and JavaScript with [three.js](https://threejs.org). There are no 3D model files: the boat, village, cliffs and city are generated in `scene.js`.

| File | What it does |
| --- | --- |
| `index.html` | Page content and styles |
| `app.js` | Trips, winds, booking, island map and clock |
| `scene.js` | The 3D world, water, light and camera |
| `img/` | Stills rendered from the same scene |

## Run it

There is no build step. Serve the folder with any static server:

```
npx serve .
```

Coastline data: Natural Earth.
