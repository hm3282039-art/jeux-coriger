"""Tests du parsing Betclic sur des variantes réalistes de DOM."""

from __future__ import annotations

from src.ingestion.betclic_scraper import BetclicPublicScraper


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
