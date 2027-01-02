"""Tests du parsing Betclic sur des variantes réalistes de DOM."""

from __future__ import annotations

import pandas as pd

from src.ingestion.betclic_scraper import BetclicPublicScraper, normalize_market_records


def test_parse_markets_official_testids():
    """Les data-testid 'canoniques' sont reconnus."""
    html = """
    <html><body>
      <div data-testid="event-card" data-event-id="E1" data-league="Ligue 1" data-sport="football"
           data-start-time="2027-01-03T20:00:00Z" data-market-type="1x2">
        <div data-testid="selection" data-selection="Home"><span data-testid="odds">2.10</span></div>
        <div data-testid="selection" data-selection="Away"><span data-testid="odds">3.50</span></div>
      </div>
    </body></html>
    """
    records = BetclicPublicScraper().parse_markets(html)
    assert len(records) == 2
    assert records[0]["event_id"] == "E1"
    assert records[0]["odds_decimal"] == 2.10


def test_parse_markets_survives_renamed_testids():
    """DOM renommé (eventCard / outcomeRow / oddsValue) : les variantes larges passent."""
    html = """
    <html><body>
      <div data-testid="eventCard" data-event-id="E9" data-league="Ligue 1" data-sport="football"
           data-start-time="2027-01-03T20:00:00Z" data-market-type="1x2">
        <div class="outcomeRow" data-testid="marketOutcome" data-selection="Home">
          <span class="oddsValue">2.10</span>
        </div>
        <div class="outcomeRow" data-testid="marketOutcome" data-selection="Away">
          <span class="oddsValue">3.50</span>
        </div>
      </div>
    </body></html>
    """
    records = BetclicPublicScraper().parse_markets(html)
    assert len(records) == 2
    by_sel = {r["selection"]: r for r in records}
    assert by_sel["Home"]["odds_decimal"] == 2.10
    assert by_sel["Away"]["odds_decimal"] == 3.50


def test_parse_markets_changed_dom_yields_empty():
    """DOM totalement différent : [] (pas de crash) -> fallback Playwright/manuel."""
    html = "<html><body><table><tr><td>2.10</td></tr></table></body></html>"
    assert BetclicPublicScraper().parse_markets(html) == []


def test_bottom_up_strategy_recovers_markets_without_event_cards():
    """Pas de carte 'event-card' mais des cotes dans un conteneur à attributs :
    la stratégie bottom-up doit reconstruire les marchés."""
    html = """
    <html><body>
      <div id="evt-77" data-event-id="E77" data-start-time="2027-01-03T20:00:00Z"
           data-league="Ligue 1" data-sport="football" data-market-type="1x2"
           class="container">
        <div class="row">
          <span class="name">Paris SG</span>
          <span class="oddValue">2.10</span>
        </div>
        <div class="row">
          <span class="name">Marseille</span>
          <span class="oddValue">3.50</span>
        </div>
      </div>
    </body></html>
    """
    records = BetclicPublicScraper().parse_markets(html)
    assert len(records) == 2
    by_odds = {r["odds_decimal"]: r for r in records}
    assert set(by_odds) == {2.10, 3.50}
    rec = by_odds[2.10]
    assert rec["event_id"] == "E77"
    assert rec["league"] == "Ligue 1"
    assert rec["sport"] == "football"
    assert rec["market_type"] == "1x2"
    assert "Paris SG" in rec["selection"]
    assert "2.10" not in rec["selection"]  # la valeur de cote est retirée du libellé


def test_bottom_up_skips_odds_without_metadata():
    """Cotes sans identifiant/date fiables dans les ancêtres : ignorées, jamais devinées."""
    html = """
    <html><body>
      <div class="widget"><span class="oddValue">1.85</span></div>
      <div class="row"><span class="oddValue">2.40</span></div>
    </body></html>
    """
    assert BetclicPublicScraper().parse_markets(html) == []


def test_bottom_up_ignores_non_odds_numbers():
    """Textes non numériques ou hors plage (1.01-101) : ignorés."""
    html = """
    <html><body>
      <div data-event-id="X" data-start-time="2027-01-03T20:00:00Z">
        <span class="oddValue">±45</span>
        <span class="oddValue">250</span>
        <span class="oddValue">-1.5</span>
      </div>
    </body></html>
    """
    assert BetclicPublicScraper().parse_markets(html) == []


_REAL_BETCLIC_CARD = """
<html><body>
  <ul class="carousel">
    <li class="carousel_item">
      <a class="cardEvent is-highlighted" data-qa="event-card"
         data-match-id="1306954811052032"
         href="/football-s1/liga/espagnol-barcelone-mms1306954811052032">
        <div class="cardEvent_header"><time datetime="2027-01-03T20:00:00Z">Demain 20:00</time></div>
        <div class="cardEvent_content">
          <sports-events-event-markets class="markets">
            <sports-default-markets class="market">
              <span class="market_name">1N2</span>
              <div class="market_odds">
                <bc-button-wrapper><span class="oddValue">Espanyol 10</span></bc-button-wrapper>
                <bc-button-wrapper><span class="oddValue">Nul 7,00</span></bc-button-wrapper>
                <bc-button-wrapper><span class="oddValue">Barcelone 1,19</span></bc-button-wrapper>
              </div>
            </sports-default-markets>
          </sports-events-event-markets>
        </div>
      </a>
    </li>
    <li class="carousel_item">
      <a class="cardEvent" data-qa="event-card"
         data-match-id="1318752942563328"
         href="/football-s1/premier-league/arsenal-ipswich-mms1318752942563328">
        <div class="cardEvent_content">
          <sports-events-event-markets class="markets">
            <sports-default-markets class="market">
              <span class="market_name">1N2</span>
              <div class="market_odds">
                <bc-button-wrapper><span class="oddValue">Arsenal 1,14</span></bc-button-wrapper>
                <bc-button-wrapper><span class="oddValue">Nul 8,00</span></bc-button-wrapper>
                <bc-button-wrapper><span class="oddValue">Ipswich 17,75</span></bc-button-wrapper>
              </div>
            </sports-default-markets>
          </sports-events-event-markets>
        </div>
      </a>
    </li>
  </ul>
</body></html>
"""


def test_parse_real_betclic_card_dom():
    """Structure réelle observée le 2027-01 : balises personnalisées, cote collée
    au libellé, data-match-id, date dans <time>."""
    records = BetclicPublicScraper().parse_markets(_REAL_BETCLIC_CARD)
    assert len(records) == 6
    by_key = {(r["event_id"], r["selection"]): r for r in records}
    arsenal = by_key[("1318752942563328", "Arsenal")]
    assert arsenal["odds_decimal"] == 1.14
    assert arsenal["market_type"] == "1x2"  # '1N2' traduit
    assert arsenal["sport"] == "football"  # déduit du href /football-s1/...
    assert arsenal["start_time_utc"] is not None and not pd.isna(arsenal["start_time_utc"])
    barca = by_key[("1306954811052032", "Barcelone")]
    assert barca["odds_decimal"] == 1.19
    esp = by_key[("1306954811052032", "Espanyol")]
    assert esp["odds_decimal"] == 10.0


def test_parse_real_dom_without_time_still_kept_with_nat_date():
    """Pas de <time> ni d'attribut de date : la cote est conservée avec une date
    vide (jamais inventée) — NaT après normalisation — predict bornéra
    l'historique à l'heure de scrape."""
    html = _REAL_BETCLIC_CARD.replace(
        '<div class="cardEvent_header"><time datetime="2027-01-03T20:00:00Z">Demain 20:00</time></div>',
        "",
    )
    records = BetclicPublicScraper().parse_markets(html)
    assert len(records) == 6
    assert all(r["start_time_utc"] in ("", None) for r in records)
    normalized = normalize_market_records(
        [{**r, "scraped_at_utc": "2027-01-02T12:00:00+00:00"} for r in records]
    )
    assert normalized["start_time_utc"].isna().all()


def test_parse_real_dom_without_match_id_excluded():
    """Cotes sans identité d'événement (ni attribut ni href mms) : exclues (règle d'or)."""
    html = _REAL_BETCLIC_CARD.replace(
        ' data-match-id="1306954811052032"',
        "",
    ).replace("espagnol-barcelone-mms1306954811052032", "espagnol-barcelone")
    records = BetclicPublicScraper().parse_markets(html)
    assert {r["event_id"] for r in records} == {"1318752942563328"}


def test_normalize_allows_missing_start_time():
    """Le schéma commun tolère une date NaT (jamais devinée)."""
    records = [
        {
            "event_id": "E1", "sport": "football", "league": "Ligue 1",
            "start_time_utc": "", "market_type": "1x2", "selection": "Home",
            "player_name": "", "line": "", "odds_decimal": 2.10,
            "scraped_at_utc": "2027-01-02T12:00:00+00:00",
        }
    ]
    df = normalize_market_records(records)
    assert len(df) == 1
    assert pd.isna(df.loc[0, "start_time_utc"])
    assert df.loc[0, "odds_decimal"] == 2.10


def test_match_id_from_href_fallback():
    """Sans data-match-id, l'identifiant est récupéré du href (mms<id>)."""
    html = """
    <html><body>
      <a href="/hockey-glace-s3/nhl/match-mms1234567890">
        <span class="oddValue">Toronto 2,05</span>
      </a>
    </body></html>
    """
    records = BetclicPublicScraper().parse_markets(html)
    assert len(records) == 1
    rec = records[0]
    assert rec["event_id"] == "1234567890"
    assert rec["selection"] == "Toronto"
    assert rec["odds_decimal"] == 2.05
    assert rec["sport"] == "nhl"  # 'hockey-glace' -> nhl
