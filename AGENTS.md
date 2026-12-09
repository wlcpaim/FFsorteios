<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep the standalone giveaway in vanilla HTML/CSS/JS; tests execute its actual inline script to cover browser-only behavior.
- Persist the selected account before starting the roulette and reuse it on later visits; this prevents reloads from granting a new draw within the same browser storage.
- Treat standalone invitations as participant-confirmed shares, not verified referrals; browser sharing cannot prove two distinct visitors arrived.
- Persist service orders with a stable protocol and absolute two-hour deadline; reopening or expiration must neither reset the deadline nor release another account.
- Keep local-only orders visibly pending transmission until a real team contact is configured; localStorage never sends a request to the team.

- Create the local service order directly after the invitation gate, and migrate the removed contact step without changing the selected account; the MVP must not require a phone number.
- Keep the not-a-robot interaction a local 2.5-second confirmation, not a CAPTCHA or security claim; require it only for a new draw and persist instruction acknowledgement to preserve resume behavior.
- Open external referral navigation through the fixed-target standalone redirect page in a separate tab, never as a fallback navigation of the giveaway; this preserves progress and countdown.

- Use distinct modal-handler names rather than open/close in classic scripts; global declarations must not replace native window.open/window.close or external navigation fails.
- Reuse inline SVG symbols and the shared confirmation styles in the standalone page; this keeps accessible native checks visually consistent without dependencies.
