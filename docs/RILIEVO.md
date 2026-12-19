# Rilievo: come si vedono colline e dossi

Nello stile vettoriale il suolo è una superficie nera che nasconde le linee dietro di sé: con i dislivelli la pista sparisce dietro una collina e, essendo tutto nero, non si capisce perché.

La voce **ASSETTO → RILIEVO** sceglie come mostrare il suolo. Per confrontarle in gara si può forzare uno stile dall'URL, ad esempio `?pista=spa&s=2388&quota=griglia` (stili: `verde`, `nero`, `sagoma`, `griglia`, `curve`, `colori`, `xray`, `combo`). Si possono anche comporre i pezzi separati da virgola: `nero`/`sagoma`/`verde`/`colori`, `griglia`, `curve`, `xray`, `pendenza` (linee solo sui pendii), `grigio=0.18` (intensità delle linee), `passo=20` (maglia in m), `curve=2` (passo delle curve in m), `fondo=0c1f12` (colore del suolo), ad esempio `?quota=sagoma,griglia,passo=40,xray`.

Le immagini sono catturate a Spa (s=2388, discesa verso il fondovalle) e Spielberg (s=1191, dosso in salita).

## VERDE + GRIGLIA + RAGGI X (default)

Suolo verde scuro `#0c1f12`, griglia grigia ogni 20 m, pista nascosta tratteggiata.

| Spa | Spielberg |
|---|---|
| ![verde Spa](rilievo/spa2388-verde.jpg) | ![verde Spielberg](rilievo/spiel1191-verde.jpg) |

## NERO (CLASSICO)

Il suolo nero come il cielo: colline e dossi coprono la pista senza vedersi.

| Spa | Spielberg |
|---|---|
| ![nero Spa](rilievo/spa2388-nero.jpg) | ![nero Spielberg](rilievo/spiel1191-nero.jpg) |

## SAGOMA

Suolo grigio-blu scuro: le colline si stagliano contro il cielo nero.

| Spa | Spielberg |
|---|---|
| ![sagoma Spa](rilievo/spa2388-sagoma.jpg) | ![sagoma Spielberg](rilievo/spiel1191-sagoma.jpg) |

## GRIGLIA

Maglie tenui ogni 20 m: le pendenze si leggono dalla deformazione.

| Spa | Spielberg |
|---|---|
| ![griglia Spa](rilievo/spa2388-griglia.jpg) | ![griglia Spielberg](rilievo/spiel1191-griglia.jpg) |

## CURVE DI LIVELLO

Una curva ogni 2 m, come una carta topografica.

| Spa | Spielberg |
|---|---|
| ![curve Spa](rilievo/spa2388-curve.jpg) | ![curve Spielberg](rilievo/spiel1191-curve.jpg) |

## ALTIMETRIA A COLORI

Blu in basso, verde, ambra e rosso in alto.

| Spa | Spielberg |
|---|---|
| ![colori Spa](rilievo/spa2388-colori.jpg) | ![colori Spielberg](rilievo/spiel1191-colori.jpg) |

## RAGGI X

Suolo nero, la pista nascosta tratteggiata in grigio.

| Spa | Spielberg |
|---|---|
| ![xray Spa](rilievo/spa2388-xray.jpg) | ![xray Spielberg](rilievo/spiel1191-xray.jpg) |

## SAGOMA + RAGGI X

Sagoma delle colline più la pista nascosta tratteggiata.

| Spa | Spielberg |
|---|---|
| ![combo Spa](rilievo/spa2388-combo.jpg) | ![combo Spielberg](rilievo/spiel1191-combo.jpg) |
