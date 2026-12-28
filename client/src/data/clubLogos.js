// Public CDN logo URLs loaded directly by the user's browser (with SVG crest fallback).
export const CLUB_LOGOS = {
  // Football (ESPN CDN)
  MCI: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
  RMA: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
  BAR: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
  BAY: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
  ARS: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
  LIV: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
  PSG: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
  INT: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
  JUV: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png',
  MUN: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
  CHE: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png',
  DOR: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
  ATM: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
  MIL: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png',

  // NBA
  'basketball:BOS': 'https://a.espncdn.com/i/teamlogos/nba/500/bos.png',
  'basketball:DEN': 'https://a.espncdn.com/i/teamlogos/nba/500/den.png',
  'basketball:LAL': 'https://a.espncdn.com/i/teamlogos/nba/500/lal.png',
  'basketball:GSW': 'https://a.espncdn.com/i/teamlogos/nba/500/gs.png',
  'basketball:MIL': 'https://a.espncdn.com/i/teamlogos/nba/500/mil.png',
  'basketball:NYK': 'https://a.espncdn.com/i/teamlogos/nba/500/ny.png',
  'basketball:OKC': 'https://a.espncdn.com/i/teamlogos/nba/500/okc.png',
  'basketball:PHI': 'https://a.espncdn.com/i/teamlogos/nba/500/phi.png',
  'basketball:DAL': 'https://a.espncdn.com/i/teamlogos/nba/500/dal.png',
  'basketball:PHX': 'https://a.espncdn.com/i/teamlogos/nba/500/phx.png',
  'basketball:MIN': 'https://a.espncdn.com/i/teamlogos/nba/500/min.png',
  'basketball:MIA': 'https://a.espncdn.com/i/teamlogos/nba/500/mia.png',

  // NHL
  'nhl:COL': 'https://a.espncdn.com/i/teamlogos/nhl/500/col.png',
  'nhl:EDM': 'https://a.espncdn.com/i/teamlogos/nhl/500/edm.png',
  'nhl:FLA': 'https://a.espncdn.com/i/teamlogos/nhl/500/fla.png',
  'nhl:TOR': 'https://a.espncdn.com/i/teamlogos/nhl/500/tor.png',
  'nhl:NYR': 'https://a.espncdn.com/i/teamlogos/nhl/500/nyr.png',
  'nhl:DAL': 'https://a.espncdn.com/i/teamlogos/nhl/500/dal.png',
  'nhl:TBL': 'https://a.espncdn.com/i/teamlogos/nhl/500/tb.png',
  'nhl:VGK': 'https://a.espncdn.com/i/teamlogos/nhl/500/vgk.png',
  'nhl:CAR': 'https://a.espncdn.com/i/teamlogos/nhl/500/car.png',
  'nhl:BOS': 'https://a.espncdn.com/i/teamlogos/nhl/500/bos.png',
  'nhl:LAK': 'https://a.espncdn.com/i/teamlogos/nhl/500/la.png',
  'nhl:PIT': 'https://a.espncdn.com/i/teamlogos/nhl/500/pit.png',
};

export function getClubLogoUrl(short, sport) {
  if (!short) return null;
  return CLUB_LOGOS[`${sport}:${short}`] || CLUB_LOGOS[short] || null;
}
