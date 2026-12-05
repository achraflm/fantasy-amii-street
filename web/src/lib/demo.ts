// Données de démonstration : les 32 équipes officielles sont réelles,
// les joueurs, matchs, scores et participants sont générés pour montrer l'interface.
// À remplacer par les requêtes Supabase.

import { coachMatchPoints } from "./format";
import type { EventType, Manager, Match, MatchEvent, Notice, Phase, Player, Position, ScoringKey, Squad, Team } from "./types";

/** Barème par défaut, identique à la migration 0013 (FPL adaptée : gardien et joueur de champ, matchs de 30 min). */
export const SCORING: Record<ScoringKey, number> = {
  participation: 2,
  sub_appearance: 1,
  goal: 5,
  goal_gk: 10,
  assist: 3,
  clean_sheet: 4,
  clean_sheet_player: 1,
  saves_3: 1,
  penalty_save: 5,
  defensive_contribution: 2,
  bonus_3: 3,
  bonus_2: 2,
  bonus_1: 1,
  penalty_miss: -2,
  goals_conceded_2: -1,
  yellow_card: -1,
  red_card: -3,
  own_goal: -2,
  coach_points: 0,
};

/** Points d'une action pour un poste : la règle « <action>_<poste> » l'emporte, comme le trigger on_match_event. */
export function rulePoints(scoring: Partial<Record<ScoringKey, number>>, type: EventType, position: Position): number {
  const specific = scoring[`${type}_${position.toLowerCase()}` as ScoringKey];
  return specific ?? scoring[type] ?? 0;
}

export const BUDGET = 35;
export const MATCH_MINUTES = 30;

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// [nom, sigle, couleur principale, couleur secondaire]
// Les 32 équipes officielles. Logos dans public/teams/<sigle>.webp (voir scripts/import-team-logos.mjs) ;
// les deux couleurs, choisies d'après chaque logo, habillent les maillots.
const TEAMS: [string, string, string, string][] = [
  ["FC Oxford", "OXF", "#12A84C", "#F28483"],
  ["Mogador 212", "MOG", "#E01515", "#0B0B0B"],
  ["Anassi FC", "ANA", "#141310", "#C9A24A"],
  ["Bajjo FC", "BAJ", "#E8731A", "#141414"],
  ["Eagles", "EGL", "#0B1D3D", "#C9A45C"],
  ["3na Wdir Dhna", "3WD", "#B5272C", "#1E7A46"],
  ["Celtic", "CEL", "#029A48", "#FFFFFF"],
  ["FC Proctor", "PRO", "#132B5E", "#D9DEE8"],
  ["Elite XI", "ELI", "#0B0B0B", "#D81E2C"],
  ["Loci Causa", "LOC", "#5E3B1C", "#E3B04B"],
  ["Ittihad Chlou7", "ITC", "#1B2A4B", "#F6F6F7"],
  ["Athletico 5", "ATH", "#F28C1B", "#2D6CC0"],
  ["FC Wagande", "WAG", "#5A1717", "#0D0B0D"],
  ["Azzuri", "AZZ", "#0171CE", "#FFFFFF"],
  ["Ytoub", "YTB", "#02AFF3", "#071226"],
  ["666", "666", "#AF0C2C", "#1A1A1A"],
  ["Blues FC", "BLU", "#144799", "#19D3C5"],
  ["7M7", "7M7", "#2A5BD0", "#C9D3E6"],
  ["FC Nexus", "NEX", "#FDEA0D", "#141414"],
  ["FC Zwafria", "ZWA", "#B8141A", "#E0A63A"],
  ["Cazadores", "CAZ", "#D9A12C", "#141414"],
  ["Slak FC", "SLK", "#1553C4", "#F4F5F7"],
  ["Lazarus", "LAZ", "#1E1B16", "#C8A24A"],
  ["FC Halazon", "HAL", "#0F2145", "#C9A45C"],
  ["FC Bananito", "BAN", "#FAD009", "#F2671F"],
  ["Khfaf Draf", "KHD", "#F86E05", "#141414"],
  ["FCB", "FCB", "#A50044", "#004D98"],
  ["Fer9a Casawya", "FRC", "#1D6B52", "#C4283C"],
  ["Tazz FC", "TAZ", "#E9B316", "#0E2B53"],
  ["Bnaya", "BNA", "#F9AF0C", "#1E63B0"],
  ["Dfee3 Keroussa", "DFK", "#12303B", "#5EC6D0"],
  ["Lkarwa 07", "LK7", "#6E1518", "#C9B79C"],
];

const FIRST = [
  "Yassine", "Anas", "Mehdi", "Hamza", "Ayoub", "Othmane", "Reda", "Zakaria", "Ismail", "Soufiane",
  "Walid", "Amine", "Bilal", "Younes", "Adam", "Ilyas", "Nabil", "Karim", "Saad", "Tarik",
  "Marouane", "Achraf", "Hicham", "Omar", "Imad", "Badr", "Rayan", "Taha", "Ziad", "Mouad",
];
const LAST = [
  "Bennani", "El Amrani", "Tazi", "Alaoui", "Chraibi", "Berrada", "Lahlou", "Idrissi", "Fassi", "Ouazzani",
  "Benjelloun", "Sebti", "Kettani", "Naciri", "Belhaj", "Zerouali", "Hajji", "Raji", "Mansouri", "Bouzidi",
  "El Fahsi", "Jabri", "Slaoui", "Amzil", "Daoudi", "Ghazali", "Moutaouakil", "Rifi", "Saidi", "Toumi", "Wahbi",
];
const POSITIONS: Position[] = ["GK", "PLAYER", "PLAYER", "PLAYER", "PLAYER", "PLAYER"];

// Effectifs réels issus du formulaire d'inscription (tous initialisés à 5.0M ;
// 1er joueur en GK provisoirement en attendant la liste définitive des gardiens).
const ROSTERS: Record<string, string[]> = {
  OXF: ["Rouijel Mohamed", "Hamza El Faghloumi", "Achraf Lemrani", "Yahia Civil", "Ilyas Bensaid", "5o Achraf"],
  MOG: ["Faris Achaari", "Zakaria Chegdani", "Haytham Jijane", "Rayane Hamdi", "Ahmed El Ouaourti", "Anass Rassine"],
  ANA: ["Alaeddine Abba", "Taha Bahsine", "Ilyas Messouli", "Haytham Laarabi", "Rachid Naciri", "Mouad Jounane"],
  BAJ: ["Saad Eshimi", "Yousfi Fahd", "El Youssoufi Nizar", "Abderrahman Chbabi", "Adama Fall", "Soufiane Ait Rahou"],
  EGL: ["Reda Oukhali", "Mohammed Amine Kacha", "Houssam Anas", "Mohammed Amine Achahbar", "Amine Rais", "Hamza Amzil"],
  "3WD": ["Adam Benazza", "Akram El Mellouki", "Ilyass Berrouki", "Amine Azzabi", "Ilyas", "Salah"],
  CEL: ["Es-Sarrar Salah", "Talal Errafdi", "Ilyas Talbi", "Wadie El Ghazi", "Ayman Zeraf", "Aymane Salihi"],
  PRO: ["Khiat Ayoub", "Ziyad Sakhra", "Amine Rais", "Ghassane Errerhaoui", "Bilal Morchad", "Anas Bakkali"],
  ELI: ["Ilyass Barouki", "Souhail Salmi", "Ismail Sallaou", "Zakaria", "Adam"],
  LOC: ["Atifi Amine", "Abdelhakim Oumast", "Lahcen Ousalem", "Saad Ait Talab", "Abdessamad Ighiour", "Zakaryae Louarti"],
  ITC: ["Zarouali Mohamed", "Ilyas Messouli", "Benaicha Ouassim", "Adam Chahb", "Chouaib Abid", "Ouraho Zakaria"],
  ATH: ["El Bouhlali Soulaimane", "Jabbouri Yahya", "Ayman Fakih", "Chekroun Ilias", "Soufiane Saber-Lih-Allah", "Khondowe Bornface"],
  WAG: ["Walid Rahmouni", "Yassin Dkhissi", "Adam Mansouri", "Yassine Abouricha", "Oussama Dahbi", "Youness El Hanaoui"],
  AZZ: ["Ismail Baziou", "Aymane Mahfoud", "Mehdi El Amrich", "Adam Rjeb", "Ali Azizi", "Cire Elimane Sall"],
  YTB: ["Mohammed Yassine Sabrane", "Taha Benhamadi", "Badr Laklach", "Omar Bouhlal", "Ismail Allouch", "Adam Benaaza"],
  "666": ["Ech-Charyfy Simo", "Mahmoud Ezzouhry", "Bilal Naji", "Mohammed Madroumi", "Mohammed Gorfti", "Reda Bentahila"],
  BLU: ["Marwane Bouihi", "Aymane Laoulidi", "Fahd El Fraygui", "Madany Sy", "Rayane Aaba", "Salah Eddine Elrhaffouli"],
  "7M7": ["Mohammed Aitelhaj", "Hicham Qasid", "Rayan Essadki", "Mouad", "Otham Lchguer", "Talbi"],
  NEX: ["Mohamed El Barae Sbaibi", "Ahmed Oubenaali", "Outhman Es Safryouy", "Hamza Ait El Haj", "Bilal Oihyaoui", "Abdelouadoud Aboulaich"],
  ZWA: ["Rida Benhammi", "Yassir Bahami", "Haitame Jaouragh", "Mohamed Aayouy", "Saad Outaleb"],
  CAZ: ["Aymen Jakani", "Marouane Kasimi", "Alae Raji", "Sohaib Sougrati", "Mehdi Saine", "Yahya Sarsour"],
  SLK: ["Houcine Lasri", "Hmadate Aymane", "Ouazzani Idriss", "Anas Benyachou", "Le Mouadden Yassi", "El Loubab Abdelhamid"],
  LAZ: ["Souhail Salhi", "Aymane Bouazza", "Adam Zegwagh", "Youssef Bahmane", "Ayoub Andam", "Mouad Mansoury"],
  HAL: ["Barir Ali", "Ouays Daoud", "Diae Eddine Houari", "Nassim Daggou", "Roméo Somda", "Ahmed Hmidani"],
  BAN: ["Alaoui Belrhiti Younes", "Alaoui Belrhiti Othman", "Saad Mnina", "Mehdi El Amrich", "Ziad", "Mohamed"],
  KHD: ["Adam Boulmane", "Marouane Assouab", "Omar Skhairi", "Yahya Mahdar", "Mohamed Yasser Dib", "Walid El Khaldi"],
  FCB: ["Chafai Hamza", "Mohamed Amine Belasri", "Youssef Laaroussi", "Mohamed Madroumi", "Mohamed Benazza"],
  FRC: ["Zarouali Mohamed", "Abid Chouaib", "Nacer El Hachimi", "Taoufiq Bouaalam", "Farid Monstassir", "Ramidi Khalid"],
  TAZ: ["El Kharchi Sohayb", "Ali Hanchaoui", "Yahya Mrigua", "Souhail Ismaili", "Ayman Rhayete", "Marwane Kabiri"],
};

// Entraîneurs réels issus du formulaire d'inscription (prix initial 0.0M).
const COACHES: Record<string, string> = {
  OXF: "Si Brahim",
  MOG: "Othmane Kricha",
  ANA: "Omar Nadif",
  BAJ: "Ziyad Laalami",
  EGL: "Hamza Fakhech",
  "3WD": "Lhassan Oubihi",
  CEL: "Talal Errafdi",
  PRO: "Mehdi Elamriche",
  ELI: "Walid Saif",
  LOC: "Amine Ouaghni",
  ITC: "Khadiri Yasser",
  ATH: "Zayd El Ghayati",
  WAG: "Mohamed Bakkali",
  AZZ: "Ismail Baziou",
  YTB: "Taha Hoummadi",
  "666": "Hamza",
  BLU: "Salah Meftah",
  "7M7": "Mohammed Aitelhaj",
  NEX: "Youssef Hajja",
  ZWA: "Yassine El Kanouni",
  CAZ: "Mohammed El Housni",
  SLK: "Ayman El Alami",
  LAZ: "Yassine Ainoukrane",
  HAL: "Mohamed Amine Sadgal",
  BAN: "Ismail El Achabi",
  KHD: "Ahmed Tourkzi",
  FCB: "Chafai Hamza",
  FRC: "Chahb Adam",
  TAZ: "Rida Ait Madi",
};

/** Générateur pseudo-aléatoire déterministe : la démo est identique à chaque chargement. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DemoData {
  teams: Team[];
  players: Player[];
  phases: Phase[];
  matches: Match[];
  events: MatchEvent[];
  managers: Manager[];
  defaultSquad: Squad;
  notices: Notice[];
}

export function buildDemo(now: number): DemoData {
  const rand = mulberry32(2011);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const day0 = today.getTime();

  const teams: Team[] = TEAMS.map(([name, short, primary, secondary], i) => ({
    id: `t-${short.toLowerCase()}`,
    name,
    short_name: short,
    logo_url: `/teams/${short.toLowerCase()}.webp`,
    kit_primary_color: primary,
    kit_secondary_color: secondary,
    group: "ABCDEFGH"[Math.floor(i / 4)],
  }));

  const players: Player[] = teams.flatMap((team, i) => {
    const names = ROSTERS[team.short_name];
    const squadPlayers: Player[] = names
      ? names.map((name, j) => ({
          id: `p-${team.short_name.toLowerCase()}-${j}`,
          team_id: team.id,
          name,
          position: j === 0 ? "GK" : "PLAYER",
          price: 5,
        }))
      : POSITIONS.map((position, j) => ({
          id: `p-${team.short_name.toLowerCase()}-${j}`,
          team_id: team.id,
          name: `${FIRST[(i * 7 + j * 11) % FIRST.length]} ${LAST[(i * 13 + j * 5 + 3) % LAST.length]}`,
          position,
          price: 5,
        }));
    const coach: Player = {
      id: `p-${team.short_name.toLowerCase()}-coach`,
      team_id: team.id,
      name: COACHES[team.short_name] ?? `Coach ${team.short_name}`,
      position: "COACH",
      price: 5,
    };
    return [...squadPlayers, coach];
  });

  // --- Calendrier : 8 poules de 4, 3 journées, puis phases finales à venir ---
  const liveKick = Math.round((now - 13 * MIN) / (5 * MIN)) * 5 * MIN;
  const slot = 40 * MIN;
  const kickoffs: number[][] = [
    // J1 : 8 matchs hier, 8 aujourd'hui dont un en cours
    Array.from({ length: 16 }, (_, k) => (k < 8 ? day0 - DAY + 15 * HOUR + k * slot : liveKick + (k - 11) * slot)),
    Array.from({ length: 16 }, (_, k) => day0 + (k < 8 ? 2 : 3) * DAY + 15 * HOUR + (k % 8) * slot),
    Array.from({ length: 16 }, (_, k) => day0 + (k < 8 ? 5 : 6) * DAY + 15 * HOUR + (k % 8) * slot),
  ];
  const pairings = [
    [[0, 1], [2, 3]],
    [[0, 2], [1, 3]],
    [[0, 3], [1, 2]],
  ];

  const phases: Phase[] = [
    { id: "p1", name: "Phase de groupes, journée 1", short: "Journée 1", order_index: 1, deadline_at: kickoffs[0][0] - HOUR },
    { id: "p2", name: "Phase de groupes, journée 2", short: "Journée 2", order_index: 2, deadline_at: kickoffs[1][0] - HOUR },
    { id: "p3", name: "Phase de groupes, journée 3", short: "Journée 3", order_index: 3, deadline_at: kickoffs[2][0] - HOUR },
    { id: "p4", name: "Huitièmes de finale", short: "Huitièmes", order_index: 4, deadline_at: day0 + 8 * DAY + 14 * HOUR },
    { id: "p5", name: "Quarts de finale", short: "Quarts", order_index: 5, deadline_at: day0 + 10 * DAY + 14 * HOUR },
    { id: "p6", name: "Demi-finales", short: "Demies", order_index: 6, deadline_at: day0 + 12 * DAY + 14 * HOUR },
    { id: "p7", name: "Finale", short: "Finale", order_index: 7, deadline_at: day0 + 13 * DAY + 14 * HOUR },
  ];

  const matches: Match[] = [];
  pairings.forEach((round, r) => {
    let k = 0;
    for (const [a, b] of round) {
      for (let g = 0; g < 8; g++) {
        const inGroup = [4 * g, 4 * g + 1, 4 * g + 2, 4 * g + 3];
        matches.push({
          id: `m-${r + 1}-${k + 1}`,
          phase_id: phases[r].id,
          home_team_id: teams[inGroup[a]].id,
          away_team_id: teams[inGroup[b]].id,
          kickoff_at: kickoffs[r][k],
          status: r > 0 || k > 11 ? "scheduled" : k === 11 ? "live" : "finished",
        });
        k++;
      }
    }
  });

  // --- Événements simulés pour les matchs joués ---
  const events: MatchEvent[] = [];
  const byTeam = new Map<string, Player[]>();
  for (const p of players) byTeam.set(p.team_id, [...(byTeam.get(p.team_id) ?? []), p]);
  const push = (m: Match, player: Player, event_type: EventType, minute: number, pointsOverride?: number) =>
    events.push({
      id: `e-${events.length + 1}`,
      match_id: m.id,
      player_id: player.id,
      event_type,
      points_awarded: pointsOverride ?? rulePoints(SCORING, event_type, player.position),
      created_at: m.kickoff_at + minute * MIN,
    });
  const weight: Record<Position, number> = { GK: 0.2, PLAYER: 3, COACH: 0 };
  const pickScorer = (squad: Player[]) => {
    let roll = rand() * squad.reduce((s, p) => s + weight[p.position], 0);
    for (const p of squad) if ((roll -= weight[p.position]) <= 0) return p;
    return squad[squad.length - 1];
  };

  for (const m of matches) {
    if (m.status === "scheduled") continue;
    const full = m.status === "finished";
    const maxMinute = full ? MATCH_MINUTES : 12;
    const sides = [byTeam.get(m.home_team_id)!, byTeam.get(m.away_team_id)!];
    const scored = [0, 0];
    sides.forEach((all, side) => {
      const on = all.filter((p) => p.position !== "COACH").slice(0, 5);
      on.forEach((p) => push(m, p, "participation", 0));
      const goals = full ? [0, 1, 1, 2, 2, 3, 4][Math.floor(rand() * 7)] : Math.floor(rand() * 2) + (side === 0 ? 1 : 0);
      for (let g = 0; g < goals; g++) {
        const minute = 1 + Math.floor(rand() * (maxMinute - 1));
        if (rand() < 0.05) {
          const opp = sides[1 - side].filter((p) => p.position !== "COACH");
          push(m, opp[1] ?? opp[0], "own_goal", minute);
          continue;
        }
        const scorer = pickScorer(on);
        push(m, scorer, "goal", minute);
        if (rand() < 0.65) {
          const others = on.filter((p) => p.id !== scorer.id && p.position !== "GK");
          push(m, others[Math.floor(rand() * others.length)], "assist", minute);
        }
      }
      scored[side] += goals;
      if (rand() < 0.35) push(m, on[1 + Math.floor(rand() * (on.length - 1))], "yellow_card", 2 + Math.floor(rand() * (maxMinute - 2)));
      if (full && rand() < 0.05) push(m, on[1 + Math.floor(rand() * (on.length - 1))], "red_card", 20 + Math.floor(rand() * 9));
    });
    if (full) {
      sides.forEach((all, side) => {
        const goalsFor = scored[side];
        const goalsAgainst = scored[1 - side];
        // Comme finish_match (0013) : clean sheet pour les 5 qui ont joué, -1 par 2 buts encaissés pour le gardien.
        const played = all.filter((p) => p.position !== "COACH").slice(0, 5);
        if (goalsAgainst === 0) played.forEach((p) => push(m, p, "clean_sheet", MATCH_MINUTES));
        for (let i = 0; i < Math.floor(goalsAgainst / 2); i++)
          played.filter((p) => p.position === "GK").forEach((p) => push(m, p, "goals_conceded_2", MATCH_MINUTES));
        const coachPts = coachMatchPoints(goalsFor, goalsAgainst);
        if (coachPts > 0)
          all.filter((p) => p.position === "COACH").forEach((c) => push(m, c, "coach_points", MATCH_MINUTES, coachPts));
      });
    }
  }
  events.sort((a, b) => a.created_at - b.created_at);

  // --- Participants du classement ---
  const nonCoaches = players.filter((p) => p.position !== "COACH");
  const allCoaches = players.filter((p) => p.position === "COACH");
  const randomSquad = (): Squad => {
    for (;;) {
      const ids = new Set<string>();
      while (ids.size < 6) ids.add(nonCoaches[Math.floor(rand() * nonCoaches.length)].id);
      const list = [...ids];
      const coach = allCoaches[Math.floor(rand() * allCoaches.length)]?.id ?? null;
      const cost = list.reduce((s, id) => s + players.find((p) => p.id === id)!.price, 0);
      if (cost <= BUDGET) return { starters: list.slice(0, 5), sub: list[5], coach, captain: list[0] };
    }
  };
  const CREW = ["Drari", "Wlad", "Les Lions", "Titans", "Atlas", "Requins", "Les Fennecs", "Bolides", "Phénix", "Casa"];
  const TURF = ["de Bib", "du Hall", "de l'Amphi", "FC", "United", "07", "XI", "du Parking", "Street", "Mécanique"];
  const managers: Manager[] = Array.from({ length: 120 }, (_, i) => ({
    id: `u-${i + 1}`,
    name: `${FIRST[(i * 17 + 5) % FIRST.length]} ${LAST[(i * 7 + 11) % LAST.length]}`,
    team_name: `${CREW[(i * 3) % CREW.length]} ${TURF[(i * 7 + (i >> 3)) % TURF.length]}`,
    squad: randomSquad(),
  }));

  // Équipe de départ du compte démo : 4 joueurs + 1 gardien + 1 remplaçant + 1 entraîneur.
  const cheapest = (short: string, position: Position) => {
    const teamPlayers = players.filter((p) => p.team_id === `t-${short}`).sort((a, b) => a.price - b.price);
    return (teamPlayers.find((p) => p.position === position) ?? teamPlayers[0]).id;
  };
  const defaultStarters = [cheapest("ath", "PLAYER"), cheapest("cel", "PLAYER"), cheapest("azz", "PLAYER"), cheapest("nex", "PLAYER"), cheapest("egl", "GK")];
  const defaultSquad: Squad = {
    starters: defaultStarters,
    sub: cheapest("blu", "PLAYER"),
    coach: cheapest("mog", "COACH"),
    captain: defaultStarters[0],
  };

  // Notifications déjà reçues par le compte démo : ouverture de la fantasy, puis annonce de la journée 2.
  const notices: Notice[] = [
    {
      id: "n-open",
      kind: "info",
      title: "La fantasy est ouverte",
      body: `Compose ton équipe : 1 gardien, 4 joueurs, 1 remplaçant et 1 entraîneur, avec ${BUDGET} M de budget.`,
      url: "/equipe",
      phase_id: null,
      created_at: phases[0].deadline_at - 4 * DAY,
    },
    {
      id: "n-round-2",
      kind: "round",
      title: `${phases[1].name} annoncée`,
      body: "16 matchs au programme. Ton équipe de la journée 1 est reprise : modifie-la avant la deadline si tu veux.",
      url: "/equipe",
      phase_id: phases[1].id,
      created_at: now - 3 * HOUR,
    },
  ];

  return { teams, players, phases, matches, events, managers, defaultSquad, notices };
}
