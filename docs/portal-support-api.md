# Portal support

Support uses the existing Support Tickets board and its `tickets` documents. Portal messages live under `tickets/{id}/messages`; the existing `updates` array and notes remain internal. Ordinary Post actions never call the client messaging endpoint. The full ticket view keeps Client conversation closed until explicitly opened. The side panel has a separate Client conversation tab. Its send button says Send reply to client.

The Portal's existing shared CRM connection can map one CRM company to one client account under Integrations → Support. Discovery and a real ticket preview precede saving. A company cannot be active in two Portal accounts. Only Support Tickets roots with the matching stable company ID are returned. Existing public submissions (`isManual=false`) are eligible unless explicitly hidden. Manual tickets require a deliberate sharing action and a company/requester. No company is inferred from a name or email alone.

Client responses allow only title, description, category, priority, public status, submission timestamps, public attachments and client messages. Needs Invoiced, Done and Closed become Completed. Hours, billing dates, internal notes/updates, assignees and credentials never enter the client projection. Conversation writes change only conversation metadata/participants; they do not change status, deadline, hours, updatedAt or the billing month.

## Server endpoints

Set a dedicated server-only `PORTAL_SUPPORT_API_TOKEN` (32+ random characters) separately in Vercel Preview and Production. This credential is independent of the existing read-only Listings/SEO token. Portal uses the matching `CRM_SUPPORT_API_TOKEN` secret and `CRM_API_URL=https://<crm-host>/api`.

- `GET /api/portal/health` verifies the named CRM database and reports messaging readiness.
- `GET /api/portal/clients` returns company IDs, names and domains for administrator setup.
- `GET/POST /api/portal/clients/:resourceId/tickets`
- `GET /api/portal/clients/:resourceId/tickets/:ticketId`
- `POST /api/portal/clients/:resourceId/tickets/:ticketId/messages`
- `GET /api/portal/clients/:resourceId/tickets/:ticketId/attachments/:messageId/:fileId`

Portal supplies authenticated name/email and the admin-confirmed company ID; browser identity fields are rejected. Writes use a UUID request ID, a JSON `payload` multipart field, and optional repeated `files` fields. At most five files and 3 MB total fit within Vercel's request limit. Incoming email permits up to 20 files within the same 3 MB total because ordinary email signatures carry inline images; the Portal/CRM upload control remains limited to five. Email images are preserved as private attachments. Files remain in private Firebase Storage objects and are downloaded through the authenticated tenant-scoped API. Office documents, PDFs, raster images, ZIP, CSV and text are allowed; HTML/SVG/script files are refused.

CRM staff endpoints under `/api/support/tickets/:id` require a current Firebase ID token, revocation checking, same-origin writes, and a current support role/workspace permission. Sharing and retry endpoints are separate from message creation. Email recipients derive from the ticket and current active staff profiles; the browser cannot select arbitrary recipients. Requesters and contacts who participate through the Portal can continue by email.

## Email and public form compatibility

Existing Mailgun `inbound+...` routes also match `inbound+st.<ticket>.<signature>@<domain>`. The routing signature is bound to ticket and recipient, domain-separated using the existing Mailgun signing key. Staff group replies additionally require an active support team profile. New inbound support posts require Mailgun's signing-key HMAC, a recent timestamp and a Message-ID. Message IDs and request UUIDs deduplicate retries. Automatic responses are ignored. Contact email behavior outside this new prefix is preserved.

Preview deployments fail closed for support email unless `PORTAL_SUPPORT_PREVIEW_RECIPIENT` names the agreed internal test inbox; all other recipients are refused. Production ignores this preview-only restriction.

Messages are persisted before email. Each recipient has a durable notification record. An accepted provider response is recorded as accepted, never delivered. A definitive rejection can be retried; a timeout/5xx remains uncertain and is not automatically sent again. Internal operational diagnostics contain no submission body or credentials.

The canonical WordPress connector's narrowly scoped `support-tickets.php` hooks only awebco.com's verified Gravity Form 80. It reuses that form's existing active CRM webhook secret in memory, ensures one ticket for its entry ID, and rewrites only recognized team/requester Reply-To headers. Notifications, recipients, category/priority, uploads and public form access remain intact. Unknown recipients or a routing failure retain the original notification. Other websites/forms are inert. Receiving requires the Mailgun domain’s verified MX records and a direct, non-redirecting inbound route. The existing sending-only DNS setup must be completed before email replies are enabled.

Public intake automatically links a company only when a unique existing company and requester contact agree on the stable CRM company ID. Unregistered or ambiguous requesters still create tickets and exchange email; staff link their company before Portal visibility. Replays/adoption preserve existing ticket IDs, status, notes, hours and completion dates. Historical email that went directly between inboxes is not imported retroactively.

## Validation

Focused checks: `node --import tsx --test tests/support.test.ts`, TypeScript, focused ESLint and a Next build. The support checks cover tenant isolation, redaction, idempotency, simultaneous replies, private attachments, uncertain sends, public form replay and billing preservation. WordPress hooks have offline fixtures in the canonical connector. Verify the actual CRM/Portal desktop and phone screens before source publication, then verify staging before production and actual authorized inbox round trips after cutover.

## Email presentation

For an emailed ticket link without a Portal account ID, `GET /api/portal/tickets/:ticketId/company` returns only the CRM company ID for a shared support ticket. Use the existing Support API credential. The Portal checks the company against the signed-in viewer's active mappings before returning an account, and the normal tenant-scoped route checks ticket access again when loading the conversation.

Support sends as `Awebco Support <tickets@awebco.com>`, using the address from the existing public ticket form. The `MAILGUN_DOMAIN` relay and original bare signed Reply-To address keep replies connected to the ticket. The generic CRM `MAILGUN_FROM_EMAIL` setting remains unchanged for other CRM emails. The email heading is text, so branding adds no image attachment or external image request. The established delivery path is retained without additional automatic-message headers; incoming automated replies are already ignored by the receiver. HTML and plain-text versions share one ticket action. Production links always use the production Portal and omit a stored account ID; the authenticated Portal resolves the current account mapping. Preview delivery stays restricted to its agreed test inbox.

Incoming email now retains Mailgun's `body-plain`, all `body-html` and `stripped-html` parts, `stripped-text`, `stripped-signature`, and the CID map in `email_original`, alongside Message-ID and private files. Previously only the stripped reply, sender name, Message-ID, inline file IDs and files were saved; omitted historical bodies cannot be recovered retroactively. Older emails explicitly say that only the previously saved text is available.

The shared `supportMessagePresentation` runs for CRM API results, realtime Firestore projections, Portal results and outgoing notifications. Only incoming `email-*` messages receive cleanup. It uses parse5 to read HTML structure as inert text (never renders sender HTML or requests remote images), checks agreement with plain text/provider reply fields, and separates recognized signature blocks and quoted lines. Unquoted replies between quoted paragraphs remain expanded. Provider signatures need a terminal boundary and contact structure; mobile footers must be terminal. Names, filenames and CID status alone do not hide content or files. Only CID files referenced exclusively inside collapsed content move into the disclosure. Real attachments, screenshots and unknown inline files remain in the main file list and notifications.

The CRM and Portal conversation cards show the cleaned reply and its regular attachments. Email originals and inline files remain stored. The original download uses the existing tenant-authorized attachment endpoint with `fileId=original-email`; it returns an attachment JSON containing the retained bodies and provider clues, including original HTML, without executing it. This is the original parsed payload, not an RFC 822/MIME archive (the route does not supply raw MIME). Bodies above 100,000 characters or retained payloads above 500,000 UTF-8 bytes are rejected rather than silently truncated; typed replies keep their 10,000-character limit. File limits are unchanged.

Detection remains conservative and incomplete: unmarked Outlook/forwarded tails, unfamiliar signatures, differing MIME alternatives, and ambiguous markup may stay visible. Text edited inside an existing quote can be indistinguishable from old text; provider disagreements keep it expanded when detectable and the original is always accessible. Provider fields are best effort, per [Mailgun's receiving documentation](https://documentation.mailgun.com/docs/mailgun/user-manual/receive-forward-store/receive-http). Duplicate Message-IDs retain their saved message without replaying old failed notifications. Replies from email do not echo back to the sender, and the most recent incoming Message-ID supplies threading headers for subsequent responses. Conversation updates still leave billing dates/hours/status alone.

## Intake and sender repair (pending rollout)

`/api/tickets/webhook` is public-form intake, not a generic email-to-new-ticket endpoint. It authenticates the existing server webhook secret before parsing, requires the observed GF80 field mapping and `Ticket #<entry> - <subject>`, and rejects ordinary email envelopes. The existing feed without explicit IDs remains compatible. If either `form_id` or `entry_id` is supplied, both must identify form 80 and match the subject entry number. The canonical 0.3.6 connector already adds these IDs. Requests are bounded and failures never log submission bodies or credentials. Every accepted path uses the Admin SDK upsert with the same deterministic ticket ID; the anonymous Firestore ticket-create exception is removed. Authorized staff browser operations and portal server routes remain unchanged. Visitors still submit without login, a CRM contact, or portal membership.

Support messages explicitly set the same `Awebco Support <tickets@awebco.com>` in From and Sender. `SUPPORT_MAILGUN_DOMAIN` optionally selects a support-only relay and reply domain. When unset, the existing `MAILGUN_DOMAIN` behavior remains. Inbound verifies signed replies against both the support domain and the original `MAILGUN_DOMAIN` with the existing signing key, and still verifies the sender's participation/active staff access. Keep the original domain, signing key, MX and inbound route in service for existing conversations. Other CRM email behavior is unchanged.

Proposed support domain is the existing `mg.awebco.com`. The live Mailgun account already has its verified SPF, active DKIM and receiving route to `/api/email/inbound`, and, after the approved DNS update on November 2, 2026, both receiving MX records show Verified in Mailgun. The required DNS-only MX records are for **mg.awebco.com**, priority 10, to **mxa.mailgun.org** and **mxb.mailgun.org**. Actual message delivery/routing must still be verified before production cutover. Preserve the Microsoft 365 MX records for **awebco.com** and all existing `mg.crm.awebco.com` records/routes. Do not change a signing key or unrelated mail settings. Test actual delivered Sender/From/Reply-To and Outlook display; setting a header alone is not evidence of the final display.

Rollout order: review and test code; complete/verify the additive MX prerequisite; coordinate CRM preview deployment and support-domain config; verify authorized Troy-only reply round trips including the old domain; coordinate production deployment and removal of the anonymous Firestore rule on the verified named database; submit the single approved public form test and verify one ticket, ordinary staff notifications, and replies. No live changes or production writes are implied by local tests. Local rule tests use only the isolated `demo-awebco-mcp` project and require Java 21 or later, not Firebase login, an Auth emulator, a live project or service-account credentials. Live inspection/publication is separate: it requires an authorized account and verification of the actual project, named database and release target. Never test rules by creating unauthorized production documents.

### Provenance limitation and incremental validation

The compatibility path authenticates the existing shared webhook credential and validates a form-shaped payload. Matching `Ticket #<entry> - ...`, a supplied form ID, or the observed field mapping is **not independent proof of a Gravity Forms entry**. This endpoint does not currently query WordPress to verify the entry. A caller holding the shared credential can construct a matching payload, including claimed form/entry IDs. This repair closes the arbitrary-email fallback and anonymous database writes; independent source enforcement still needs a deliberately scoped credential migration or an authenticated entry lookup. The user subsequently confirmed the lockout ticket was manually created by staff and was unrelated to this integration; it is not an unwanted email-import incident. Authenticated staff manual creation must remain supported.

A narrow next migration, subject to approval, is a dedicated GF80 server credential used only by this endpoint and the existing form feed/connector. Deploy receiver support first without disabling the current feed; update that one feed's credential without exposing it; verify one approved form submission, notifications and same-ticket replies; then disable acceptance of the old shared credential on this endpoint. Until that last step, the compatibility limitation remains. Do not rotate the global secret used by other integrations or change public visitor access. No new credential or migration was implemented as part of the local compatibility repair.

Isolated rule-test command using the installed JDK 27 only for this process:

```sh
mkdir -p /tmp/awebco-firestore-emulator-config
JDK27_HOME=$(/usr/libexec/java_home -v 27)
JAVA_HOME="$JDK27_HOME" PATH="$JDK27_HOME/bin:$PATH" XDG_CONFIG_HOME=/tmp/awebco-firestore-emulator-config CI=1 npm run test:mcp:rules
```

The disposable XDG directory keeps CLI state separate from any real-account configuration and avoids the existing user-config write issue. It runs only the Firestore emulator on port 8089 with `--project demo-awebco-mcp`; the unit-test library supplies local mock identities and seeds data through `withSecurityRulesDisabled`. `FIRESTORE_EMULATOR_HOST` is set by `emulators:exec`. Do not set a production project ID or perform `firebase login` for this test. The first run can download the public emulator artifact; later runs can use its cache.

Incremental release gates: (1) Java-only local emulator validation, (2) separate live project/database/rule inspection with authorized access, (3) additive approved MX verification, (4) preview code and support-domain configuration with Troy-only delivery/header and legacy/new reply checks, (5) reviewed production code then named-database rules publication, (6) the single approved public-form test including normal staff copies, (7) optional separately approved dedicated-source credential migration. Do not describe the sender display or independent form provenance as fixed before their respective live checks/cutover.

### Verified November 2, 2026

Oracle JDK 27.0.1.0.3 (arm64) is installed alongside Java 8. The focused Firestore emulator run passed all 9 rules checks on JDK 27. The final aggregate run, including explicit staff manual creation and safe quoted notification content, passed all **94 tests**, with no failures or skips. The emulator shut down successfully. The filesystem sandbox initially prevented loopback port binding; the approved local-test execution resolved that environment restriction. No Firebase login or live credentials were needed. TypeScript, focused ESLint and the Next build passed for the implementation.

Mailgun's DNS panel for `mg.awebco.com` now shows **Verified** for both MX records, SPF Verified and DKIM Active. Existing receiving routes for both `mg.awebco.com` and `mg.crm.awebco.com` point to the CRM `/api/email/inbound` endpoint. No other Mailgun settings were edited during verification, and `SUPPORT_MAILGUN_DOMAIN` has not been set live.

The existing Awebco Google browser session can inspect Firebase project `awebco-crm`, whose database chooser lists only `(default)`. Its published Rules revision is displayed as October 5, 2026, 10:17 AM. It includes `match /tickets/{ticketId} { allow create: if true; }`. The rendered rule text matches the source baseline at `9016fa8` after whitespace normalization (2205 characters; matching noncryptographic FNV-1a fingerprint `2454089d`). No live rules were edited or published. The similarly named AI Studio project `gen-lang-client-0731408838` has no Firestore database; do not select it for this rollout. Vercel's environment metadata did not expose the protected public configuration values, so no secret extraction was used to identify these console resources.

Preview deployment `dpl_EeTsEy2u9ZLnxxpGzgAz1f8FE7P5` at commit `a674d84` became READY with the approved branch-only support domain and Troy-only email restriction. A normal authenticated staff session created the labeled manual test ticket, set Troy as requester, enabled sharing, and sent the approved reply. The CRM reported email accepted; Outlook delivered the message showing Awebco Support, with matching From and Sender (`tickets@awebco.com`), Reply-To and Return-Path at `mg.awebco.com`, and SPF, DKIM, DMARC and composite authentication passing. No signed reply token is recorded here. Mailgun callbacks still point to production, so this outbound preview check does not establish a round trip through the new receiver.

Staff-only reply/private-note instructions are removed from the CRM notification renderer; the matching WordPress connector hook requires the separately prepared 0.3.7 package. Existing client-facing reply guidance and private-note boundaries are preserved. Remaining release checks are the footer preview build, coordinated production code/configuration/rules publication, the connector update, actual email/Portal reply round trips and the approved single public-form submission. Independent form-source verification remains the separate scoped-credential/verified-entry migration described above.

The live manual-ticket reply check exposed a pre-existing receiver defect: normalizing the entire signed recipient address lowercased case-sensitive Firestore auto IDs before signature verification. Portal/public deterministic IDs did not expose it. The receiver now validates the recipient email while preserving its local-part case; sender normalization, provider signatures, participant checks and old/new domain acceptance are unchanged. The regression covers mixed-case manual IDs, both domains, display-name recipient format, replay deduplication and rejection of a changed ID. All 95 aggregate tests passed on JDK 27; TypeScript and focused ESLint passed. The legacy-domain live reply reached its original ticket. A new-domain manual reply still requires post-fix delivery verification.

## Public website email compatibility

Public GF80 tickets keep their original Gravity Forms notification Reply-To and email-only conversation. The connector does not rewrite notification headers or append workflow instructions. The existing webhook still creates the same CRM ticket; company matching does not enroll the requester in Portal. Public routing requests return no signed route, including requests from older installed connectors.

Already-delivered signed addresses remain authenticated and accepted. For website-origin tickets without Portal creation metadata, a relayed client message gives staff the requester’s direct Reply-To; a staff reply gives the client the staff member’s direct Reply-To and omits the Portal action in HTML and plain text. The first reply to a previously delivered notification can still traverse the relay because sent headers cannot be changed. Subsequent replies continue directly between inboxes. Portal-created tickets retain their existing signed reply routing and Portal action. No ticket, billing, permission or private-note data is migrated.

Portal profile corrections are synchronized over the existing dedicated support API using `POST /api/portal/clients/:resourceId/profile`. Only the trusted Portal service supplies the authenticated name/email, optional bounded JPEG avatar and client/team direction. `supportProfiles` keys include the exact company ID and normalized email; neither another company nor the opposite message direction can reuse them. Existing conversations and both notification audiences resolve these current display details while original messages remain unchanged. The Portal saves its local profile even if CRM sync is unavailable and offers a retry; no public form behavior changes.

## Ticket references and completion dates

Public awebco.com form submissions keep the original Gravity Forms ticket number, including existing `Ticket #6148` subjects and future entry numbers. Only tickets without an existing reference receive a sequential `AW-000001` reference from the shared Firestore `supportCounters/tickets` transaction. Existing viewed roots receive references through a bounded staff-authenticated backfill using their existing CRM snapshot IDs, or when read through the tenant API. Existing display references are recovered from the original form number before allocating anything new. Stored legacy form subjects and IDs stay unchanged; client projections and the CRM name cell show the stable reference separately. Retries never allocate another number.

`completedAt` records entry into Needs Invoiced, Done or Closed. Transitions within those completed states preserve the timestamp; reopening clears it and the next completion records the new finish time. Browser and MCP status writes share this rule. Replies, notes, billing and deadlines do not set completion dates. Existing completed tickets without an authoritative timestamp remain undated; do not infer completion from a due date or last edit. Portal month filtering uses this timestamp in the client's timezone and freezes the selected tickets in new report snapshots.

## Completion notifications and Portal administrators

The first transition into Needs Invoiced, Done or Closed records `completedAt` and,
for a client-shared ticket, creates one durable `ticket-closed` conversation event.
Browser status edits use the authenticated staff status endpoint; MCP status edits
record the same event in their existing transaction. Notification claims retain the
existing accepted/failed/uncertain delivery handling. Invoice-to-closed edits and
reopening retain the first completion date and never create another closure event.
Already-completed historical tickets do not receive retroactive closure emails.
Internal tickets remain private. Portal dashboard/report month allocation continues
to use this completion date in the client's timezone and immutable report snapshots.

The trusted Portal supplies the signed-in viewer's reply direction. Team replies
must resolve to one current, active CRM staff account with support access. They use
its current name and headshot and expose an Admin reply label for administrators.
Client request bodies cannot choose their identity/direction. Embedded CRM raster
headshots are served through authenticated company/ticket/participant photo routes;
photo bytes and staff email addresses stay out of Portal conversation JSON.
