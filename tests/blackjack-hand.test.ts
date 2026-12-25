import { describe, expect, it } from 'vitest';
import {
  cardValue,
  isRed,
  SUIT_GLYPH,
  type Card,
  type Rank,
  type Suit,
} from '../src/games/blackjack/deck';
import {
  availableActions,
  closesAfterOneCard,
  handValue,
  isPair,
} from '../src/games/blackjack/hand';

let counter = 0;
function card(rank: Rank, suit: Suit = 'spade'): Card {
  counter += 1;
  return { id: `c${counter}`, rank, suit };
}

describe('valeur des cartes', () => {
  it('compte les figures à 10 et l’as à 11', () => {
    expect(cardValue('A')).toBe(11);
    expect(cardValue('K')).toBe(10);
    expect(cardValue('Q')).toBe(10);
    expect(cardValue('J')).toBe(10);
    expect(cardValue('10')).toBe(10);
    expect(cardValue('7')).toBe(7);
  });

  it('classe les couleurs', () => {
    expect(isRed('heart')).toBe(true);
    expect(isRed('diamond')).toBe(true);
    expect(isRed('spade')).toBe(false);
    expect(SUIT_GLYPH.club).toBe('\u2663');
  });
});

describe('valeur d’une main', () => {
  it('donne le total simple', () => {
    expect(handValue([card('9'), card('7')])).toMatchObject({
      total: 16,
      soft: false,
      bust: false,
    });
  });

  it('rétrograde l’as pour éviter le saut', () => {
    const value = handValue([card('A'), card('9'), card('8')]);
    expect(value.total).toBe(18);
    expect(value.soft).toBe(false); // l'as est passé à 1
  });

  it('garde le soft tant qu’un as vaut 11', () => {
    expect(handValue([card('A'), card('6')])).toMatchObject({ total: 17, soft: true });
  });

  it('ne déclare blackjack que sur deux cartes', () => {
    expect(handValue([card('A'), card('K')]).blackjack).toBe(true);
    expect(handValue([card('A'), card('5'), card('5')]).blackjack).toBe(false);
  });

  it('gère les trois as', () => {
    expect(handValue([card('A'), card('A'), card('A')]).total).toBe(13);
    expect(handValue([card('A'), card('A'), card('A'), card('A'), card('A')]).total).toBe(15);
  });

  it('détecte un saut', () => {
    expect(handValue([card('10'), card('6'), card('7')]).bust).toBe(true);
  });
});

describe('paires et actions', () => {
  it('considère deux figures comme une paire', () => {
    expect(isPair([card('K'), card('10')])).toBe(true);
    expect(isPair([card('9'), card('10')])).toBe(false);
    expect(isPair([card('7')])).toBe(false);
  });

  it('interdit de tirer sur 21 ou sur une main sautée', () => {
    expect(availableActions([card('A'), card('K')], { handsInPlay: 1 }).canHit).toBe(false);
    expect(availableActions([card('A'), card('K')], { handsInPlay: 1 }).canStand).toBe(true);
    expect(availableActions([card('9'), card('6'), card('8')], { handsInPlay: 1 }).canHit).toBe(
      false,
    );
  });

  it('limite la séparation au nombre de mains autorisé', () => {
    const actions = availableActions([card('8'), card('8')], { handsInPlay: 2 });
    expect(actions.canSplit).toBe(false);
    expect(availableActions([card('8'), card('8')], { handsInPlay: 1 }).canSplit).toBe(true);
  });

  it('réserve le double aux deux premières cartes', () => {
    expect(availableActions([card('6'), card('5')], { handsInPlay: 1 }).canDouble).toBe(true);
    expect(availableActions([card('6'), card('5'), card('3')], { handsInPlay: 1 }).canDouble).toBe(
      false,
    );
  });

  it('ferme une main issue d’une séparation d’as', () => {
    // La règle se lit sur la paire d'origine : as-as séparés reçoivent une carte puis se ferment.
    expect(closesAfterOneCard([card('A'), card('A')], true)).toBe(true);
    expect(closesAfterOneCard([card('A'), card('A')], false)).toBe(false);
    expect(closesAfterOneCard([card('8'), card('8')], true)).toBe(false);
    // Main résultante qui ne fait plus paire : elle ne doit rien changer à la décision.
    expect(closesAfterOneCard([card('A'), card('7')], true)).toBe(false);
  });
});
