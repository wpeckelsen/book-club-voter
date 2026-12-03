# English Book Club

A small shared reading-list app for a trusted group of friends. There are no votes or rankings: members nominate titles, anyone can blacklist a title, and Admin can restore it.

## Features

- Shared user password and separate Admin password, checked only by serverless Functions
- Selectable/createable display names; intentionally not proof of individual identity
- Five current nominations per regular profile, including blacklisted titles
- Unlimited Admin nominations
- Open Library search plus manual entry and duplicate detection
- Immediate blacklisting with a required category and optional explanation
- Owner/Admin withdrawal from either list; Admin-only restoration
- System-controlled light and dark themes
- Admin-only, multi-page Unicode PDF export with ISBN/work identifiers
- Shared persistence in Netlify Blobs across browsers and production deploys

## Stack

React, TypeScript, Vite, Netlify Functions, Netlify Blobs, Open Library, and `pdf-lib`.

## Local development

Requirements: Node.js 20 or newer and npm.

1. Install dependencies: `npm install`.
2. Create local environment settings:

   ```sh
   cp .env.example .env
   npm run hash-password
   npm run hash-password
   openssl rand -base64 48
   ```

   Put the first hash in `USER_PASSWORD_HASH`, the second in `ADMIN_PASSWORD_HASH`, and the random string in `SESSION_SECRET`. Set `OPEN_LIBRARY_CONTACT` to a contact email or phone; it is sent to Open Library in the search request's `User-Agent`. Do not commit `.env`.

3. Start Vite, Functions, and local Blobs through Netlify Dev:

   ```sh
   npm run dev
   ```

   Open **http://localhost:8888**. Local data is isolated from production.

`npm run dev:vite` starts only the frontend; API calls require the full `npm run dev` command.

## Production deployment on Netlify

1. Push this repository to GitHub and create a Netlify site from it. `netlify.toml` already configures the build command, publish directory, Functions, and SPA fallback.
2. In **Project configuration → Environment variables**, set `USER_PASSWORD_HASH`, `ADMIN_PASSWORD_HASH`, and a unique random `SESSION_SECRET` for Production. Set `OPEN_LIBRARY_CONTACT` to a contact email or phone for Functions.
3. Deploy. The production site-wide blob store defaults to `book-club-v1` and survives subsequent deploys. Development and deploy previews use separate store names.
4. Share the site URL and regular password with the group. Share the Admin password only with the administrator.

Changing `SESSION_SECRET` signs everyone out. Changing a password hash does not invalidate existing sessions, so rotate both when access must be revoked immediately.

## Seed the initial blacklist

Prepare a JSON array using `scripts/blacklist.example.json` as the template. Supported reasons are `already_read`, `personal_veto`, and `unavailable_library`. `reason` defaults to `already_read`; `authors` can be an array or `author` can be one string.

Set `NETLIFY_SITE_ID`, `NETLIFY_AUTH_TOKEN`, and `BLOB_STORE_NAME=book-club-v1`, then run:

```sh
npm run seed:blacklist -- /absolute/path/to/blacklist.json
```

The script uses Admin for missing attribution and skips detected duplicates. It can be rerun safely. Keep the token local; a Netlify personal access token is not required for normal app use.

## Verification

```sh
npm test
npm run build
npx netlify functions:build --src netlify/functions --functions .netlify/functions-build
```

## Trust and scope

This app deliberately uses lightweight club access, not individual accounts. Any regular user can select another existing display name. All list data is visible to signed-in members. There is one club, no voting rounds, no ranking, and no blacklist-history screen.

