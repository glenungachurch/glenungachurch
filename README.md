# Astro Starter Kit: Basics

```sh
npm create astro@latest -- --template basics
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
│   └── favicon.svg
├── src
│   ├── assets
│   │   └── astro.svg
│   ├── components
│   │   └── Welcome.astro
│   ├── layouts
│   │   └── Layout.astro
│   └── pages
│       └── index.astro
└── package.json
```

To learn more about the folder structure of an Astro project, refer to [our guide on project structure](https://docs.astro.build/en/basics/project-structure/).

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).


## Glenunga Uniting Church

### Weekly and biweekly updates
- **Event:** add `src/content/events/YYYY-MM-DD-name.md` (fields: title, eventDate, time, location). It shows under "Coming events" until its date passes, then moves to "Previous events" (the site rebuilds daily).
- **Newsletter:** copy `src/content/newsletter/template.md`, rename it to the date, set `draft: false`.
- A missing or misspelled field fails the build with a clear message instead of publishing a broken page.
- **Alpha banner on the home page:** `showAlpha` at the top of `src/pages/index.astro`.
- **Page text:** Activities is a list at the top of `activities.astro`; People and Core values are lists at the top of their page files.

## Search

Dev server: npm run dev has no search, because the index only exists after a build. To test locally, run npm run build && npm run preview.
Only published content is searchable: the index is built from the final HTML, so drafts, inactive weekly events, and past events beyond the 10 shown never appear. The daily rebuild keeps the index current.
New pages must use Base: once any page uses data-pagefind-body, Pagefind skips pages without it.
Needs JavaScript: the page shows a plain message if it's off.

## Weather forecast

In the events content, set following two properties
```
showWeather: true
weatherLocation: {location of the event}
```

The weatherLocation is a lookup in the data/locations.ts
```
export const locations = {
    'church': { name: 'Glenunga', lat: -34.945, lon: 138.636 },
    'mount-lofty': { name: 'Mount Lofty', lat: -34.975, lon: 138.708 },
    'pengana-long-ridge-loop': { name: 'Pengana long ridge loop', lat: -34.95807971637579, lon: 138.67449803750165 },
} as const;
```

You will need to manually add a new entry for the location. Search the location in google map and right click to get the latitude and longitude

## Gallery

Fetch images from google drive
```
npm run gallery

npm run dev
```

