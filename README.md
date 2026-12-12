# Sam's RPG Archive

This is a modular Eleventy-based site for managing TTRPG campaigns, including:

- 🧙 NPC profiles (player and GM-only)
- 📜 Session logs
- 💎 Items
- 📖 Lore

## Authoring Workflow

1. Write content in Markdown using Obsidian or GitHub
2. Push changes to GitHub
3. Netlify automatically runs `npm run build`
4. Live site updates with new content

## Project Structure

- `sessions/`: Session summaries
- `npcs/`: NPC files (`public: true/false`)
- `items/`: Artifact and equipment entries
- `lore/`: Worldbuilding content
- `gm/`: Private GM materials (use Netlify Identity to restrict)

## Local Development

```bash
npm install
npm start
```

Then visit http://localhost:8080/

## Build for Production

```bash
npm run build
```

Output goes to `_site/`, served by Netlify.

## Arkham Cloud Setup

The Arkham investigator library is served by a Netlify Function at
`/api/arkham/characters` and stores each signed-in player's investigators in
Netlify Blobs. Cloudflare Access supplies the player's verified identity.

One-time setup:

1. In Cloudflare Zero Trust, create a separate self-hosted Access application
   for `vaughnrpgs.com/api/arkham/*`.
2. Give that application its own Allow policy containing the players who may
   use the investigator library. This policy is separate from `/gm/*`.
3. Copy the new application's Audience (AUD) tag.
4. In Netlify, add `CLOUDFLARE_ACCESS_ARKHAM_AUD` with that AUD tag. The team
   domain defaults to `schwa51.cloudflareaccess.com`; it can be overridden with
   `CLOUDFLARE_ACCESS_TEAM_DOMAIN` if needed.
5. Trigger a new Netlify deploy after adding the environment variable.

Netlify provisions the Blob store automatically when the function first saves
an investigator.

## UVG Character & Caravan Register

The UVG section links to `/vault/systems/uvg/characters/`. Anyone can view the latest public character sheets and caravan data without signing in, across browsers. Player names appear only as first initials (including after import and in PDF exports). The original source scans, detailed review flags and GM-only notes are never returned by the public endpoint. The shared data is stored in one private versioned JSON document in Netlify Blobs. An initial public-only snapshot (five characters, first initials, no source review or GM notes) is bundled with the function and is served only until the GM first saves a cloud record.

### One-time production setup

1. Leave **`/api/uvg/register`** and **`/vault/systems/uvg/characters/`** public; the public API accepts only GET. If an earlier UVG Access application protected that public API path, remove or narrow its policy. Use your existing GM-only Cloudflare Access application covering **`/gm/api/uvg/register`** for the edit route. If the existing application does not cover this path, extend its policy or create a GM-only path-specific application. Verify the actual site hostname. The current live site resolves to the apex vaughnrpgs.com (without www); the application must cover that host and the exact GM route. A www-only rule will not protect requests on the apex.
2. Set `CLOUDFLARE_ACCESS_UVG_AUD` in Netlify to the audience tag of the Access application that actually protects the GM route (not the former public-route audience). Set `UVG_GM_EMAILS` to your approved GM email address. The function also uses the existing `CLOUDFLARE_ACCESS_TEAM_DOMAIN`. A signed JWT with the matching audience and allowed email is required for all GM requests, even if the page hides the controls.
3. Deploy the site. Open the UVG register in a signed-out browser to confirm public viewing. Select **Edit as GM**, authenticate using your existing GM sign-in, and return to the register in edit mode. Exit GM mode returns to public view without modifying data. Missing or mismatched GM configuration fails closed for editing; public viewing is independent of it. The editor displays specific safe errors for a missing Access token, audience/issuer mismatch, an expired token, or a non-allowlisted email.
4. As GM, import the original private `uvg-character-seed.json` from the digitization package if the register is not initialized. The importer converts player names to initials. The five prepared characters are already visible even before the first save; import the original private seed only if you want the detailed scan/review metadata. Review the five cards and any flags, then select **Save changes** to initialize cloud storage. If already initialized, open and save any necessary corrections; the server also projects initials from older records and normalizes them on save. No actual seed or scans belong in source control, public assets, or deploy logs.
5. Test an anonymous reader in another browser: public GET succeeds, public PUT is rejected, direct unauthenticated GM requests fail, and the public JSON/PDF contains only initials, no source review or GM notes.

### After a session

Edit the changed fields in the register, including caravan supplies, cash and cargo. The calculated-stat comparison retains recorded values and supports GM overrides. A blank value means unknown, not zero. Personal Enc and caravan sack capacity are separate. Use the inventory row transfer actions to move items without duplicating them; enter the relevant destination weight manually.

For scan-assisted changes, export the latest JSON and use it as the comparison baseline with the new scan. Prepare a proposal like:

```json
{
  "schemaVersion": 1,
  "changes": [
    {
      "characterId": "example-character",
      "path": "identity.xp",
      "before": 0,
      "after": 2,
      "source": "scan p. 1, XP field",
      "confidence": "high"
    }
  ]
}
```

Use the stable character ID from the current export; replace example values with confirmed readings. For caravan changes use `"target": "caravan"`. Use scalar paths such as `skills.Trade`, `combat.current_hp` or complete arrays such as `foci` (whole before and after arrays). Null is an explicit clear, never inferred from an illegible or blank scan. **Scan updates** previews current/proposed values and rejects stale mismatches. Select only reliable changes, apply them to the draft, and save. No automated OCR service or session event history is included.

Download a fillable PDF of any character from the Character sheet tab. The export uses the original UVG template, currently calculated/overridden values, and additional notes pages when the physical template is full. The original scans and as-written digitization remain separately available. Export the current JSON periodically as a private backup; the Import/restore control accepts that backup and previews it as a replacement draft before any save.

Run `npm test` for the model/API/PDF tests and `npm run build` for the site's standard production build.
