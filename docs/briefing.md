# Briefing: OpenCode plugin `opencode-blast-usage`

## Doel

Bouw een OpenCode v2 plugin die in de TUI-sidebar laat zien welk HostYourAI
Blast-abonnement actief is en wat het recent heeft gebruikt. Lever een
werkende POC op in een nieuw git-repo, geïnstalleerd als lokaal npm-pakket.

## Context

- HostYourAI Blast is onbeperkt. Er is geen quotumpercentage zoals bij
  OpenCode Go, dus de widget toont plan, model, seatstatus en recente
  requests. Geen progressiebalken met limieten.
- Referentie-implementatie: `@mellena1/opencode-go-usage` (MIT). Gebruik
  dezelfde pluginstructuur voor OpenCode v2.
- De Blast CLI (github.com/hostyourai/blast) gebruikt deze endpoints op
  basis-URL `https://hostyourai.com/api/v1` met header
  `Authorization: Bearer hyai-rt-...`:
  - `GET /blast/me`: geeft onder meer `kind`, `plan`, `plan_name`, `model`,
    `unlimited` en `seats` met per seat `tier`, `status`, `models`,
    `allowance` en `requests_per_minute`.
  - `GET /route/last?limit=10`: geeft `{ requests: [...] }` met per request
    `at_ms`, `asked`, `model`, `status`, `chosen_by`.
- De 7-daagse cijfers van de Blast-tab in de webapp komen uit een
  dashboard-endpoint dat niet in de CLI of documentatie staat. Niet
  reverse-engineeren in deze POC. Houd de datalaag zo dat een
  aggregatie-endpoint later toegevoegd kan worden.
- De API-key staat in `~/.config/hyai/auth.json` als
  `{"api_key": "hyai-rt-..."}`. `blast run opencode` zet daarnaast
  `HYAI_API_KEY` in de omgeving van het kindproces. Zoek in deze volgorde:
  plugin-optie `authFile`, omgevingsvariabele `HYAI_API_KEY`, dan het
  standaardpad.

## Plugin-API

- Pakket met `"type": "module"` en exports `"."` naar `./src/index.ts` en
  `"./tui"` naar `./src/tui.tsx`.
- Dependency `@opencode/plugin` ^2.0.14.
- Server-entry: `Plugin.define({ id, setup })` uit `@opencode/plugin`,
  registreert een RPC-methode via `ctx.rpc.register(...)` uit
  `@opencode/plugin/rpc` met `Rpc.define`.
- TUI-entry: `Plugin.define({ id, setup })` uit `@opencode/plugin/tui`,
  gebruikt `@jsxImportSource @opentui/solid` en plaatst de widget via
  `ctx.ui.slot({ append: "sidebar.content", render: () => ... })`.
- De host repaint geen reactieve updates van plugins. Werk zoals de
  referentieplugin met een snapshot buiten Solid en remount de slot bij
  nieuwe data. Houd de widgetstateless en met vaste hoogte.
- Ververs elke 5 minuten en bij mount. Toon een foutmelding via
  `ctx.ui.toast.show` en houd de laatst bekende data zichtbaar.

## UI

Compacte sidebar-widget, voorbeeld:

```
● Blast
Blast Pro · Kimi K3
unlimited · active

last requests
14:02  kimi-k3    200
13:58  kimi-k3    200
13:51  deepseek  200
```

- Header met gekleurde dot: groen bij `ok`, grijs bij ontbrekende key of
  laden, rood bij fout zonder data.
- Regel 1: plannaam en modelnaam zonder providerprefix.
- Regel 2: `unlimited` en de status van de eerste seat.
- Daarna de laatste drie requests met tijd `HH:MM`, modelnaam en status.
- Bij geen key of geen seats: widget verbergen.
- Geen instellingen-UI nodig. Plugin-opties: `authFile` en `baseUrl`.

## Bestanden

- `package.json`
- `src/usage.ts`: keyresolutie, types, fetch van beide endpoints
- `src/rpc.ts`: RPC-schema voor `getUsage`
- `src/index.ts`: server-entry die de key leest en `fetchBlastUsage` aanbiedt
- `src/tui.tsx`: sidebar-widget en refreshlus
- `test/usage.test.js`: tests met gemockte `fetch`, geen netwerk of key nodig
- `README.md`: installatie, configuratie, bekende beperkingen

## Opname in OpenCode-configuratie

Lokale plugin toevoegen aan `opencode.json` of `opencode.jsonc`:

```json
{
  "plugins": [
    { "package": "/pad/naar/opencode-blast-usage" }
  ]
}
```

Geef optioneel `options.authFile` en `options.baseUrl` mee.

## Acceptatiecriteria

1. `npm test` slaagt zonder netwerk.
2. Met een geldige `hyai-rt-` key toont de widget in een echte OpenCode TUI
   het plan, het model en de laatste requests.
3. Zonder key of bij HTTP 401 verdwijnt de widget zonder crash.
4. Bij een netwerkfout blijft de laatst opgehaalde data staan en verschijnt
   een toast.
5. `npx tsc --noEmit` slaagt (TypeScript strict).

## Buiten scope

- De 7-daagse totalen en dagbalken uit de webapp.
- Schrijven van tokens, kosten of sessies naar de API.
- Een publiek npm-release of Nix-verpakking.
