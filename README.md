# BnB For Strays

A free, community-driven map that helps stray dogs in Georgia. Available in Georgian and English.

Live site: https://bnb-for-strays.vercel.app

## Run it on your computer

You need [Node.js](https://nodejs.org) 24.

```
npm install
npm run db:migrate
npm run dev
```

Then open http://localhost:3000. This uses a local database file in `data/`, separate from the live site.

## Tests

The tests use Microsoft Edge and a separate test database.

```
npm run build
npm test
```

## Where things are

- `messages/`: all Georgian and English text
- `src/app/`: pages and API routes
- `src/components/`: sidebar, map and other interface parts
- `src/server/`: database and server-only code
- `drizzle/`: database changes, applied automatically on each deployment

Built with Next.js, Tailwind CSS, Leaflet, Drizzle and Turso, and hosted on Vercel.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Photo credits are on the site's About page.
