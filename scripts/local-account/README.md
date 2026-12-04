# Local account persistence

Source checkouts, portable packages and the desktop runtime share **only** the
current OS user's client identity. Branch ports, browser profiles, IndexedDB
works, AI settings and manuscripts remain independent. No credential is written
inside a repository, build output, package or exported work.

The loopback runtime restores the account before loading the app entry. The
existing email proof and server-issued opaque client token remain authoritative;
this adds no anonymous bypass and no provider/service-role credential. Ordinary
hosted sites and Android retain their existing origin/app storage. Showcase
builds and isolated Playwright fixtures do not use this bridge.

The private cache lives under `StoryForgeAccount` in macOS Application Support,
Windows LocalAppData, or Linux `~/.local/share`. It is scoped by account-service
origin, with a `0700` directory and `0600` atomic JSON files on POSIX. Windows
uses the current user's private LocalAppData permissions. It is a local client
credential cache, not an encrypted keychain; protect the OS account accordingly.
`STORYFORGE_ACCOUNT_STATE_DIR` selects a separate cache for isolated tests, and
desktop `STORYFORGE_TEST_USER_DATA` always gets its own test cache.

An existing browser login is adopted only into a never-used cache. Logout writes
an empty revision rather than deleting the cache; stale branches cannot revive
the old credential. Compare-and-swap writes serialize login/logout and account
switches. Other windows refresh identity on focus or visible foreground checks.
Active editors retain access to local work when identity becomes unavailable.
Server-side revocation/expiry still applies; the existing client activity route
renews valid sessions. Local/network errors do not delete a current-origin login.

The endpoint accepts only loopback, same-origin JSON requests with an explicit
header; it has no CORS permission, no redirects and no public/static file route.
Requests and errors never log credentials or private paths. The bootstrap has
no embedded user data and is served with `no-store` and same-origin resource
policy. Third-party frames/origins, LAN clients and hostile Host headers are
rejected.

Checks:

```sh
node --test scripts/local-account/store.test.mjs scripts/local-account/bridge.test.mjs scripts/distribution/server.test.mjs
node --test scripts/local-account/browser-smoke.mjs
npx playwright test --config playwright.account.config.ts
```

The browser smoke uses fresh test profiles, two independent loopback origins,
restarted runtimes and a disposable private directory. It sends no real email
and never accesses the user's browser profile. Production package creation
includes runtime code only. Existing running dev servers need a normal restart
to load a newly installed bridge; no service is forcibly restarted by this module.

The store regressions inject failures only into disposable fixtures. They check
strict identity field types, release of an owned lock after a failed owner stamp,
and preservation of both write and cleanup errors. A cleanup failure after an
atomic rename remains an unknown acknowledgement, never a success or hidden retry.
