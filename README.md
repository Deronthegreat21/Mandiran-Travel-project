# Mandiran Travel

A website for Mandiran Travel: a marketing homepage with booking enquiries, plus a free trip-planner tool. It is plain HTML, CSS and JavaScript, with no build step and no dependencies.

## Pages

- **`index.html`: homepage**
  - Hero search box that filters destinations by name, country or tag.
  - 12 destinations with region filters (Asia, Europe, Africa, Americas, Oceania).
  - 6 curated packages with what's included and per-person prices.
  - Booking enquiry form with validation and a live price estimate. "Enquire" and "Book this trip" buttons prefill it.
- **`planner.html`: trip planner** (saved in the browser's `localStorage`)
  - Trip name, dates and a countdown.
  - Day-by-day itinerary, sorted automatically.
  - Budget tracker with a progress meter and per-category breakdown.
  - Packing checklist with quick-add sets (essentials, beach, cold weather, hiking).
  - Download the plan as a `.txt` file, or print it.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Customise

- **Destinations and packages:** edit `js/data.js`.
- **Colours and fonts:** edit the variables at the top of `css/styles.css`.
- **Contact details:** edit the booking section of `index.html`. The email and phone number are placeholders.

## Before going live

The booking form has no backend yet. Submissions are only saved in the visitor's browser and a confirmation message is shown. To receive real enquiries, point the form at a service such as Formspree or Netlify Forms, or at your own API. The `submit` handler is in `js/main.js`.

Free hosting options include GitHub Pages, Netlify and Vercel. Upload the folder as it is.
