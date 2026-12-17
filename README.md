# Linee Racer

Gioco di guida nel browser: grafica vettoriale bianco su nero, fisica realistica.

## Avvio

```bash
npm install
npm run dev        # apri l'URL che stampa (di solito http://localhost:5173)
npm test           # test della fisica (0-100, frenata, curva, giro IA)
```

Parametri URL utili:
- `?demo` — l'auto guida da sola (autopilota)
- `?tele` — telemetria aperta
- `?cam=1` — preset camera (0 alta 40°, 1 bassa, 2 cofano)

## Comandi

| Tasto | Gamepad | Azione |
|---|---|---|
| ↑ / W | RT | gas |
| ↓ / S | LT | freno (tenuto da fermo → retromarcia) |
| ← → / A D | stick sx | sterzo |
| Spazio | A | freno a mano |
| R | Start | rimetti in pista |
| C | Y | cambia camera |
| T | Back | telemetria |
| B | | glow on/off |
| G | | gomme: strada / sportiva / semi-slick |
| 1 / 2 / 3 | | TC / ABS / sterzo assistito |

Volante: il browser lo vede come gamepad. Lo sterzo di solito funziona (asse 0);
i pedali variano per marca → mappatura configurabile in una tappa futura.
Force feedback: non disponibile nel browser.

## Struttura

```
src/
  physics/tyre.ts     Pacejka + cerchio d'aderenza
  physics/car.ts      modello a bicicletta, motore, cambio, carichi, TC/ABS
  track/track.ts      formato pista (spline + larghezza), ricerca punto più vicino
  ai/autopilot.ts     pilota automatico (demo, base per avversari)
  render/             stile vettoriale, auto, pista, camera
  input.ts hud.ts main.ts
tests/car.test.ts     test di realismo
```

La fisica non dipende da Three.js: si testa da sola (`npm test`).

## Fisica (tappa 2)

- Gomme: Magic Formula di Pacejka, 3 mescole (tasto G), rigidezza posteriore maggiore.
- Sterzo assistito: tiene le gomme anteriori al picco di slip (massimo grip, controsterzo ok).
- Cerchio d'aderenza: freno/gas tolgono grip laterale.
- Trasferimento di carico longitudinale e laterale + sensibilità al carico
  → sottosterzo al limite, sovrasterzo in rilascio/frenata in curva.
- Motore con curva di coppia, cambio automatico 6 marce, retromarcia, freno motore.
- Aerodinamica, resistenza al rotolamento, erba (meno grip, più attrito).
- Timestep fisso 1000 Hz.

Numeri attuali (dai test): 0-100 km/h 5,0 s · vel. max 256 km/h · 100-0 in 34 m · ~1,05 g laterale (gomme sportive).

## Roadmap

1. ✅ Scena vettoriale, camera inseguimento
2. ✅ Modello a bicicletta, Pacejka, carichi, aiuti
3. 4 ruote indipendenti + differenziale + sospensioni
4. Pacejka combinato completo (slip ratio, rotazione ruote)
5. Più piste, ghost del giro migliore
6. Tuning, mappatura volante
7. Dislivelli (fisica già 3D-ready)
8. Import pista da foto del foglio
