# Privacy

## Client accounts and usage counts

New clients verify email through Supabase Auth, with codes delivered by Brevo, using the same account as the website and community. The app keeps a separate login credential outside manuscript backups. The account service receives only the account, a random installation ID, version, platform, distribution and dates of online foreground use. It receives no manuscripts, work titles, prompts, model replies or keys.

One account on several devices counts as one account, not necessarily one person. Website and client activity are shown separately. Unreported offline dates and historical use of old versions are not reconstructed. Daily records are retained for 13 months; the first-use record remains with the account and is deleted upon completed account closure. Online foreground use renews the client session; 90 consecutive days without use expire it. Sign-out, account suspension and all-device logout invalidate the relevant online credentials while keeping local work.

Account usage counts are separate from optional diagnostics. Signing in does not turn on additional error-detail collection. Account export and closure remain available in the website account center.


## Works and model services

Works are stored locally in your browser or installed client. Storage is separate across browsers, clients and devices; export complete backups regularly. A backup may contain private work, so keep it securely.

When you explicitly use AI, the content required for that operation is sent to the model service you configured. That provider's terms and privacy rules apply. Keep API keys in model settings and never include them in manuscripts, prompts, screenshots or feedback.

## Client User Agreement {#in-app-feedback-and-usage-reporting-in-development}

The installed client uses one User Agreement, including privacy and information-handling terms. Expand User Agreement at the bottom of General settings to read it offline. Opening it does not block editing or enable error uploads.

Separate usage from diagnostics: source/ordinary web paths can record bounded launch/activity metadata without subscribing to error uploads by default; saved disabled preferences remain respected. Installed environments retain platform and diagnostic-authorization conditions. A readable local failure summary is not evidence that it was uploaded.

Account activity follows the separate account path above and does not read manuscripts, prompts, model replies or API keys. Explicit feedback still requires reviewing and confirming its content. Check version and run method instead of applying an old first-launch flow to every environment.

## Feedback you submit

In-app problems and suggestions go to the maintainers' private inbox. Review the content and any optional diagnostic summary before sending; do not include private works or credentials. The separate website feedback form creates public GitHub Issues and clearly identifies that destination.

Local error summaries help troubleshoot failures. They are not complete crash dumps and do not capture every interruption. See [troubleshooting](/en/guides/troubleshooting).

## Website use

The website processes necessary access and technical information to operate the site, maintain security and improve the experience. First-party cookies may support site operation. It does not read works or API keys stored in your creation workspace.

For privacy questions or requests, contact BJxuanxiangkeji@163.com. Continue: [Backup and recovery](/en/guides/backup-restore) · [Model configuration](/en/getting-started/model-config).
