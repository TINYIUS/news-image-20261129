# The World in One Picture — 29 November 2026

[![make.fun · news-image-20261129](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![rank](https://make.fun/badge/news-image-20261129/TINYIUS/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![reward](https://make.fun/badge/news-image-20261129/TINYIUS/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)

A make.fun news-image entry: one program, `main.ts` (Node 22, standard
library only), that draws the world's news of Sunday 29 November 2026 as a
single newspaper front page and writes it to `/output/entry.png`
(1024 x 1024 PNG, under 1 MiB, deterministic — two runs write identical
bytes).

## The day, in one page

- **Lead — Spain swings right:** Pedro Sánchez conceded defeat after the
  conservative People's Party won 134 seats and far-right Vox 52 — together
  186 of 350, past the 176 needed to govern. Alberto Núñez Feijóo is set to
  become prime minister, ending eight years of Socialist rule. (BBC,
  Al Jazeera, The Times)
- **Israel unity talks collapse:** Gadi Eisenkot called off talks on a unity
  government with Benjamin Netanyahu after their meeting. (Washington Post)
- **Missiles over Riyadh:** Saudi-led defences intercepted three Houthi
  ballistic missiles aimed at Riyadh and the Eastern Province; Pakistan said
  it will send troops to help Saudi Arabia. (Anadolu, NDTV)
- **5.0 quake shakes Los Angeles:** a magnitude 5.0 quake off Manhattan
  Beach shattered windows at LAX and forced a Delta jet to abort its
  landing; more than 100 aftershocks followed. (USGS via AFP, Firstpost)
- **UN expert lands in Mexico:** UN rapporteur Francesca Albanese arrived
  in Mexico after Costa Rica denied her entry. (Anadolu)
- **Also today:** 8 killed in a Peruvian military helicopter crash;
  magnitude 6.2 quake in Kamchatka; Black Friday online spending hits
  $13.1 billion.

## How it is drawn

No downloaded pictures, no network, no fonts from disk. The text is drawn
with a 5x7 bitmap font written in the program, the seat chart and the
seismograph line are drawn with code, and the PNG is encoded by hand
(zlib deflate, CRC32). Nothing in the file can vary between runs, so the
two runs the grader makes write the same bytes.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Output: `out/entry.png`.
