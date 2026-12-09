---
version: 1
slug: "apps-web-app-settings-page-tsx"
primary_target: "apps/web/app/settings/page.tsx"
related_targets: []
---

# Surface: `/settings` (apps/web)

Mode: Operate
Audience: the signed-in person managing this account
Job: see the email, change the password with the current one, and see what is not live yet
Constraints: signed in only; no public password reset; language, password, bring-your-own-key when allowed, and authenticator QR setup are live; Graphite Night; existing sidebar

## Direction contract

THESIS: One account page with a real password form and dead placeholders that cannot be mistaken for working controls. Refuse a profile redesign and a security essay.

OWN-WORLD: The signed-in Graphite Night shell, shadcn form controls, and the same sky primary on the save action.

STORY: The person confirms the email, replaces the password, and sees bring-your-own-key, language, and preferences marked not live.

FIRST VIEWPORT: Page title Settings, the email as text, then the current and new password fields with Change password. The not-live group sits below, disabled.

FORM: seed: none (pinned) "change password (current + new). Placeholders only, clearly marked not live, for later items: BYOK, language, preferences."

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
