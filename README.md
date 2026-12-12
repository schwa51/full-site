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

The UVG section links to `/vault/systems/uvg/characters/`. The page is a static shell; live character and caravan data are loaded from `/api/uvg/register` and stored as one private versioned JSON document in Netlify Blobs. Approved players have read-only access; only the GM can save. No source scans, actual character records, or identities are embedded in static assets.

### One-time production setup

1. In Cloudflare Zero Trust, create an Access application for the website's **`/api/uvg/register`** path (the query-string login link uses this same path). Include the GM and any approved read-only players in its Allow policy. Keep it separate from Arkham and `/gm/*`. Check that it also covers the actual host used by the public site.
2. Set the application's Audience tag in Netlify as `CLOUDFLARE_ACCESS_UVG_AUD`. Set `UVG_GM_EMAILS` to the GM's verified email address, or a comma-delimited list if ever needed. Optionally set `UVG_VIEWER_EMAILS` to explicitly restrict viewers in addition to the Access policy. The team domain uses the existing `CLOUDFLARE_ACCESS_TEAM_DOMAIN`.
3. Deploy the site. Open the UVG register and follow Sign in; the API validates the signed Access JWT on each request, regardless of client controls. Missing configuration fails closed.
4. As GM, choose the private `uvg-character-seed.json` file from the digitization package on the initial setup screen. Confirm the five cards and the unresolved review flags, then select **Save changes**. This initializes the Blob. The caravan starts empty/unknown; do not invent holdings.
5. Test a player login (or a permitted viewer account) to confirm they can view but cannot save. Test a direct unauthenticated API request for 401 and a write as viewer for 403. Do not include actual seed data in source control, public build output or deploy logs.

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
