# Future — Design System

Generated from the UI UX Pro Max design-intelligence dataset and adapted to the existing SvelteKit application.

## Product profile
- Product type: Gaming / entertainment arcade with demo-only credits.
- Page pattern: Feature-rich showcase with a compact game-focused app shell.
- Primary style: Dark OLED foundation with a restrained retro-futurist arcade signature.
- Supporting layout: Modular/bento-style feature cards.
- Stack: SvelteKit 2 / Svelte 5, plain CSS. Keep existing routes, API calls, session behavior and game logic intact.

## Visual direction
Future should feel like a premium, modern arcade: deep ink surfaces, atmospheric violet light, small rose/cyan highlights, crisp typography and purposeful motion. Avoid generic green casino styling, excessive glow, scanline gimmicks, emoji icons, and giant glass panels that reduce readability.

The signature motif is an orbital portal: layered elliptical rings, controlled violet illumination and a few rose light trails around the Future mark. Use it in the lobby hero and as subtle accents only.

## Color tokens
- Background: #090912
- Surface: #11111D
- Elevated surface: #181827
- Raised surface: #202036
- Border: #302B49
- Primary text: #F7F5FF
- Muted text: #A1A1B5
- Primary accent: #8B5CF6
- Accent highlight: #A78BFA
- Accent action: #F43F5E
- Cool highlight: #22D3EE
- Success: #4ADE80
- Danger: #FB7185

## Typography
- Display/headings: Space Grotesk, 600–700.
- Interface/body: DM Sans, 400–700.
- Keep body copy readable; avoid tiny metadata as the only way to convey important state.

## Layout and components
- Sidebar: fixed dark rail, clear active state, consistent navigation rhythm.
- Header: translucent ink surface, clear search and account controls.
- Balance: persistent, always-visible demo balance, USD with two decimals; links to Wallet.
- Lobby: one atmospheric hero, quick links, featured cards, then the full game grid.
- Cards: 14–18px radius, fine violet border, controlled elevation; hover lift is subtle.
- Game screens: one clear play surface and one control panel; keep important controls visible on mobile.
- Wallet/account/settings/admin: share the same surface, border, typography and focus tokens.

## Interaction and accessibility
- Visible keyboard focus, descriptive labels, semantic controls.
- Touch-friendly buttons; do not rely on hover.
- Provide clear loading, disabled, success and error states.
- Respect prefers-reduced-motion.
- Maintain readable contrast and prevent horizontal overflow at 375px.
- Do not let the fixed balance pill obscure navigation or page controls.

## Constraints
- Demo credits only. No real deposits, withdrawals, crypto purchases or cash-value claims.
- Do not change authentication, database, API, session, game or wallet logic as part of visual work.
- Do not remove the global balance component.
