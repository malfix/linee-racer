import { lang, setLang } from '../../i18n';
import { chooseStyle, lastStyle, STYLES, withStyle, type Style } from '../../style';
import type { MenuContext } from '../context';

/** an arcade cabinet from the front: the marquee, a road on the screen, the wheel, the handbrake, the coin door */
const CABINET = `
  <path d="M46 8H154L160 34H40Z"/><path d="M54 27V16H62V27M54 22H62M68 27V16H77V21H68M72 21L77 27M91 16H82V27H91M97 27V16H105V27M97 22H105M111 16V27H116L120 24V19L116 16ZM135 16H126V27H135M126 21H133"/>
  <path d="M40 34L50 102M160 34L150 102M40 34V102L28 124V134H172V124L160 102V34M28 124H172M40 102H160"/>
  <path d="M58 42H142L138 94H62Z"/>
  <path d="M60 62H74L84 51L94 62L101 56L108 62H141M95 62L66 94M105 62L134 94M100 65V69M100 74V80M100 86V94"/>
  <path class="fill" d="M88 84L100 78L112 82V89L100 92L88 90Z"/>
  <ellipse class="fill" cx="96" cy="112" rx="25" ry="12"/><ellipse cx="96" cy="112" rx="20" ry="9"/><path d="M76 112H116M96 112V121"/><circle class="fill" cx="96" cy="112" r="4"/>
  <path d="M137 118H151M144 118L151 90"/><circle class="solid" cx="151.5" cy="87" r="4"/>
  <path d="M38 134V184H162V134M84 144H116V174H84ZM92 150V160M108 150V160M90 163H110V169H90Z"/>`;

/** the wheel of a racing car, with its lights, its display and its paddles, over the trace of a lap */
const WHEEL = `
  <path d="M16 176H184M16 132V176" class="faint"/><path d="M16 150L34 138L52 140L62 168L74 170L96 142L122 136L132 164L146 168L160 146L184 138" class="faint"/>
  <path d="M34 60L22 54L20 84L32 88M166 60L178 54L180 84L168 88"/>
  <path class="fill" d="M62 24H138C158 24 170 36 172 56L168 98C166 116 154 124 144 122C134 120 134 106 124 104H76C66 106 66 120 56 122C46 124 34 116 32 98L28 56C30 36 42 24 62 24Z"/>
  <path d="M50 46C44 58 44 84 50 100M150 46C156 58 156 84 150 100"/>
  <path d="M68 48H132V78H68ZM92 72V54H106L96 72M74 58H84M74 66H82M116 58H126M118 66H126"/>
  <g class="solid"><circle cx="70" cy="36" r="3"/><circle cx="82" cy="36" r="3"/><circle cx="94" cy="36" r="3"/><circle cx="106" cy="36" r="3"/></g><circle cx="118" cy="36" r="3"/><circle cx="130" cy="36" r="3"/>
  <circle cx="60" cy="58" r="4"/><circle cx="60" cy="72" r="4"/><circle cx="140" cy="58" r="4"/><circle cx="140" cy="72" r="4"/>
  <circle cx="82" cy="91" r="6"/><path d="M82 91V86"/><circle cx="100" cy="91" r="6"/><path d="M100 91L104 88"/><circle cx="118" cy="91" r="6"/><path d="M118 91L114 88"/>`;

const draw = (lines: string): string => `<svg viewBox="0 0 200 190" aria-hidden="true">${lines}</svg>`;

// ---------------- the first screen of a visit: how the cars drive ----------------
/** asked once a visit, with the style of the last one in front; the title has an entry that comes back here */
export function openStyleSelect(ctx: MenuContext, back?: () => void): void {
  const { screen, items, setNav, nav } = ctx;
  const el = screen(`
      <div class="logo">LINEE RACER</div>
      <div class="heading">COME VUOI GUIDARE?</div>
      <div class="row style-cards">
        <div class="card style-card" data-item role="button">${draw(CABINET)}
          <div class="card-title">ARCADE</div>
          <div class="sub">GAS A FONDO E DI TRAVERSO</div>
          <div class="desc">Più aderenza, più velocità, curve in derapata. Il freno a mano è il tuo grande alleato: sterza, tiralo e vai.</div>
          <div class="note">PER DIVERTIRSI: NIENTE PUNTI NÉ RECORD</div>
        </div>
        <div class="card style-card" data-item role="button">${draw(WHEEL)}
          <div class="card-title">SIMULAZIONE</div>
          <div class="sub">CONTA OGNI DECIMO</div>
          <div class="desc">Fisica realistica: peso, gomme, punti di frenata. Vince chi guida pulito, e il freno a mano serve di rado.</div>
          <div class="note">RECORD, PUNTI GARAGE E CAMPIONATI</div>
        </div>
      </div>
      <div class="lang-switch"><span data-lang="it" class="${lang === 'it' ? 'on' : ''}">IT</span> · <span data-lang="en" class="${lang === 'en' ? 'on' : ''}">EN</span></div>
      <div class="hint">←→ SCEGLI · INVIO / A CONFERMA</div>`);
  el.querySelectorAll<HTMLElement>('[data-lang]').forEach((x) =>
    x.addEventListener('click', () => { void setLang(x.dataset.lang as 'it' | 'en').then(() => openStyleSelect(ctx, back)); }));
  const choose = (style: Style): void => {
    chooseStyle(style);
    // from here on the address says it: a reload, the sessions and the way back from them do not ask again
    history.replaceState(null, '', withStyle(location.search, style));
    ctx.go.title();
  };
  setNav(items(el).map((card, i) => ({ el: card, select: () => choose(STYLES[i]) })), {
    horizontal: true, back, start: STYLES.indexOf(lastStyle()),
    // on a narrow screen the two cards are one over the other
    up: () => nav.focus(0), down: () => nav.focus(1),
    onFocus: (i) => items(el)[i].scrollIntoView?.({ block: 'nearest' }),
  });
}
