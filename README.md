# Shiok Hour

Eleven playable Singapore daydreams by **solanaminter**.

## Deploy on Vercel

[Import solanaminter/shiok-hour](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fsolanaminter%2Fshiok-hour), select your team, keep the root directory at `./` and click **Deploy**. The root `vercel.json` selects **Other**, skips installation and compilation, and serves `public`. All eleven scenes share one deployment. Artwork, fonts, Three.js and music are bundled, so the environment variables can stay empty.

Once deployed, append `/#ride` or `/#chope` to your Vercel domain to share those scenes. Pushes to `main` update the production site through the Vercel GitHub integration.

## Run locally

Run `python3 -m http.server 8040 --directory public` from the repository, then open http://localhost:8040. The static site serves its own illustrations, fonts and music. Each hash opens the corresponding cover. Pick a cover and press play, then use touch or a mouse. The camera button saves a clean PNG of the current frame.

| Scene | Play | Inspiration |
| --- | --- | --- |
| [Long Way Home](http://localhost:8040/#ride) | Coast around a 775 m loop at Bay East. Drag to orbit and tilt the camera. Hold to pedal, use the arrow keys to steer, accelerate or brake. | [Token Gremlin’s cycling world](https://x.com/TokenGremlin/status/2131553197080576035) · 1.65M views |
| [One Last Train](http://localhost:8040/#train) | Brake once to stop a miniature MRT train at Queenstown. | [Night train](https://x.com/athensxbt/status/2131474505310577138) · 60.6K views and Railcraft |
| [Rain on the 33](http://localhost:8040/#rain) | Draw on a misted Tiong Bahru bus window before it fogs up again. | Spring Street After Dark’s transit diorama |
| [Big Catch](http://localhost:8040/#jetty) | Cast at Bedok Jetty and tap when the float jumps. | Stillwater Fishing and [an underwater browser game](https://x.com/theo/status/2131472985521607127) · 798K views |
| [Kopi Cosmos](http://localhost:8040/#kopi) | Hold to speed through a repeating cup-to-city zoom. | [Strata’s changing scales](https://x.com/Dimillian/status/2131474675746083104) · 79.2K views |
| [Piece by Piece](http://localhost:8040/#katong) | Swap tiles to restore Koon Seng Road. | Pieceful’s jigsaws |
| [Sugar Crash](http://localhost:8040/#ice) | Shatter an ice kacang into flying shards. | [Destruction physics](https://x.com/mattshumer_/status/2131474253505573013) · 6.07M views |
| [Off to Ubin](http://localhost:8040/#sea) | Hold to sail through five lights off Changi Point. | Stillwater Voyage and [a boat entering harbour](https://x.com/prasenx/status/2131815679796052441) · 84.1K views |
| [Nine Lives](http://localhost:8040/#day) | Tap to spread night or daylight across Toa Payoh. | [A magical dark mode switch](https://x.com/matteodotsui/status/2131776178218561556) · 611K views |
| [After Six](http://localhost:8040/#kite) | Trace ribbons across the sky above Marina Barrage. | The open sky in [Token Gremlin’s world](https://x.com/TokenGremlin/status/2131553197080576035) |
| [Chope Patrol](http://localhost:8040/#chope) | Protect supper at Lau Pa Sat through three waves of mynahs. Select a stall, tap a stone pad to build and tap a stall to upgrade for $4. Kopi serves fast, ice slows birds and satay feeds a group. | [Kevin Ngo’s illustrated tower defense breakdown](https://x.com/kevin_t_ngo/status/2128626764901646456) |

Named video demos are from Matthew Berman’s [OpenAI Is So Back](https://www.youtube.com/watch?v=TcFllBLc8F0). View counts are rounded snapshots from [Flowith’s X index](https://github.com/flowith-ai/awesome-gpt-6.3-astra) on 12–13 December 2026.

Long Way Home uses Three.js r172 (MIT) and WebGL 2 for the cycling world. On software renderers such as SwiftShader, Start riding opens an illustrated Canvas 2D ride. Drag to steer or select **3D ride** on the cover to use the orbit camera. Browsers without WebGL 2 use the illustrated ride automatically.

The other scenes use Canvas 2D with optional WebGL effects. GPT‑6.3 Astra helped brainstorm the interactions. The Gemini API generated the illustrations with Gemini 3.1 Flash Image and two instrumental tracks with Lyria 3 Clip. Chope Patrol adds synthesized Web Audio cues. Instrument Serif and DM Sans are bundled under the SIL Open Font License.
