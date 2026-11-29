# Your web app

A small starting point for your own website or app. It includes a shared layout, light and dark themes, reusable interface components and an interactive blueprint illustration. Make the page your own; there is no required set of page templates.

## Run locally

Use Node.js 24 or newer. Install dependencies and start the app:

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:4320/`. For a local build and preview:

```sh
npm run build
npm run preview
```

While the design package is unpublished, install a tested local archive before running these commands: `npm install --save-exact /path/to/uniformchicago-design.tgz`. No registry publication or account setup is required for local use.

## Make it yours

| File or directory                   | Purpose                                                         |
| ----------------------------------- | --------------------------------------------------------------- |
| `src/pages/index.astro`             | Your landing page                                               |
| `src/layouts/Layout.astro`          | Shared header, navigation and page structure                    |
| `src/styles/site.css`               | Your app's additional styles                                    |
| `public/walkthrough.js`             | Optional blueprint illustration                                 |
| `public/theme.js`, `public/site.js` | Theme controls                                                  |
| `src/components/InquiryForm.astro`  | Optional inquiry form                                           |
| `public/uniform/`                   | Generated assets from the installed package; refreshed on build |

Use the [component reference](https://design.uniformrealestate.com/docs/) for markup and integration requirements. The CLI's `add` command prints markup to adapt; it does not install an application feature.

The [theme builder](https://design.uniformrealestate.com/theme/) exports a brand stylesheet. Save it in `public/` and pass its path and name to the layout:

```astro
<Layout brand="my-brand" brandCss="/my-brand.css">
```

The illustration follows the active theme. Activate it to pause or resume; reduced-motion users get a still scene. It requires WebGL and is sample artwork.

## Try the local form

Open `/examples/inquiry/`. Submissions are validated and stored in `.data/inquiries.sqlite`. Repeated submissions with the same attempt and content return the original receipt; edited retries are separate attempts. An Undo window delays delivery to the local test mailbox. No real emails are sent.

```sh
npm run mail:list
npm run mail:drain
```

The preview drains due messages automatically. The manual drain command processes only messages whose Undo window has elapsed. Keep `.data/` private and out of version control. This example runs as one local service process; deploying a production form requires application-specific authentication, retention, abuse controls and a production delivery service.

## Update without replacing your app

Your pages, layouts, copy, styles, theme configuration and illustration belong to you. Shared request handling, validation and persistence come from the installed design package. `uniform-starter.json` records the starter contract and checksums of the small set of wiring files that can be updated.

1. Save your work in version control and stop the local app and any mailbox drain process.
2. Review the chosen package's release notes and security advisories. Install the tested package archive or an explicitly selected released version; keep the lockfile.
3. Run `npm run update:check`. It reports the installed and recorded versions, runtime compatibility, wiring changes and pending database migrations. It is read-only and works offline. Exit code 1 means review or action is needed.
4. Run `npm run update:apply` to replace unchanged wiring. Preimages are saved under `.data/update-backups/`. If a wiring file was customized or deleted, the command refuses the entire update before writing anything. Compare your file with the installed package's `starter/` copy and merge it yourself; the next check recognizes a file that matches the new template. Do not edit checksums to bypass a conflict.
5. Preview and apply database migrations separately, then rebuild and test the app:

```sh
npm run db:plan
npm run db:migrate
npm run build
npm run preview
npm run update:check
```

The updater does not install dependencies, scan online advisories, change `package.json`, overwrite your pages, or migrate the database. A clean offline check does not establish that an application is vulnerability-free. Updating dependencies and checking their advisories remains necessary for security updates, including the framework and Node.

## Database upgrades and recovery

An empty database initializes on first run. An existing database with pending migrations requires explicit `db:migrate`; starting the app does not silently upgrade it. Migrations are ordered and checksummed. A changed history or a database newer than the installed package is rejected.

Before upgrading an existing database, the migration command saves a consistent SQLite backup under `.data/backups/`. All pending schema changes run in one transaction. Failure rolls back those changes; repeating a completed migration is a no-op. `db:plan` does not create a database or backup.

Keep every service process stopped during migration. If an update is interrupted, rerun the checks: already replaced files are recognized, and an unfinished database transaction rolls back. Preserve the first update backup, which holds the original wiring.

Rolling code back does not roll data back. To restore, stop the app, retain a copy of the current `.data/` directory, restore the chosen database backup together with a compatible package, lockfile and wiring, then run `db:plan` and `update:check`. A database restore discards submissions made after that backup. Do not restore over an open SQLite connection.

## Packaging

The starter uses Astro internally. Its runtime services use Node's built-in SQLite; update tools add no runtime dependencies and do not enter browser bundles. Build artifacts, databases, backups and installed dependencies are local files, not starter content to redistribute. Keep license notices with copied design assets.
