(() => {
  // js/data/leagues.js
  var club = (id, name, short, colors, rating, players) => ({ id, name, short, colors, rating, players });
  var LEAGUES = [
    {
      id: "PL",
      name: "Premier League",
      country: "Angleterre",
      clubs: [
        club("ARS", "Arsenal", "ARS", ["#EF0107", "#FFFFFF"], 88, ["Bukayo Saka", "Martin \xD8degaard", "Kai Havertz"]),
        club("AVL", "Aston Villa", "AVL", ["#670E36", "#95BFE5"], 79, ["Ollie Watkins", "Morgan Rogers", "Youri Tielemans"]),
        club("BOU", "AFC Bournemouth", "BOU", ["#DA291C", "#000000"], 75, ["Antoine Semenyo", "Dominic Solanke", "Evanilson"]),
        club("BRE", "Brentford", "BRE", ["#E30613", "#FFFFFF"], 74, ["Yoane Wissa", "Kevin Schade", "Keane Lewis-Potter"]),
        club("BHA", "Brighton & Hove Albion", "BHA", ["#0057B8", "#FFFFFF"], 75, ["Kaoru Mitoma", "Georginio Rutter", "Pascal Gro\xDF"]),
        club("CHE", "Chelsea", "CHE", ["#034694", "#FFFFFF"], 82, ["Cole Palmer", "Nicolas Jackson", "Enzo Fern\xE1ndez"]),
        club("CRY", "Crystal Palace", "CRY", ["#1B458F", "#C4122E"], 75, ["Eberechi Eze", "Jean-Philippe Mateta", "Isma\xEFla Sarr"]),
        club("EVE", "Everton", "EVE", ["#003399", "#FFFFFF"], 71, ["Dominic Calvert-Lewin", "Iliman Ndiaye", "Jack Harrison"]),
        club("FUL", "Fulham", "FUL", ["#FFFFFF", "#000000"], 72, ["Ra\xFAl Jim\xE9nez", "Alex Iwobi", "Harry Wilson"]),
        club("IPS", "Ipswich Town", "IPS", ["#0044A9", "#FFFFFF"], 66, ["Liam Delap", "Jack Clarke", "Omari Hutchinson"]),
        club("LEI", "Leicester City", "LEI", ["#003090", "#FDBE11"], 68, ["Jamie Vardy", "Bilal El Khannouss", "Stephy Mavididi"]),
        club("LIV", "Liverpool", "LIV", ["#C8102E", "#FFFFFF"], 89, ["Mohamed Salah", "Luis D\xEDaz", "Cody Gakpo"]),
        club("MCI", "Manchester City", "MCI", ["#6CABDD", "#1C2C5B"], 90, ["Erling Haaland", "Phil Foden", "J\xE9r\xE9my Doku"]),
        club("MUN", "Manchester United", "MUN", ["#DA291C", "#FBE122"], 79, ["Bruno Fernandes", "Marcus Rashford", "Alejandro Garnacho"]),
        club("NEW", "Newcastle United", "NEW", ["#241F20", "#FFFFFF"], 79, ["Alexander Isak", "Anthony Gordon", "Bruno Guimar\xE3es"]),
        club("NFO", "Nottingham Forest", "NFO", ["#DD0000", "#FFFFFF"], 72, ["Chris Wood", "Morgan Gibbs-White", "Anthony Elanga"]),
        club("SOU", "Southampton", "SOU", ["#D71920", "#FFFFFF"], 64, ["Adam Armstrong", "Ch\xE9 Adams", "Tyler Dibling"]),
        club("TOT", "Tottenham Hotspur", "TOT", ["#132257", "#FFFFFF"], 78, ["Son Heung-min", "Brennan Johnson", "Dejan Kulusevski"]),
        club("WHU", "West Ham United", "WHU", ["#7A263A", "#1BB1E7"], 74, ["Jarrod Bowen", "Mohammed Kudus", "Lucas Paquet\xE1"]),
        club("WOL", "Wolverhampton Wanderers", "WOL", ["#FDB913", "#231F20"], 70, ["Matheus Cunha", "J\xF8rgen Strand Larsen", "Pedro Neto"])
      ]
    },
    {
      id: "LL",
      name: "LaLiga",
      country: "Espagne",
      clubs: [
        club("RMA", "Real Madrid", "RMA", ["#FFFFFF", "#FEBE10"], 90, ["Kylian Mbapp\xE9", "Vin\xEDcius J\xFAnior", "Jude Bellingham"]),
        club("BAR", "FC Barcelone", "BAR", ["#A50044", "#004D98"], 89, ["Robert Lewandowski", "Lamine Yamal", "Raphinha"]),
        club("ATM", "Atl\xE9tico de Madrid", "ATM", ["#CB3524", "#273B85"], 84, ["Antoine Griezmann", "Juli\xE1n \xC1lvarez", "Alexander S\xF8rloth"]),
        club("ATH", "Athletic Club", "ATH", ["#EE2523", "#FFFFFF"], 80, ["I\xF1aki Williams", "Nico Williams", "Oihan Sancet"]),
        club("RSO", "Real Sociedad", "RSO", ["#0067B1", "#FFFFFF"], 78, ["Mikel Oyarzabal", "Takefusa Kubo", "Umar Sadiq"]),
        club("VIL", "Villarreal CF", "VIL", ["#FFE667", "#005187"], 77, ["Ayoze P\xE9rez", "Gerard Moreno", "Nicolas P\xE9p\xE9"]),
        club("BET", "Real Betis", "BET", ["#00954C", "#FFFFFF"], 76, ["Isco", "Abde Ezzalzouli", "Antony"]),
        club("GIR", "Girona FC", "GIR", ["#CE2028", "#FFFFFF"], 76, ["Artem Dovbyk", "Aleix Garc\xEDa", "Savinho"]),
        club("VAL", "Valencia CF", "VAL", ["#EE7F00", "#000000"], 73, ["Hugo Duro", "Diego L\xF3pez", "Javi Guerra"]),
        club("CEL", "RC Celta", "CEL", ["#8AC3EE", "#E61F26"], 70, ["Iago Aspas", "Borja Iglesias", "Williot Swedberg"]),
        club("GET", "Getafe CF", "GET", ["#005999", "#FFFFFF"], 70, ["Borja Mayoral", "Juan Iglesias", "Carles Ale\xF1\xE1"]),
        club("OSA", "CA Osasuna", "OSA", ["#D91A21", "#0A346F"], 70, ["Ante Budimir", "Aimar Oroz", "Ra\xFAl Garc\xEDa"]),
        club("RAY", "Rayo Vallecano", "RAY", ["#E53027", "#FFFFFF"], 70, ["Sergi Guardiola", "Isi Palaz\xF3n", "Ra\xFAl de Tom\xE1s"]),
        club("MLL", "RCD Majorque", "MLL", ["#E20613", "#000000"], 70, ["Vedat Muriqi", "Dani Rodr\xEDguez", "Samu Costa"]),
        club("LPA", "UD Las Palmas", "LPA", ["#FFE500", "#005BAC"], 69, ["Sandro Ram\xEDrez", "Kirian Rodr\xEDguez", "Marc Cardona"]),
        club("ALA", "Deportivo Alav\xE9s", "ALA", ["#005CA9", "#FFFFFF"], 68, ["Kike Garc\xEDa", "Luis Rioja", "Carlos Vicente"]),
        club("SEV", "S\xE9ville FC", "SEV", ["#D4021D", "#FFFFFF"], 68, ["Youssef En-Nesyri", "Alejandro G\xF3mez", "Lucas Ocampos"]),
        club("ESP", "RCD Espanyol", "ESP", ["#0067B1", "#FFFFFF"], 66, ["Javi Puado", "Roberto Fern\xE1ndez", "Pol Lozano"]),
        club("LEG", "CD Legan\xE9s", "LEG", ["#005BAC", "#FFFFFF"], 64, ["Jorge S\xE1enz", "Sergio Gonz\xE1lez", "Miguel de las Cuevas"]),
        club("VLL", "Real Valladolid", "VLL", ["#7E2A97", "#FFFFFF"], 64, ["Sergio Le\xF3n", "Juan Villar", "Enzo Monteiro"])
      ]
    },
    {
      id: "SA",
      name: "Serie A",
      country: "Italie",
      clubs: [
        club("INT", "Inter Milan", "INT", ["#0068A8", "#000000"], 88, ["Lautaro Mart\xEDnez", "Marcus Thuram", "Nicol\xF2 Barella"]),
        club("ATA", "Atalanta", "ATA", ["#1E71B8", "#000000"], 81, ["Ademola Lookman", "Mateo Retegui", "Lazar Samard\u017Ei\u0107"]),
        club("NAP", "SSC Naples", "NAP", ["#12A0D7", "#FFFFFF"], 80, ["Romelu Lukaku", "Khvicha Kvaratskhelia", "Scott McTominay"]),
        club("JUV", "Juventus", "JUV", ["#000000", "#FFFFFF"], 80, ["Du\u0161an Vlahovi\u0107", "Kenan Y\u0131ld\u0131z", "Francisco Concei\xE7\xE3o"]),
        club("MIL", "AC Milan", "MIL", ["#FB090B", "#000000"], 80, ["Rafael Le\xE3o", "Christian Pulisic", "Tammy Abraham"]),
        club("ROM", "AS Rome", "ROM", ["#8E1F2F", "#F0BC42"], 77, ["Paulo Dybala", "Artem Dovbyk", "Lorenzo Pellegrini"]),
        club("LAZ", "SS Lazio", "LAZ", ["#87D8F7", "#FFFFFF"], 77, ["Ciro Immobile", "Mattia Zaccagni", "Valent\xEDn Castellanos"]),
        club("FIO", "ACF Fiorentina", "FIO", ["#482E92", "#FFFFFF"], 76, ["Moise Kean", "Albert Gudmundsson", "Nico Gonz\xE1lez"]),
        club("BFC", "Bologna FC", "BFC", ["#A71930", "#001F3F"], 75, ["Riccardo Orsolini", "Santiago Castro", "Dan Ndoye"]),
        club("TOR", "Torino FC", "TOR", ["#8B1A2D", "#FFFFFF"], 70, ["Duv\xE1n Zapata", "Ch\xE9 Adams", "Nikola Vla\u0161i\u0107"]),
        club("GEN", "Genoa CFC", "GEN", ["#C4032B", "#0E2F5C"], 70, ["Patrick Vieira", "Morten Frendrup", "Mateo Retegui"]),
        club("COM", "Como 1907", "COM", ["#0A4A9D", "#FFFFFF"], 67, ["Nico Paz", "Douglas Luiz", "Assane Diao"]),
        club("UDI", "Udinese Calcio", "UDI", ["#FFFFFF", "#000000"], 66, ["Lorenzo Lucca", "Florian Thauvin", "Jesper Karlsson"]),
        club("CAG", "Cagliari Calcio", "CAG", ["#AC1F2B", "#0B2A5B"], 65, ["Zito Luvumbo", "Gianluca Gaetano", "Sebastiano Esposito"]),
        club("PAR", "Parma Calcio", "PAR", ["#FDCC00", "#0B3D91"], 64, ["Mattia Valoti", "Enrico Delprato", "Matteo Cancellieri"]),
        club("LEC", "US Lecce", "LEC", ["#EB1C23", "#FFFFFF"], 64, ["Nikola Krstovi\u0107", "Remi Oudin", "Ylber Ramadani"]),
        club("HVE", "Hellas V\xE9rone", "HVE", ["#FFCB05", "#0B3D91"], 63, ["Tom\xE1\u0161 Suslov", "Thomas Henry", "Giovane"]),
        club("EMP", "Empoli FC", "EMP", ["#005BA9", "#FFFFFF"], 62, ["Lorenzo Colombo", "Tommaso Baldanzi", "Alberto Cerri"]),
        club("MNZ", "AC Monza", "MNZ", ["#E30613", "#FFFFFF"], 61, ["Dany Mota", "Matteo Gliozzi", "Milan Djuri\u0107"]),
        club("VEN", "Venezia FC", "VEN", ["#FF8C00", "#00562E"], 60, ["Jesse Joronen", "Gaetano Oristanio", "Stefano Moro"])
      ]
    },
    {
      id: "BL",
      name: "Bundesliga",
      country: "Allemagne",
      clubs: [
        club("FCB", "Bayern Munich", "FCB", ["#DC052D", "#FFFFFF"], 90, ["Harry Kane", "Jamal Musiala", "Michael Olise"]),
        club("B04", "Bayer Leverkusen", "B04", ["#E32221", "#000000"], 84, ["Victor Boniface", "Florian Wirtz", "Granit Xhaka"]),
        club("BVB", "Borussia Dortmund", "BVB", ["#FDE100", "#000000"], 83, ["Serhou Guirassy", "Karim Adeyemi", "Jobe Bellingham"]),
        club("RBL", "RB Leipzig", "RBL", ["#DD0741", "#FFFFFF"], 82, ["Benjamin \u0160e\u0161ko", "Xavi Simons", "Lois Openda"]),
        club("VFB", "VfB Stuttgart", "VFB", ["#E32219", "#FFFFFF"], 79, ["Deniz Undav", "Chris F\xFChrich", "Ermedin Demirovi\u0107"]),
        club("SGE", "Eintracht Francfort", "SGE", ["#E1000F", "#000000"], 78, ["Hugo Ekitik\xE9", "Omar Marmoush", "Jonathan Burkardt"]),
        club("SCF", "SC Fribourg", "SCF", ["#000000", "#E30613"], 75, ["Vincenzo Grifo", "Igor Matanovi\u0107", "Lucas H\xF6ler"]),
        club("TSG", "TSG Hoffenheim", "TSG", ["#1961B5", "#FFFFFF"], 73, ["Andrej Kramari\u0107", "Maximilian Beier", "Adam Hlo\u017Eek"]),
        club("BMG", "Borussia M\xF6nchengladbach", "BMG", ["#000000", "#FFFFFF"], 72, ["Tim Kleindienst", "Franck Honorat", "Rocco Reitz"]),
        club("WOB", "VfL Wolfsburg", "WOB", ["#65B32E", "#FFFFFF"], 71, ["Jonas Wind", "Mohamed Amoura", "Patrick Wimmer"]),
        club("M05", "1. FSV Mayence 05", "M05", ["#C3000D", "#FFFFFF"], 70, ["Nelson Weiper", "Jae-sung Lee", "Ludovic Ajorque"]),
        club("SVW", "SV Werder Br\xEAme", "SVW", ["#1D9053", "#FFFFFF"], 68, ["Marvin Ducksch", "Jens Stage", "Romano Schmid"]),
        club("FCU", "1. FC Union Berlin", "FCU", ["#EB1923", "#FFFFFF"], 67, ["Kevin Behrens", "Ilyas Ansah", "Robin Gosens"]),
        club("FCA", "FC Augsbourg", "FCA", ["#BA3733", "#FFFFFF"], 67, ["Alexis Claude-Maurice", "Samuel Essende", "Ruben Vargas"]),
        club("HDH", "1. FC Heidenheim", "HDH", ["#E30613", "#003F7D"], 66, ["Denis Thomalla", "Eren Dink\xE7i", "Patrick Mainka"]),
        club("BOC", "VfL Bochum", "BOC", ["#005CA9", "#FFFFFF"], 64, ["Philipp Hofmann", "Mat\xFAs Bero", "Patrick Osterhage"]),
        club("STP", "FC Saint-Pauli", "STP", ["#5C3A21", "#FFFFFF"], 62, ["Andreas Hountondji", "Oladapo Afolayan", "Jackson Irvine"]),
        club("KIE", "Holstein Kiel", "KIE", ["#005CA9", "#FFFFFF"], 60, ["Benedikt Pichler", "Shuto Machino", "Alexander M\xFChling"])
      ]
    },
    {
      id: "L1",
      name: "Ligue 1",
      country: "France",
      clubs: [
        club("PSG", "Paris Saint-Germain", "PSG", ["#004170", "#DA291C"], 88, ["Ousmane Demb\xE9l\xE9", "Bradley Barcola", "Achraf Hakimi"]),
        club("OM", "Olympique de Marseille", "OM", ["#2FAEE0", "#FFFFFF"], 77, ["Pierre-Emerick Aubameyang", "Mason Greenwood", "Amine Gouiri"]),
        club("ASM", "AS Monaco", "MON", ["#E2001A", "#FFFFFF"], 77, ["Breel Embolo", "Takumi Minamino", "Aleksandr Golovin"]),
        club("OGC", "OGC Nice", "NCE", ["#000000", "#E30613"], 74, ["Terem Moffi", "Evann Guessand", "J\xE9r\xE9mie Boga"]),
        club("LIL", "LOSC Lille", "LIL", ["#E01B22", "#FFFFFF"], 76, ["Jonathan David", "Edon Zhegrova", "Angel Gomes"]),
        club("OL", "Olympique Lyonnais", "OL", ["#DA291C", "#0C2D83"], 74, ["Alexandre Lacazette", "Rayan Cherki", "Corentin Tolisso"]),
        club("RCL", "RC Lens", "RCL", ["#E30613", "#FFD700"], 73, ["Florian Sotoca", "Mat\xEDas Fern\xE1ndez-Pardo", "Adrien Thomasson"]),
        club("REN", "Stade Rennais", "REN", ["#E30613", "#000000"], 72, ["Martin Terrier", "Mbaye Niang", "Arnaud Kalimuendo"]),
        club("STR", "RC Strasbourg", "STR", ["#1E6BB8", "#FFFFFF"], 67, ["Emanuel Emegha", "Habib Diarra", "Ludovic Ajorque"]),
        club("BRS", "Stade Brestois 29", "BRS", ["#E30613", "#FFFFFF"], 67, ["Steve Mouni\xE9", "Romain Del Castillo", "Mahdi Camara"]),
        club("TFC", "Toulouse FC", "TFC", ["#5A2D81", "#FFFFFF"], 65, ["Frank Magri", "Aron D\xF8nnum", "Thijs Dallinga"]),
        club("REI", "Stade de Reims", "REI", ["#E30613", "#FFFFFF"], 64, ["Yunis Abdelhamid", "Dango Ouattara", "Keito Nakamura"]),
        club("MHSC", "Montpellier HSC", "MHSC", ["#F26A2E", "#0A3B77"], 64, ["Elye Wahi", "Wahbi Khazri", "T\xE9ji Savanier"]),
        club("FCN", "FC Nantes", "FCN", ["#FCD116", "#00843D"], 63, ["Mostafa Mohamed", "Moses Simon", "Matthis Abline"]),
        club("HAC", "Le Havre AC", "HAC", ["#0D2B5E", "#FFFFFF"], 62, ["Mohamed Bayo", "Yanis Kannan", "Ilan Kebbal"]),
        club("AJA", "AJ Auxerre", "AJA", ["#000000", "#FFFFFF"], 60, ["Ga\xEBtan Perrin", "Bayo Diakit\xE9", "Gauthier Hein"]),
        club("ANG", "Angers SCO", "ANG", ["#000000", "#FFFFFF"], 60, ["Pierre Lees-Melou", "Mathias Pereira Lage", "Yanis Begraoui"]),
        club("ASSE", "AS Saint-\xC9tienne", "ASSE", ["#00A651", "#FFFFFF"], 60, ["Pierre-Yves Polomat", "Ibrahim Sissoko", "Denis Bouanga"])
      ]
    }
  ];
  var ALL_CLUBS = LEAGUES.flatMap((league) => league.clubs.map((c) => ({ ...c, leagueId: league.id })));

  // js/core/markets.js
  var MATCH_LENGTH = 90;
  var MARGIN = 0.06;
  var MIN_ODDS = 1.05;
  var MAX_ODDS = 50;
  var AVG_GOALS = 1.3;
  var HOME_ADVANTAGE = 1.08;
  var SELECTIONS = {
    "1": { market: "R\xE9sultat final", label: "Victoire domicile", short: "1" },
    X: { market: "R\xE9sultat final", label: "Match nul", short: "X" },
    "2": { market: "R\xE9sultat final", label: "Victoire ext\xE9rieur", short: "2" },
    O: { market: "Plus / moins 2,5 buts", label: "Plus de 2,5 buts", short: "+2,5" },
    U: { market: "Plus / moins 2,5 buts", label: "Moins de 2,5 buts", short: "-2,5" },
    Y: { market: "Les deux \xE9quipes marquent", label: "Oui", short: "Oui" },
    N: { market: "Les deux \xE9quipes marquent", label: "Non", short: "Non" },
    DC1X: { market: "Double chance", label: "Domicile ou nul", short: "1X" },
    DC12: { market: "Double chance", label: "Domicile ou ext\xE9rieur", short: "12" },
    DCX2: { market: "Double chance", label: "Nul ou ext\xE9rieur", short: "X2" },
    O15: { market: "Plus / moins 1,5 but", label: "Plus de 1,5 but", short: "+1,5" },
    U15: { market: "Plus / moins 1,5 but", label: "Moins de 1,5 but", short: "-1,5" },
    O35: { market: "Plus / moins 3,5 buts", label: "Plus de 3,5 buts", short: "+3,5" },
    U35: { market: "Plus / moins 3,5 buts", label: "Moins de 3,5 buts", short: "-3,5" }
  };
  var MARKET_ROWS = [
    { name: "R\xE9sultat", keys: ["1", "X", "2"] },
    { name: "2,5 buts", keys: ["O", "U"] },
    { name: "Les 2 marquent", keys: ["Y", "N"] },
    { name: "Double chance", keys: ["DC1X", "DC12", "DCX2"] },
    { name: "1,5 but", keys: ["O15", "U15"] },
    { name: "3,5 buts", keys: ["O35", "U35"] }
  ];
  var round2 = (x) => Math.round(x * 100) / 100;
  var clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  function expectedGoals(homeRating, awayRating) {
    const ratio = homeRating / awayRating;
    return {
      home: AVG_GOALS * HOME_ADVANTAGE * Math.pow(ratio, 1.2),
      away: AVG_GOALS * Math.pow(1 / ratio, 1.2)
    };
  }
  function poisson(k, lambda) {
    if (lambda <= 0) return k === 0 ? 1 : 0;
    let p = Math.exp(-lambda);
    for (let i = 1; i <= k; i++) p *= lambda / i;
    return p;
  }
  function outcomeProbabilities(homeGoals, awayGoals, lamHome, lamAway) {
    const K = 14;
    const ph = [];
    const pa = [];
    for (let k = 0; k < K; k++) {
      ph.push(poisson(k, lamHome));
      pa.push(poisson(k, lamAway));
    }
    const p = { "1": 0, X: 0, "2": 0, O: 0, Y: 0, O15: 0, O35: 0 };
    let total = 0;
    for (let i = 0; i < K; i++) {
      for (let j = 0; j < K; j++) {
        const w = ph[i] * pa[j];
        const h = homeGoals + i;
        const a = awayGoals + j;
        total += w;
        if (h > a) p["1"] += w;
        else if (h === a) p.X += w;
        else p["2"] += w;
        if (h + a > 2.5) p.O += w;
        if (h > 0 && a > 0) p.Y += w;
        if (h + a > 1.5) p.O15 += w;
        if (h + a > 3.5) p.O35 += w;
      }
    }
    for (const k of Object.keys(p)) p[k] /= total;
    return {
      ...p,
      U: 1 - p.O,
      N: 1 - p.Y,
      U15: 1 - p.O15,
      U35: 1 - p.O35,
      DC1X: p["1"] + p.X,
      DC12: p["1"] + p["2"],
      DCX2: p.X + p["2"]
    };
  }
  function priceFromProbability(prob) {
    const raw = (1 - MARGIN) / Math.max(prob, 1e-9);
    return clamp(round2(raw), MIN_ODDS, MAX_ODDS);
  }
  function computeOdds(match) {
    const remaining = Math.max(0, MATCH_LENGTH - match.minute) / MATCH_LENGTH;
    const p = outcomeProbabilities(
      match.score.home,
      match.score.away,
      match.lam.home * remaining,
      match.lam.away * remaining
    );
    const odds = {};
    for (const key of Object.keys(SELECTIONS)) odds[key] = priceFromProbability(p[key]);
    return odds;
  }
  function settleSelection(key, home, away) {
    switch (key) {
      case "1":
        return home > away;
      case "X":
        return home === away;
      case "2":
        return away > home;
      case "O":
        return home + away > 2.5;
      case "U":
        return home + away < 2.5;
      case "Y":
        return home > 0 && away > 0;
      case "DC1X":
        return home >= away;
      case "DC12":
        return home !== away;
      case "DCX2":
        return away >= home;
      case "O15":
        return home + away > 1.5;
      case "U15":
        return home + away < 1.5;
      case "O35":
        return home + away > 3.5;
      case "U35":
        return home + away < 3.5;
      case "N":
        return !(home > 0 && away > 0);
      default:
        throw new Error(`S\xE9lection inconnue : ${key}`);
    }
  }

  // js/core/engine.js
  var MINUTE_MS = 6e4;
  var ACTIVE_PER_LEAGUE = 3;
  var KEEP_FINISHED = 12;
  var HALF_TIME_AT = 45;
  var BREAK_MINUTES = 15;
  var PREMATCH_MIN = 2;
  var PREMATCH_MAX = 25;
  var EVENTS_KEEP = 200;
  var SHOT_RATE = 0.03;
  var YELLOW_RATE = 8e-3;
  var RED_RATE = 6e-4;
  var pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
  var randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  function createGame() {
    return { matches: [], seq: 0 };
  }
  function gameMinuteAt(elapsed) {
    if (elapsed < HALF_TIME_AT) return Math.max(0, elapsed);
    if (elapsed < HALF_TIME_AT + BREAK_MINUTES) return HALF_TIME_AT;
    return Math.min(MATCH_LENGTH, elapsed - BREAK_MINUTES);
  }
  function emit(match, type, text, out) {
    const ev = {
      matchId: match.id,
      label: `${match.home.short} \u2013 ${match.away.short}`,
      minute: match.minute,
      type,
      text
    };
    match.events.push(ev);
    if (match.events.length > EVENTS_KEEP) match.events.shift();
    if (out) out.push(ev);
    return ev;
  }
  function simulateMinute(match, rng, out) {
    for (const side of ["home", "away"]) {
      const team = match[side];
      if (rng() < match.lam[side] / MATCH_LENGTH) {
        match.score[side] += 1;
        const scorer = pick(team.players, rng);
        emit(match, "goal", `But de ${scorer} (${team.short}) \xB7 ${match.score.home}-${match.score.away}`, out);
      }
      if (rng() < SHOT_RATE) emit(match, "shot", `Tir cadr\xE9 de ${pick(team.players, rng)} (${team.short})`, null);
      if (rng() < YELLOW_RATE) emit(match, "yellow", `Carton jaune pour ${pick(team.players, rng)} (${team.short})`, out);
      if (rng() < RED_RATE) emit(match, "red", `Carton rouge pour ${pick(team.players, rng)} (${team.short})`, out);
    }
  }
  function teamView(club2) {
    return { id: club2.id, name: club2.name, short: club2.short, colors: club2.colors, players: club2.players, rating: club2.rating };
  }
  function createMatch(game2, league, rng, status, kickoffAt) {
    const busy = /* @__PURE__ */ new Set();
    for (const m of game2.matches) {
      if (m.status !== "finished") {
        busy.add(m.home.id);
        busy.add(m.away.id);
      }
    }
    const pool = league.clubs.filter((c) => !busy.has(c.id));
    if (pool.length < 2) return null;
    const home = pick(pool, rng);
    const away = pick(pool.filter((c) => c.id !== home.id), rng);
    game2.seq += 1;
    const match = {
      id: `m${game2.seq}`,
      leagueId: league.id,
      leagueName: league.name,
      home: teamView(home),
      away: teamView(away),
      lam: expectedGoals(home.rating, away.rating),
      status,
      // 'scheduled' | 'live' | 'half' | 'finished'
      kickoffAt,
      minute: 0,
      score: { home: 0, away: 0 },
      events: [],
      odds: {},
      prevOdds: {},
      finishedSeq: null,
      result: null
    };
    match.odds = computeOdds(match);
    match.prevOdds = { ...match.odds };
    return match;
  }
  function refill(game2, now, rng, seed = false) {
    for (const league of LEAGUES) {
      const active = game2.matches.filter((m) => m.leagueId === league.id && m.status !== "finished");
      while (active.length < ACTIVE_PER_LEAGUE) {
        const hasLive = active.some((m) => m.status === "live" || m.status === "half");
        let match;
        if (seed && !hasLive) {
          match = createMatch(game2, league, rng, "live", now - randInt(rng, 1, 70) * MINUTE_MS);
        } else if (hasLive) {
          match = createMatch(game2, league, rng, "scheduled", now + randInt(rng, PREMATCH_MIN, PREMATCH_MAX) * MINUTE_MS);
        } else {
          match = createMatch(game2, league, rng, "scheduled", now);
        }
        if (!match) break;
        game2.matches.push(match);
        active.push(match);
      }
    }
  }
  function seedMatchday(game2, now = Date.now(), rng = Math.random) {
    refill(game2, now, rng, true);
  }
  function trimFinished(game2) {
    const finished = game2.matches.filter((m) => m.status === "finished").sort((a, b) => a.finishedSeq - b.finishedSeq);
    const drop = new Set(finished.slice(0, Math.max(0, finished.length - KEEP_FINISHED)).map((m) => m.id));
    for (let i = game2.matches.length - 1; i >= 0; i--) {
      if (drop.has(game2.matches[i].id)) game2.matches.splice(i, 1);
    }
  }
  function tick(game2, now = Date.now(), rng = Math.random) {
    const events = [];
    const finished = [];
    for (const m of game2.matches) {
      if (m.status === "finished") continue;
      if (m.status === "scheduled") {
        if (now < m.kickoffAt) continue;
        m.status = "live";
        emit(m, "kickoff", "Coup d'envoi", events);
      }
      const elapsed = Math.floor((now - m.kickoffAt) / MINUTE_MS);
      const target = gameMinuteAt(elapsed);
      while (m.minute < target) {
        m.minute += 1;
        simulateMinute(m, rng, events);
        if (m.minute === HALF_TIME_AT) emit(m, "half", "Mi-temps", events);
        if (m.minute === HALF_TIME_AT + 1) emit(m, "kickoff2", "Reprise du jeu", events);
      }
      if (m.minute >= MATCH_LENGTH) {
        m.status = "finished";
        m.finishedSeq = ++game2.seq;
        m.result = { home: m.score.home, away: m.score.away };
        emit(m, "end", `Fin du match \xB7 ${m.score.home}-${m.score.away}`, events);
        finished.push(m);
      } else {
        const inBreak = elapsed >= HALF_TIME_AT && elapsed < HALF_TIME_AT + BREAK_MINUTES;
        m.status = inBreak ? "half" : "live";
      }
    }
    for (const m of game2.matches) {
      if (m.status !== "finished") {
        m.prevOdds = m.odds;
        m.odds = computeOdds(m);
      }
    }
    refill(game2, now, rng);
    trimFinished(game2);
    return { events, finished };
  }

  // js/core/betting.js
  var STARTING_BALANCE = 1e3;
  var MAX_LEGS = 8;
  var MAX_COMBO_ODDS = 500;
  var MAX_STAKE = 1e4;
  var BetError = class extends Error {
  };
  function createWallet(balance = STARTING_BALANCE) {
    return { balance, bets: [], seq: 0 };
  }
  function placeBet(wallet2, matches, legsInput, stakeInput, now = Date.now()) {
    const stake = Number(stakeInput);
    if (!Number.isInteger(stake) || stake < 1) throw new BetError("La mise doit \xEAtre un nombre entier positif.");
    if (stake > MAX_STAKE) throw new BetError(`Mise maximale : ${MAX_STAKE} \u20AC.`);
    if (stake > wallet2.balance) throw new BetError("Solde insuffisant.");
    if (!legsInput.length) throw new BetError("Ajoute au moins une cote au ticket.");
    if (legsInput.length > MAX_LEGS) throw new BetError(`Un combin\xE9 ne peut pas d\xE9passer ${MAX_LEGS} matchs.`);
    const seen = /* @__PURE__ */ new Set();
    const legs = legsInput.map(({ matchId, selection }) => {
      const sel = SELECTIONS[selection];
      if (!sel) throw new BetError("S\xE9lection inconnue.");
      if (seen.has(matchId)) throw new BetError("Un seul choix par match dans un combin\xE9.");
      seen.add(matchId);
      const match = matches.find((m) => m.id === matchId);
      if (!match || match.status === "finished") throw new BetError("Ce match n'accepte plus de paris.");
      const odds2 = match.odds[selection];
      if (!(odds2 >= 1)) throw new BetError("Cote indisponible.");
      return {
        matchId,
        selection,
        odds: odds2,
        matchLabel: `${match.home.name} \u2013 ${match.away.name}`,
        selectionLabel: `${sel.market} : ${sel.label}`,
        result: null
      };
    });
    const odds = legs.length === 1 ? legs[0].odds : round2(legs.reduce((p, l) => p * l.odds, 1));
    if (odds > MAX_COMBO_ODDS) throw new BetError(`Cote combin\xE9e trop \xE9lev\xE9e (maximum ${MAX_COMBO_ODDS}).`);
    wallet2.seq += 1;
    wallet2.balance = round2(wallet2.balance - stake);
    const bet = {
      id: `b${wallet2.seq}`,
      type: legs.length > 1 ? "combo" : "single",
      legs,
      stake,
      odds,
      potential: round2(stake * odds),
      status: "open",
      placedAt: now,
      settledAt: null,
      payout: 0
    };
    wallet2.bets.unshift(bet);
    return bet;
  }
  function settleFinishedMatch(wallet2, match, now = Date.now()) {
    const closed = [];
    for (const bet of wallet2.bets) {
      if (bet.status !== "open") continue;
      let touched = false;
      for (const leg of bet.legs) {
        if (leg.matchId !== match.id || leg.result !== null) continue;
        leg.result = settleSelection(leg.selection, match.score.home, match.score.away) ? "won" : "lost";
        touched = true;
      }
      if (!touched) continue;
      if (bet.legs.some((l) => l.result === "lost")) {
        bet.status = "lost";
        bet.settledAt = now;
        closed.push(bet);
      } else if (bet.legs.every((l) => l.result === "won")) {
        bet.status = "won";
        bet.payout = bet.potential;
        bet.settledAt = now;
        wallet2.balance = round2(wallet2.balance + bet.payout);
        closed.push(bet);
      }
    }
    return closed;
  }
  function refundMissing(wallet2, matches, now = Date.now()) {
    const ids = new Set(matches.map((m) => m.id));
    const refunded = [];
    for (const bet of wallet2.bets) {
      if (bet.status !== "open") continue;
      if (bet.legs.some((l) => l.result === null && !ids.has(l.matchId))) {
        bet.status = "void";
        bet.payout = bet.stake;
        bet.settledAt = now;
        wallet2.balance = round2(wallet2.balance + bet.stake);
        refunded.push(bet);
      }
    }
    return refunded;
  }
  function summarize(wallet2) {
    let settledStake = 0;
    let returned = 0;
    let won = 0;
    let lost = 0;
    let open = 0;
    for (const bet of wallet2.bets) {
      if (bet.status === "open") {
        open += 1;
        continue;
      }
      if (bet.status === "void") continue;
      settledStake += bet.stake;
      if (bet.status === "won") {
        won += 1;
        returned += bet.payout;
      } else {
        lost += 1;
      }
    }
    return {
      open,
      won,
      lost,
      profit: round2(returned - settledStake),
      settledStake: round2(settledStake),
      returned: round2(returned),
      winRate: won + lost ? Math.round(100 * won / (won + lost)) : 0
    };
  }

  // js/core/crest.js
  var isLight = (hex) => {
    const h = hex.replace("#", "");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b > 170;
  };
  function crestSvg(team, size = 26) {
    const [c1, c2] = team.colors;
    const label = team.short.slice(0, 3).toUpperCase();
    const ink = isLight(c1) ? "#111111" : "#FFFFFF";
    const fontSize = label.length > 2 ? 15 : 19;
    return `<svg class="crest-svg" viewBox="0 0 48 48" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="${c1}" stroke="${c2}" stroke-width="3"/><circle cx="24" cy="24" r="17.5" fill="none" stroke="${ink}" stroke-opacity="0.22" stroke-width="1"/><text x="24" y="29" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${fontSize}" fill="${ink}">${label}</text></svg>`;
  }

  // js/core/store.js
  var KEY = "betlive:v1";
  function saveGame(storage, data) {
    storage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
  }
  function loadGame(storage) {
    try {
      const raw = storage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!Array.isArray(data.matches) || !data.wallet || !Array.isArray(data.wallet.bets)) return null;
      return data;
    } catch {
      return null;
    }
  }
  function clearGame(storage) {
    storage.removeItem(KEY);
  }

  // js/app.js
  function crestEl(team, size) {
    const wrap = el("span", "crest");
    wrap.style.width = `${size}px`;
    wrap.style.height = `${size}px`;
    const img = new Image(size, size);
    img.alt = "";
    img.className = "crest-img";
    img.decoding = "async";
    img.onerror = () => {
      wrap.innerHTML = crestSvg(team, size);
    };
    img.src = `logos/${team.id}.png?v=2`;
    wrap.append(img);
    return wrap;
  }
  var TICK_MS = 1e3;
  var MAX_SLIP_LEGS = 12;
  var FEED_MAX = 60;
  var SAVE_EVERY = 5;
  var $ = (sel, root = document) => root.querySelector(sel);
  var fmt = (n) => Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  var eur = (n) => `${fmt(n)} \u20AC`;
  var clock = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
  var keyOf = (matchId, selection) => `${matchId}|${selection}`;
  var idNum = (m) => parseInt(m.id.slice(1), 10);
  var isLive = (m) => m.status === "live" || m.status === "half";
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== void 0) node.textContent = text;
    return node;
  }
  var game;
  var wallet;
  var tickCount = 0;
  var filter = "ALL";
  var detailMatchId = null;
  var slip = { mode: "single", legs: [], stakes: {}, comboStake: "" };
  var cards = /* @__PURE__ */ new Map();
  function persist() {
    try {
      saveGame(localStorage, { matches: game.matches, seq: game.seq, wallet });
    } catch {
    }
  }
  function findMatch(id) {
    return game.matches.find((m) => m.id === id);
  }
  function legOdds(leg) {
    const m = findMatch(leg.matchId);
    return m ? m.odds[leg.selection] : 0;
  }
  function loop() {
    const now = Date.now();
    applyResult(tick(game, now), false);
    syncCards(now);
    updateSlipOdds();
    if (detailMatchId) renderDetail();
    tickCount += 1;
    if (tickCount % SAVE_EVERY === 0) persist();
    setTimeout(loop, TICK_MS);
  }
  function applyResult(res, silent) {
    if (!silent) for (const ev of res.events) addFeed(ev);
    if (res.finished.length) {
      for (const m of res.finished) {
        for (const bet of settleFinishedMatch(wallet, m)) {
          if (silent) continue;
          if (bet.status === "won") toast("success", `Pari gagnant ! +${eur(bet.payout)}`);
          else toast("error", `Pari perdu (${eur(bet.stake)})`);
        }
      }
      renderBets();
      renderResults();
      updateBalance();
      persist();
    }
    const active = new Set(game.matches.filter((m) => m.status !== "finished").map((m) => m.id));
    const before = slip.legs.length;
    slip.legs = slip.legs.filter((l) => active.has(l.matchId));
    if (slip.legs.length !== before) {
      renderSlip();
      syncSelectedMarks();
    }
  }
  function addFeed(ev) {
    const list = $("#feed");
    const li = el("li", `ev ev-${ev.type}`);
    li.append(el("span", "ev-min", `${ev.minute}'`), el("span", "ev-match", ev.label), el("span", "ev-text", ev.text));
    list.prepend(li);
    while (list.children.length > FEED_MAX) list.lastElementChild.remove();
  }
  function seedFeed() {
    const events = game.matches.filter(isLive).flatMap((m) => m.events.filter((e) => e.type !== "shot")).sort((a, b) => a.minute - b.minute).slice(-15);
    for (const ev of events) addFeed(ev);
  }
  var navRefs = /* @__PURE__ */ new Map();
  function navItem(id, label) {
    const btn = el("button", "nav-item");
    btn.type = "button";
    btn.dataset.league = id;
    const live = el("span", "ld");
    const name = el("span", "nm", label);
    const count = el("span", "n", "0");
    btn.append(live, name, count);
    btn.addEventListener("click", () => setFilter(id));
    navRefs.set(id, { btn, count, live });
    return btn;
  }
  function renderLeagueNav() {
    const nav = $("#leagues");
    nav.replaceChildren(navItem("ALL", "Tous les matchs"));
    for (const league of LEAGUES) nav.append(navItem(league.id, league.name));
  }
  function setFilter(id) {
    filter = id;
    for (const r of cards.values()) r.el.remove();
    cards.clear();
    for (const id2 of [...groupElems.keys()]) removeGroup(id2);
    syncCards(Date.now());
  }
  function updateNavCounts() {
    const active = game.matches.filter((m) => m.status !== "finished");
    const update = (id, list) => {
      const ref = navRefs.get(id);
      if (!ref) return;
      ref.count.textContent = String(list.length);
      ref.live.textContent = list.some(isLive) ? "\u2022" : "";
      ref.btn.classList.toggle("active", filter === id);
    };
    update("ALL", active);
    for (const league of LEAGUES) update(league.id, active.filter((m) => m.leagueId === league.id));
  }
  function flash(node, dir) {
    node.classList.remove("up", "down");
    void node.offsetWidth;
    node.classList.add(dir);
  }
  function bumpScore(node, value) {
    node.textContent = String(value);
    node.classList.remove("bump");
    void node.offsetWidth;
    node.classList.add("bump");
    setTimeout(() => node.classList.remove("bump"), 1e3);
  }
  function statusFor(m, now) {
    if (m.status === "live") return { text: `${m.minute}'`, cls: "status live", sub: "" };
    if (m.status === "half") return { text: "MI-TEMPS", cls: "status half", sub: "" };
    const mins = Math.max(1, Math.ceil((m.kickoffAt - now) / MINUTE_MS));
    return { text: clock.format(new Date(m.kickoffAt)), cls: "status upcoming", sub: `dans ${mins} min` };
  }
  function createCard(m) {
    const root = el("div", "row");
    root.dataset.id = m.id;
    const time = el("div", "row-time");
    const status = el("span", "status");
    time.append(status, el("span", "row-league", m.leagueName));
    const teams = el("div", "row-teams");
    const line = (team, cls) => {
      const wrap = el("div", `rteam-line ${cls}`);
      const crest = crestEl(team, 26);
      const score = el("span", "rscore", "");
      wrap.append(crest, el("span", "tname", team.name), score);
      teams.append(wrap);
      return score;
    };
    const sh = line(m.home, "home");
    const sa = line(m.away, "away");
    const odds = {};
    const buttons = [];
    for (const key of ["1", "X", "2"]) {
      const b = el("button", "odd");
      b.type = "button";
      b.dataset.key = key;
      b.title = `${SELECTIONS[key].label}`;
      const ov = el("span", "ov", "\u2013");
      b.append(el("span", "ol", SELECTIONS[key].short), ov);
      b.addEventListener("click", () => toggleSelection(m.id, key));
      odds[key] = { btn: b, ov, shown: void 0 };
      buttons.push(b);
    }
    const more = el("button", "row-more", "+ march\xE9s");
    more.type = "button";
    more.addEventListener("click", () => openDetail(m.id));
    root.append(time, teams, ...buttons, more);
    return { el: root, status, sh, sa, odds };
  }
  function updateCard(r, m, now) {
    const st = statusFor(m, now);
    r.status.textContent = st.text;
    r.status.className = st.cls;
    const showScore = m.status !== "scheduled";
    for (const [node, value] of [[r.sh, m.score.home], [r.sa, m.score.away]]) {
      if (!showScore) {
        if (node.textContent !== "") node.textContent = "";
      } else if (node.textContent !== String(value)) {
        bumpScore(node, value);
      }
    }
    for (const key of Object.keys(r.odds)) {
      const o = r.odds[key];
      const v = m.odds[key];
      if (v === void 0) continue;
      if (o.shown !== void 0 && v !== o.shown) flash(o.btn, v > o.shown ? "up" : "down");
      o.shown = v;
      o.ov.textContent = v.toFixed(2);
      const picked = slip.legs.some((l) => l.matchId === m.id && l.selection === key);
      o.btn.classList.toggle("selected", picked);
      o.btn.setAttribute("aria-pressed", String(picked));
    }
  }
  var groupElems = /* @__PURE__ */ new Map();
  function ensureGroup(league) {
    let g = groupElems.get(league.id);
    if (!g) {
      const root = el("div", "group");
      const head = el("div", "group-head");
      head.append(el("span", "", league.name), el("span", "country", league.country));
      const list = el("div", "rows");
      root.append(head, list);
      g = { root, list };
      groupElems.set(league.id, g);
      const idx = LEAGUES.findIndex((l) => l.id === league.id);
      const after = LEAGUES.slice(idx + 1).map((l) => groupElems.get(l.id)).find(Boolean);
      $("#upcomingList").insertBefore(root, after ? after.root : null);
    }
    return g;
  }
  function removeGroup(id) {
    const g = groupElems.get(id);
    if (g) {
      g.root.remove();
      groupElems.delete(id);
    }
  }
  function placeInList(list, container, now) {
    list.forEach((m, i) => {
      let r = cards.get(m.id);
      if (!r) {
        r = createCard(m);
        cards.set(m.id, r);
      }
      updateCard(r, m, now);
      if (container.children[i] !== r.el) container.insertBefore(r.el, container.children[i] || null);
    });
  }
  function syncCards(now) {
    const visible = game.matches.filter((m) => m.status !== "finished" && (filter === "ALL" || m.leagueId === filter));
    const live = visible.filter(isLive).sort((a, b) => idNum(a) - idNum(b));
    const home = document.body.dataset.view === "home";
    const liveShown = home ? live.slice(0, 6) : live;
    const upcoming = home ? [] : visible.filter((m) => !isLive(m));
    const wanted = new Set([...liveShown, ...upcoming].map((m) => m.id));
    for (const [id, r] of cards) {
      if (!wanted.has(id)) {
        r.el.remove();
        cards.delete(id);
      }
    }
    placeInList(liveShown, $("#liveList"), now);
    const withUpcoming = /* @__PURE__ */ new Set();
    for (const league of LEAGUES) {
      const list = upcoming.filter((m) => m.leagueId === league.id).sort((a, b) => a.kickoffAt - b.kickoffAt || idNum(a) - idNum(b));
      if (!list.length) {
        removeGroup(league.id);
        continue;
      }
      withUpcoming.add(league.id);
      placeInList(list, ensureGroup(league).list, now);
    }
    for (const id of [...groupElems.keys()]) if (!withUpcoming.has(id)) removeGroup(id);
    $("#secLive").hidden = liveShown.length === 0;
    $("#secUpcoming").hidden = upcoming.length === 0;
    $("#liveCount").textContent = String(live.length);
    $("#heroLive").textContent = String(live.length);
    $("#emptyMatches").hidden = visible.length > 0;
    updateNavCounts();
  }
  function syncSelectedMarks() {
    for (const [id, r] of cards) {
      for (const key of Object.keys(r.odds)) {
        const picked = slip.legs.some((l) => l.matchId === id && l.selection === key);
        r.odds[key].btn.classList.toggle("selected", picked);
        r.odds[key].btn.setAttribute("aria-pressed", String(picked));
      }
    }
  }
  function openDetail(matchId) {
    detailMatchId = matchId;
    renderDetail();
    $("#detail").showModal();
  }
  function renderDetail() {
    const m = findMatch(detailMatchId);
    const dialog = $("#detail");
    if (!m) {
      detailMatchId = null;
      if (dialog.open) dialog.close();
      return;
    }
    const body = $("#detailBody");
    body.replaceChildren();
    const st = statusFor(m, Date.now());
    body.append(el("div", "d-league", m.leagueName));
    const head = el("div", "d-head");
    const h = el("div", "d-team");
    const hc = crestEl(m.home, 64);
    h.append(hc, el("span", "d-name", m.home.name));
    const a = el("div", "d-team");
    const ac = crestEl(m.away, 64);
    a.append(el("span", "d-name", m.away.name), ac);
    const sc = el("div", "d-score");
    sc.append(el("span", "", String(m.score.home)), el("span", "sep", "\u2013"), el("span", "", String(m.score.away)));
    head.append(h, sc, a);
    const statusLine = el("div", "d-status");
    statusLine.append(el("span", st.cls, st.text));
    if (st.sub) statusLine.append(el("span", "muted", st.sub));
    body.append(head, statusLine);
    if (m.status !== "finished") {
      const odds = el("div", "d-odds");
      for (const row of MARKET_ROWS) {
        const line = el("div", "d-row");
        line.append(el("span", "ml", row.name));
        const btns = el("div", "btns");
        for (const key of row.keys) {
          const b = el("button", "odd" + (slip.legs.some((l) => l.matchId === m.id && l.selection === key) ? " selected" : ""));
          b.type = "button";
          b.append(el("span", "ol", SELECTIONS[key].short), el("span", "ov", m.odds[key].toFixed(2)));
          b.addEventListener("click", () => toggleSelection(m.id, key));
          btns.append(b);
        }
        line.append(btns);
        odds.append(line);
      }
      body.append(odds);
    }
    body.append(el("h3", "d-sub", "Chronologie"));
    const list = el("ol", "d-timeline");
    const events = m.events.filter((e) => e.type !== "shot").slice().reverse();
    if (!events.length) list.append(el("li", "muted", "Pas encore d\u2019\xE9v\xE9nement."));
    for (const ev of events) {
      const li = el("li", `ev ev-${ev.type}`);
      li.append(el("span", "ev-min", `${ev.minute}'`), el("span", "ev-text", ev.text));
      list.append(li);
    }
    body.append(list);
    if (!dialog.open) dialog.showModal();
  }
  function toggleSelection(matchId, selection) {
    const m = findMatch(matchId);
    if (!m || m.status === "finished") return;
    const idx = slip.legs.findIndex((l) => l.matchId === matchId && l.selection === selection);
    if (idx >= 0) {
      slip.legs.splice(idx, 1);
    } else {
      if (slip.mode === "combo") {
        const sameMatch = slip.legs.findIndex((l) => l.matchId === matchId);
        if (sameMatch >= 0) {
          slip.legs.splice(sameMatch, 1);
          toast("info", "Un seul choix par match dans un combin\xE9 : le choix pr\xE9c\xE9dent a \xE9t\xE9 remplac\xE9.");
        }
        if (slip.legs.length >= MAX_LEGS) {
          toast("error", `Un combin\xE9 ne peut pas d\xE9passer ${MAX_LEGS} matchs.`);
          return;
        }
      } else if (slip.legs.length >= MAX_SLIP_LEGS) {
        toast("error", `Maximum ${MAX_SLIP_LEGS} s\xE9lections dans le ticket.`);
        return;
      }
      slip.legs.push({ matchId, selection });
    }
    renderSlip();
    syncSelectedMarks();
    if (detailMatchId) renderDetail();
  }
  function removeLeg(matchId, selection) {
    slip.legs = slip.legs.filter((l) => !(l.matchId === matchId && l.selection === selection));
    delete slip.stakes[keyOf(matchId, selection)];
    renderSlip();
    syncSelectedMarks();
  }
  function setMode(mode) {
    slip.mode = mode;
    if (mode === "combo") {
      const seen = /* @__PURE__ */ new Set();
      slip.legs = slip.legs.reverse().filter((l) => {
        if (seen.has(l.matchId)) return false;
        seen.add(l.matchId);
        return true;
      }).reverse();
      if (slip.legs.length > MAX_LEGS) slip.legs = slip.legs.slice(-MAX_LEGS);
    }
    $("#modeSingle").classList.toggle("active", mode === "single");
    $("#modeCombo").classList.toggle("active", mode === "combo");
    $("#modeSingle").setAttribute("aria-pressed", String(mode === "single"));
    $("#modeCombo").setAttribute("aria-pressed", String(mode === "combo"));
    $("#comboBox").hidden = mode !== "combo";
    renderSlip();
    syncSelectedMarks();
  }
  function renderSlip() {
    var _a;
    const fab = document.getElementById("fabCount");
    if (fab) fab.textContent = String(slip.legs.length);
    const box = $("#legs");
    box.replaceChildren();
    if (!slip.legs.length) {
      box.append(el("p", "muted", "Clique sur une cote pour l\u2019ajouter au ticket."));
    }
    for (const leg of slip.legs) {
      const m = findMatch(leg.matchId);
      if (!m) continue;
      const sel = SELECTIONS[leg.selection];
      const k = keyOf(leg.matchId, leg.selection);
      const row = el("div", "leg");
      row.dataset.match = leg.matchId;
      row.dataset.key = leg.selection;
      const top = el("div", "leg-top");
      const text = el("div");
      text.append(el("div", "leg-match", `${m.home.name} \u2013 ${m.away.name}`), el("div", "leg-sel", `${sel.market} \xB7 ${sel.label}`));
      const right = el("div", "leg-right");
      right.append(el("span", "lo", m.odds[leg.selection].toFixed(2)));
      const remove = el("button", "x", "\xD7");
      remove.type = "button";
      remove.setAttribute("aria-label", "Retirer du ticket");
      remove.addEventListener("click", () => removeLeg(leg.matchId, leg.selection));
      right.append(remove);
      top.append(text, right);
      row.append(top);
      if (slip.mode === "single") {
        const input = el("input", "leg-stake");
        input.type = "number";
        input.min = "1";
        input.step = "1";
        input.inputMode = "numeric";
        input.placeholder = "Mise";
        input.value = (_a = slip.stakes[k]) != null ? _a : "";
        input.addEventListener("input", () => {
          slip.stakes[k] = input.value;
          updateTotals();
        });
        row.append(input);
      }
      box.append(row);
    }
    $("#comboStake").value = slip.comboStake;
    updateTotals();
  }
  function updateSlipOdds() {
    for (const row of $("#legs").querySelectorAll(".leg")) {
      const m = findMatch(row.dataset.match);
      if (!m) continue;
      const lo = row.querySelector(".lo");
      const v = m.odds[row.dataset.key];
      if (v === void 0) continue;
      const text = v.toFixed(2);
      if (lo.textContent !== text) {
        if (lo.dataset.v) flash(lo, Number(text) > Number(lo.dataset.v) ? "up" : "down");
        lo.textContent = text;
        lo.dataset.v = text;
      }
    }
    updateTotals();
  }
  function updateTotals() {
    const combo = slip.mode === "combo";
    let stake = 0;
    let potential = 0;
    let oddsText = "\u2014";
    let hint = "";
    let blocked = false;
    if (combo) {
      stake = Number(slip.comboStake) || 0;
      const product = round2(slip.legs.reduce((p, l) => p * legOdds(l), 1));
      if (slip.legs.length) oddsText = product.toFixed(2);
      potential = round2(stake * product);
      if (slip.legs.length && slip.legs.length < 2) hint = "Ajoute au moins 2 matchs pour un combin\xE9.";
      if (product > MAX_COMBO_ODDS) {
        hint = `Cote combin\xE9e trop \xE9lev\xE9e (max ${MAX_COMBO_ODDS}).`;
        blocked = true;
      }
      if (slip.legs.length < 2) blocked = true;
    } else {
      for (const leg of slip.legs) {
        const s = Number(slip.stakes[keyOf(leg.matchId, leg.selection)]) || 0;
        stake += s;
        potential += s * legOdds(leg);
      }
      potential = round2(potential);
      if (slip.legs.length === 1) oddsText = legOdds(slip.legs[0]).toFixed(2);
    }
    if (stake > wallet.balance) {
      hint = "Solde insuffisant pour cette mise.";
      blocked = true;
    } else if (stake > MAX_STAKE) {
      hint = `Mise maximale : ${eur(MAX_STAKE)}.`;
      blocked = true;
    }
    $("#totalStake").textContent = eur(stake);
    $("#totalOdds").textContent = oddsText;
    $("#totalPotential").textContent = eur(potential);
    $("#slipHint").textContent = hint;
    const btn = $("#placeBtn");
    btn.disabled = !slip.legs.length || stake <= 0 || blocked;
    btn.textContent = stake > 0 ? `Parier ${eur(stake)}` : "Parier";
  }
  function placeAll() {
    const now = Date.now();
    try {
      if (slip.mode === "combo") {
        const bet = placeBet(wallet, game.matches, slip.legs, slip.comboStake, now);
        toast("success", `Combin\xE9 plac\xE9 \xB7 cote ${bet.odds.toFixed(2)} \xB7 gain possible ${eur(bet.potential)}`);
        slip.legs = [];
        slip.comboStake = "";
      } else {
        let placed = 0;
        const pending = [];
        for (const leg of slip.legs) {
          const k = keyOf(leg.matchId, leg.selection);
          try {
            placeBet(wallet, game.matches, [leg], slip.stakes[k], now);
            placed += 1;
            delete slip.stakes[k];
          } catch (err) {
            if (!(err instanceof BetError)) throw err;
            toast("error", err.message);
            pending.push(leg);
          }
        }
        slip.legs = pending;
        if (placed) toast("success", `${placed} pari${placed > 1 ? "s" : ""} plac\xE9${placed > 1 ? "s" : ""}`);
      }
    } catch (err) {
      if (err instanceof BetError) toast("error", err.message);
      else throw err;
    }
    persist();
    renderSlip();
    syncSelectedMarks();
    renderBets();
    updateBalance();
  }
  function applyQuickStake(value) {
    if (slip.mode === "combo") {
      slip.comboStake = String(value);
    } else {
      for (const leg of slip.legs) slip.stakes[keyOf(leg.matchId, leg.selection)] = String(value);
    }
    renderSlip();
  }
  var STATUS_LABEL = { open: "En cours", won: "Gagn\xE9", lost: "Perdu", void: "Rembours\xE9" };
  function stat(label, value, cls = "") {
    const d = el("div", `stat ${cls}`.trim());
    d.append(el("span", "stat-v", String(value)), el("span", "stat-l", label));
    return d;
  }
  function betCard(bet) {
    var _a;
    const card = el("article", `bet ${bet.status}`);
    const head = el("div", "bet-head");
    head.append(
      el("strong", "", bet.type === "combo" ? `Combin\xE9 \xB7 ${bet.legs.length} matchs` : "Pari simple"),
      el("span", `badge ${bet.status}`, STATUS_LABEL[bet.status])
    );
    card.append(head);
    for (const leg of bet.legs) {
      const mark = leg.result === "won" ? "\u2713" : leg.result === "lost" ? "\u2717" : "\u2022";
      const row = el("div", `bet-leg ${(_a = leg.result) != null ? _a : ""}`.trim());
      row.append(
        el("span", "mark", mark),
        el("span", "bl-text", `${leg.matchLabel} \u2014 ${leg.selectionLabel}`),
        el("span", "bl-odds", leg.odds.toFixed(2))
      );
      card.append(row);
    }
    const foot = el("div", "bet-foot");
    const tail = bet.status === "won" ? `Gain : ${eur(bet.payout)}` : bet.status === "open" ? `Gain possible : ${eur(bet.potential)}` : bet.status === "void" ? "Mise rembours\xE9e" : "Mise perdue";
    foot.append(el("span", "", `Mise ${eur(bet.stake)} \xB7 Cote ${bet.odds.toFixed(2)}`), el("span", "", tail));
    card.append(foot);
    return card;
  }
  function renderBets() {
    const s = summarize(wallet);
    $("#openCount").textContent = s.open ? String(s.open) : "";
    $("#stats").replaceChildren(
      stat("Paris en cours", s.open),
      stat("Gagn\xE9s / perdus", `${s.won} / ${s.lost}`),
      stat("Taux de r\xE9ussite", `${s.winRate}%`),
      stat("B\xE9n\xE9fice net", `${s.profit >= 0 ? "+" : ""}${eur(s.profit)}`, s.profit >= 0 ? "pos" : "neg")
    );
    const list = $("#betsList");
    list.replaceChildren();
    if (!wallet.bets.length) {
      list.append(el("p", "muted", "Aucun pari pour le moment. Choisis une cote dans la liste des matchs."));
    }
    for (const bet of wallet.bets.slice(0, 100)) list.append(betCard(bet));
  }
  function renderResults() {
    const list = $("#resultsList");
    list.replaceChildren();
    const done = game.matches.filter((m) => m.status === "finished").sort((a, b) => b.finishedSeq - a.finishedSeq);
    if (!done.length) list.append(el("p", "muted", "Aucun match termin\xE9 pour le moment."));
    for (const m of done) {
      const row = el("div", "result-row");
      row.append(
        el("span", "league-tag", m.leagueName),
        el("span", "rteam home", m.home.name),
        el("span", "rscore", `${m.score.home} \u2013 ${m.score.away}`),
        el("span", "rteam away", m.away.name)
      );
      list.append(row);
    }
  }
  function setTab(name) {
    document.body.dataset.view = name;
    document.querySelectorAll(".tab").forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
    $("#view-matches").hidden = name !== "matches" && name !== "home";
    $("#view-bets").hidden = name !== "bets";
    syncCards(Date.now());
  }
  function updateBalance() {
    const node = $("#balance");
    const text = fmt(wallet.balance);
    if (node.textContent !== text) {
      node.textContent = text;
      const wrap = $(".wallet");
      wrap.classList.add("bump");
      setTimeout(() => wrap.classList.remove("bump"), 600);
    }
  }
  function toast(type, message) {
    const node = el("div", `toast ${type}`, message);
    $("#toasts").append(node);
    setTimeout(() => node.classList.add("out"), 3200);
    setTimeout(() => node.remove(), 3700);
  }
  function bindStatic() {
    document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));
    $("#heroAll").addEventListener("click", () => setTab("matches"));
    const setTicket = (open) => {
      document.body.classList.toggle("ticket-open", open);
      $("#ticketFab").setAttribute("aria-expanded", String(open));
    };
    $("#ticketFab").addEventListener("click", () => setTicket(!document.body.classList.contains("ticket-open")));
    $("#ticketClose").addEventListener("click", () => setTicket(false));
    $("#modeSingle").addEventListener("click", () => setMode("single"));
    $("#modeCombo").addEventListener("click", () => setMode("combo"));
    $("#comboStake").addEventListener("input", (e) => {
      slip.comboStake = e.target.value;
      updateTotals();
    });
    document.querySelectorAll(".chip-stake").forEach((b) => {
      b.addEventListener("click", () => applyQuickStake(Number(b.dataset.stake)));
    });
    $("#placeBtn").addEventListener("click", placeAll);
    $("#detailClose").addEventListener("click", () => $("#detail").close());
    $("#detail").addEventListener("close", () => {
      detailMatchId = null;
    });
    $("#resetBtn").addEventListener("click", () => {
      if (!confirm("R\xE9initialiser le solde (1 000 \u20AC) et tous les paris ?")) return;
      clearGame(localStorage);
      location.reload();
    });
  }
  function startFresh(now) {
    game = createGame();
    wallet = createWallet();
    seedMatchday(game, now, Math.random);
    applyResult(tick(game, now), true);
  }
  function restoreOrStart(now) {
    const saved = loadGame(localStorage);
    if (saved) {
      game = { matches: saved.matches, seq: saved.seq };
      wallet = saved.wallet;
      applyResult(tick(game, now), true);
      refundMissing(wallet, game.matches, now);
    } else {
      startFresh(now);
    }
  }
  function boot() {
    const now = Date.now();
    try {
      restoreOrStart(now);
      for (const m of game.matches) {
        if (!m || !m.home || !m.away || !m.leagueId || !m.odds) throw new Error("match incompatible");
      }
    } catch (err) {
      console.warn("Sauvegarde incompatible, nouvelle partie.", err);
      clearGame(localStorage);
      startFresh(now);
    }
    seedFeed();
    bindStatic();
    renderLeagueNav();
    syncCards(now);
    renderSlip();
    renderBets();
    renderResults();
    updateBalance();
    persist();
    setTimeout(loop, TICK_MS);
  }
  boot();
})();
