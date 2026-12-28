// ODDSCORE seed — real clubs / players / competitions (static, fictional calendars).
// No external sports API is contacted; this is a curated real-world dataset.
import db from '../db/index.js';
import { hashPassword } from '../auth/password.js';
import { CONFIG } from '../config.js';
import { generateCalendar } from './calendar.js';

// ----------------------------------------------------------------------------
// SPORTS (clock configs define real-time durations; 1s real == 1s match time)
// ----------------------------------------------------------------------------
const SPORTS = [
  {
    key: 'football', name: 'Football',
    clock_config: { periods: [{ name: '1H', length: 2700 }, { name: '2H', length: 2700 }], halfTime: 900, stoppageRange: [30, 240] },
  },
  {
    key: 'basketball', name: 'Basketball',
    clock_config: { periods: [{ name: 'Q1', length: 720 }, { name: 'Q2', length: 720 }, { name: 'Q3', length: 720 }, { name: 'Q4', length: 720 }], halfTime: 900, timeouts: true },
  },
  {
    key: 'nhl', name: 'Hockey sur glace (NHL)',
    clock_config: { periods: [{ name: 'P1', length: 1200 }, { name: 'P2', length: 1200 }, { name: 'P3', length: 1200 }], intermission: 1200 },
  },
  {
    key: 'tennis', name: 'Tennis',
    clock_config: { bestOf: 3, gamesToWinSet: 6, tiebreakAt: 6, tiebreakPoints: 7 },
  },
];

const COMPETITIONS = [
  { sport: 'football', key: 'ucl', name: 'Ligue des Champions ODDSCORE', format: 'league', season: '2025-26' },
  { sport: 'basketball', key: 'nba', name: 'NBA ODDSCORE Cup', format: 'league', season: '2025-26' },
  { sport: 'nhl', key: 'nhl', name: 'NHL ODDSCORE', format: 'league', season: '2025-26' },
  { sport: 'tennis', key: 'atp', name: 'ATP ODDSCORE Tour', format: 'knockout', season: '2025' },
  { sport: 'tennis', key: 'wta', name: 'WTA ODDSCORE Tour', format: 'knockout', season: '2025' },
];

// ----------------------------------------------------------------------------
// TEAMS (real clubs / franchises) with real starters
// ----------------------------------------------------------------------------
const TEAMS = [
  // ----------------------------- FOOTBALL -----------------------------
  { sport: 'football', name: 'Manchester City', short: 'MCI', city: 'Manchester', country: 'ENG', logo: '🩵', color: '#6CABDD', strength: 95, players: [
    { name: 'Ederson', pos: 'GK', rating: 88, shirt: 31 }, { name: 'Kyle Walker', pos: 'RB', rating: 82, shirt: 2 },
    { name: 'Rúben Dias', pos: 'CB', rating: 89, shirt: 3 }, { name: 'John Stones', pos: 'CB', rating: 85, shirt: 5 },
    { name: 'Joško Gvardiol', pos: 'LB', rating: 85, shirt: 24 }, { name: 'Rodri', pos: 'CDM', rating: 91, shirt: 16 },
    { name: 'Kevin De Bruyne', pos: 'CM', rating: 91, shirt: 17 }, { name: 'Phil Foden', pos: 'CM', rating: 88, shirt: 47 },
    { name: 'Bernardo Silva', pos: 'RW', rating: 87, shirt: 20 }, { name: 'Erling Haaland', pos: 'ST', rating: 91, shirt: 9 },
    { name: 'Jack Grealish', pos: 'LW', rating: 83, shirt: 10 },
  ] },
  { sport: 'football', name: 'Real Madrid', short: 'RMA', city: 'Madrid', country: 'ESP', logo: '🤍', color: '#FEBE10', strength: 95, players: [
    { name: 'Thibaut Courtois', pos: 'GK', rating: 89, shirt: 1 }, { name: 'Dani Carvajal', pos: 'RB', rating: 84, shirt: 2 },
    { name: 'Éder Militão', pos: 'CB', rating: 86, shirt: 3 }, { name: 'Antonio Rüdiger', pos: 'CB', rating: 87, shirt: 22 },
    { name: 'Ferland Mendy', pos: 'LB', rating: 81, shirt: 23 }, { name: 'Federico Valverde', pos: 'CM', rating: 87, shirt: 15 },
    { name: 'Eduardo Camavinga', pos: 'CM', rating: 85, shirt: 12 }, { name: 'Jude Bellingham', pos: 'AM', rating: 90, shirt: 5 },
    { name: 'Rodrygo', pos: 'RW', rating: 87, shirt: 11 }, { name: 'Kylian Mbappé', pos: 'ST', rating: 92, shirt: 9 },
    { name: 'Vinícius Júnior', pos: 'LW', rating: 91, shirt: 7 },
  ] },
  { sport: 'football', name: 'FC Barcelona', short: 'BAR', city: 'Barcelona', country: 'ESP', logo: '🔵', color: '#A50044', strength: 90, players: [
    { name: 'Marc-André ter Stegen', pos: 'GK', rating: 87, shirt: 1 }, { name: 'Jules Koundé', pos: 'RB', rating: 84, shirt: 23 },
    { name: 'Ronald Araújo', pos: 'CB', rating: 87, shirt: 4 }, { name: 'Cubarsí', pos: 'CB', rating: 83, shirt: 2 },
    { name: 'Alejandro Balde', pos: 'LB', rating: 83, shirt: 3 }, { name: 'Pedri', pos: 'CM', rating: 88, shirt: 8 },
    { name: 'Gavi', pos: 'CM', rating: 85, shirt: 6 }, { name: 'Fermín López', pos: 'AM', rating: 83, shirt: 16 },
    { name: 'Lamine Yamal', pos: 'RW', rating: 87, shirt: 19 }, { name: 'Robert Lewandowski', pos: 'ST', rating: 87, shirt: 9 },
    { name: 'Raphinha', pos: 'LW', rating: 85, shirt: 11 },
  ] },
  { sport: 'football', name: 'Bayern Munich', short: 'BAY', city: 'Munich', country: 'GER', logo: '🔴', color: '#DC052D', strength: 92, players: [
    { name: 'Manuel Neuer', pos: 'GK', rating: 86, shirt: 1 }, { name: 'Joshua Kimmich', pos: 'RB', rating: 87, shirt: 6 },
    { name: 'Dayot Upamecano', pos: 'CB', rating: 84, shirt: 2 }, { name: 'Min-jae Kim', pos: 'CB', rating: 85, shirt: 3 },
    { name: 'Alphonso Davies', pos: 'LB', rating: 85, shirt: 19 }, { name: 'Aleksandar Pavlović', pos: 'CM', rating: 82, shirt: 45 },
    { name: 'Jamal Musiala', pos: 'CM', rating: 89, shirt: 10 }, { name: 'Leroy Sané', pos: 'RW', rating: 85, shirt: 10 },
    { name: 'Harry Kane', pos: 'ST', rating: 90, shirt: 9 }, { name: 'Kingsley Coman', pos: 'LW', rating: 84, shirt: 11 },
    { name: 'Leon Goretzka', pos: 'CM', rating: 84, shirt: 8 },
  ] },
  { sport: 'football', name: 'Arsenal', short: 'ARS', city: 'London', country: 'ENG', logo: '🔴', color: '#EF0107', strength: 89, players: [
    { name: 'David Raya', pos: 'GK', rating: 85, shirt: 22 }, { name: 'Ben White', pos: 'RB', rating: 83, shirt: 4 },
    { name: 'William Saliba', pos: 'CB', rating: 87, shirt: 2 }, { name: 'Gabriel', pos: 'CB', rating: 86, shirt: 6 },
    { name: 'Riccardo Calafiori', pos: 'LB', rating: 82, shirt: 33 }, { name: 'Declan Rice', pos: 'CM', rating: 87, shirt: 41 },
    { name: 'Martin Ødegaard', pos: 'CM', rating: 87, shirt: 8 }, { name: 'Bukayo Saka', pos: 'RW', rating: 88, shirt: 7 },
    { name: 'Gabriel Jesus', pos: 'ST', rating: 83, shirt: 9 }, { name: 'Gabriel Martinelli', pos: 'LW', rating: 84, shirt: 11 },
    { name: 'Thomas Partey', pos: 'CM', rating: 82, shirt: 5 },
  ] },
  { sport: 'football', name: 'Liverpool', short: 'LIV', city: 'Liverpool', country: 'ENG', logo: '🔴', color: '#C8102E', strength: 90, players: [
    { name: 'Alisson', pos: 'GK', rating: 88, shirt: 1 }, { name: 'Trent Alexander-Arnold', pos: 'RB', rating: 85, shirt: 66 },
    { name: 'Virgil van Dijk', pos: 'CB', rating: 88, shirt: 4 }, { name: 'Ibrahima Konaté', pos: 'CB', rating: 84, shirt: 5 },
    { name: 'Andrew Robertson', pos: 'LB', rating: 83, shirt: 26 }, { name: 'Alexis Mac Allister', pos: 'CM', rating: 85, shirt: 10 },
    { name: 'Ryan Gravenberch', pos: 'CM', rating: 83, shirt: 38 }, { name: 'Mohamed Salah', pos: 'RW', rating: 89, shirt: 11 },
    { name: 'Darwin Núñez', pos: 'ST', rating: 83, shirt: 9 }, { name: 'Luis Díaz', pos: 'LW', rating: 85, shirt: 7 },
    { name: 'Dominik Szoboszlai', pos: 'CM', rating: 84, shirt: 8 },
  ] },
  { sport: 'football', name: 'Paris Saint-Germain', short: 'PSG', city: 'Paris', country: 'FRA', logo: '🔵', color: '#004170', strength: 88, players: [
    { name: 'Gianluigi Donnarumma', pos: 'GK', rating: 87, shirt: 99 }, { name: 'Achraf Hakimi', pos: 'RB', rating: 85, shirt: 2 },
    { name: 'Marquinhos', pos: 'CB', rating: 86, shirt: 5 }, { name: 'Willian Pacho', pos: 'CB', rating: 83, shirt: 51 },
    { name: 'Nuno Mendes', pos: 'LB', rating: 85, shirt: 25 }, { name: 'Vitinha', pos: 'CM', rating: 86, shirt: 17 },
    { name: 'João Neves', pos: 'CM', rating: 83, shirt: 23 }, { name: 'Ousmane Dembélé', pos: 'RW', rating: 86, shirt: 10 },
    { name: 'Bradley Barcola', pos: 'LW', rating: 84, shirt: 29 }, { name: 'Lee Kang-in', pos: 'AM', rating: 82, shirt: 19 },
    { name: 'Désiré Doué', pos: 'RW', rating: 82, shirt: 14 },
  ] },
  { sport: 'football', name: 'Inter Milan', short: 'INT', city: 'Milan', country: 'ITA', logo: '🔵', color: '#0068A8', strength: 88, players: [
    { name: 'Yann Sommer', pos: 'GK', rating: 84, shirt: 1 }, { name: 'Denzel Dumfries', pos: 'RB', rating: 83, shirt: 2 },
    { name: 'Alessandro Bastoni', pos: 'CB', rating: 86, shirt: 95 }, { name: 'Francesco Acerbi', pos: 'CB', rating: 82, shirt: 15 },
    { name: 'Federico Dimarco', pos: 'LB', rating: 84, shirt: 32 }, { name: 'Nicolò Barella', pos: 'CM', rating: 87, shirt: 23 },
    { name: 'Hakan Çalhanoğlu', pos: 'CM', rating: 85, shirt: 20 }, { name: 'Henrikh Mkhitaryan', pos: 'CM', rating: 82, shirt: 22 },
    { name: 'Lautaro Martínez', pos: 'ST', rating: 88, shirt: 10 }, { name: 'Marcus Thuram', pos: 'ST', rating: 84, shirt: 9 },
    { name: 'Mehdi Taremi', pos: 'ST', rating: 82, shirt: 99 },
  ] },
  { sport: 'football', name: 'Juventus', short: 'JUV', city: 'Turin', country: 'ITA', logo: '⚪', color: '#000000', strength: 84, players: [
    { name: 'Michele Di Gregorio', pos: 'GK', rating: 82, shirt: 29 }, { name: 'Andrea Cambiaso', pos: 'RB', rating: 82, shirt: 27 },
    { name: 'Bremer', pos: 'CB', rating: 85, shirt: 3 }, { name: 'Pierre Kalulu', pos: 'CB', rating: 81, shirt: 15 },
    { name: 'Giovanni Savona', pos: 'LB', rating: 79, shirt: 37 }, { name: 'Manuel Locatelli', pos: 'CM', rating: 83, shirt: 5 },
    { name: 'Khephren Thuram', pos: 'CM', rating: 82, shirt: 19 }, { name: 'Teun Koopmeiners', pos: 'AM', rating: 83, shirt: 8 },
    { name: 'Kenan Yıldız', pos: 'RW', rating: 83, shirt: 10 }, { name: 'Dušan Vlahović', pos: 'ST', rating: 85, shirt: 9 },
    { name: 'Nico González', pos: 'LW', rating: 81, shirt: 7 },
  ] },
  { sport: 'football', name: 'Manchester United', short: 'MUN', city: 'Manchester', country: 'ENG', logo: '🔴', color: '#DA291C', strength: 82, players: [
    { name: 'André Onana', pos: 'GK', rating: 83, shirt: 24 }, { name: 'Diogo Dalot', pos: 'RB', rating: 82, shirt: 20 },
    { name: 'Lisandro Martínez', pos: 'CB', rating: 84, shirt: 6 }, { name: 'Matthijs de Ligt', pos: 'CB', rating: 84, shirt: 4 },
    { name: 'Tyrell Malacia', pos: 'LB', rating: 78, shirt: 12 }, { name: 'Kobbie Mainoo', pos: 'CM', rating: 84, shirt: 37 },
    { name: 'Bruno Fernandes', pos: 'CM', rating: 86, shirt: 8 }, { name: 'Alejandro Garnacho', pos: 'RW', rating: 83, shirt: 17 },
    { name: 'Rasmus Højlund', pos: 'ST', rating: 82, shirt: 9 }, { name: 'Marcus Rashford', pos: 'LW', rating: 83, shirt: 10 },
    { name: 'Manuel Ugarte', pos: 'CM', rating: 81, shirt: 25 },
  ] },
  { sport: 'football', name: 'Chelsea', short: 'CHE', city: 'London', country: 'ENG', logo: '🔵', color: '#034694', strength: 84, players: [
    { name: 'Robert Sánchez', pos: 'GK', rating: 80, shirt: 1 }, { name: 'Reece James', pos: 'RB', rating: 84, shirt: 24 },
    { name: 'Levi Colwill', pos: 'CB', rating: 82, shirt: 26 }, { name: 'Wesley Fofana', pos: 'CB', rating: 81, shirt: 29 },
    { name: 'Marc Cucurella', pos: 'LB', rating: 83, shirt: 3 }, { name: 'Moisés Caicedo', pos: 'CM', rating: 83, shirt: 25 },
    { name: 'Enzo Fernández', pos: 'CM', rating: 84, shirt: 8 }, { name: 'Cole Palmer', pos: 'RW', rating: 88, shirt: 20 },
    { name: 'Nicolas Jackson', pos: 'ST', rating: 82, shirt: 15 }, { name: 'Pedro Neto', pos: 'LW', rating: 84, shirt: 7 },
    { name: 'Romeo Lavia', pos: 'CM', rating: 80, shirt: 45 },
  ] },
  { sport: 'football', name: 'Borussia Dortmund', short: 'DOR', city: 'Dortmund', country: 'GER', logo: '🟡', color: '#FDE100', strength: 85, players: [
    { name: 'Gregor Kobel', pos: 'GK', rating: 84, shirt: 1 }, { name: 'Julian Ryerson', pos: 'RB', rating: 80, shirt: 26 },
    { name: 'Nico Schlotterbeck', pos: 'CB', rating: 84, shirt: 4 }, { name: 'Mats Hummels', pos: 'CB', rating: 83, shirt: 15 },
    { name: 'Ramy Bensebaini', pos: 'LB', rating: 81, shirt: 5 }, { name: 'Marcel Sabitzer', pos: 'CM', rating: 83, shirt: 20 },
    { name: 'Pascal Groß', pos: 'CM', rating: 83, shirt: 13 }, { name: 'Karim Adeyemi', pos: 'RW', rating: 83, shirt: 27 },
    { name: 'Niklas Füllkrug', pos: 'ST', rating: 83, shirt: 9 }, { name: 'Julian Brandt', pos: 'LW', rating: 82, shirt: 19 },
    { name: 'Felix Nmecha', pos: 'CM', rating: 80, shirt: 17 },
  ] },
  { sport: 'football', name: 'Atlético Madrid', short: 'ATM', city: 'Madrid', country: 'ESP', logo: '🔴', color: '#CB3524', strength: 87, players: [
    { name: 'Jan Oblak', pos: 'GK', rating: 88, shirt: 13 }, { name: 'Nahuel Molina', pos: 'RB', rating: 82, shirt: 16 },
    { name: 'José Giménez', pos: 'CB', rating: 85, shirt: 2 }, { name: 'Clément Lenglet', pos: 'CB', rating: 82, shirt: 15 },
    { name: 'Javi Galán', pos: 'LB', rating: 79, shirt: 21 }, { name: 'Pablo Barrios', pos: 'CM', rating: 83, shirt: 14 },
    { name: 'Koke', pos: 'CM', rating: 82, shirt: 6 }, { name: 'Marcos Llorente', pos: 'RW', rating: 83, shirt: 11 },
    { name: 'Antoine Griezmann', pos: 'AM', rating: 87, shirt: 7 }, { name: 'Julian Alvarez', pos: 'ST', rating: 86, shirt: 9 },
    { name: 'Rodrigo Riquelme', pos: 'LW', rating: 81, shirt: 17 },
  ] },
  { sport: 'football', name: 'AC Milan', short: 'MIL', city: 'Milan', country: 'ITA', logo: '🔴', color: '#FB090B', strength: 86, players: [
    { name: 'Mike Maignan', pos: 'GK', rating: 86, shirt: 16 }, { name: 'Davide Calabria', pos: 'RB', rating: 80, shirt: 2 },
    { name: 'Fikayo Tomori', pos: 'CB', rating: 84, shirt: 23 }, { name: 'Strahinja Pavlović', pos: 'CB', rating: 82, shirt: 31 },
    { name: 'Theo Hernández', pos: 'LB', rating: 86, shirt: 19 }, { name: 'Tijjani Reijnders', pos: 'CM', rating: 84, shirt: 14 },
    { name: 'Youssouf Fofana', pos: 'CM', rating: 81, shirt: 29 }, { name: 'Christian Pulisic', pos: 'RW', rating: 84, shirt: 11 },
    { name: 'Álvaro Morata', pos: 'ST', rating: 84, shirt: 7 }, { name: 'Rafael Leão', pos: 'LW', rating: 87, shirt: 10 },
    { name: 'Ruben Loftus-Cheek', pos: 'CM', rating: 80, shirt: 8 },
  ] },

  // ----------------------------- BASKETBALL (NBA) -----------------------------
  { sport: 'basketball', name: 'Boston Celtics', short: 'BOS', city: 'Boston', country: 'USA', logo: '🍀', color: '#007A33', strength: 93, players: [
    { name: 'Jayson Tatum', pos: 'SF', rating: 91, shirt: 0 }, { name: 'Jaylen Brown', pos: 'SG', rating: 88, shirt: 7 },
    { name: 'Derrick White', pos: 'SG', rating: 85, shirt: 9 }, { name: 'Kristaps Porzingis', pos: 'C', rating: 85, shirt: 8 },
    { name: 'Jrue Holiday', pos: 'PG', rating: 85, shirt: 4 }, { name: 'Al Horford', pos: 'PF', rating: 80, shirt: 42 },
    { name: 'Payton Pritchard', pos: 'PG', rating: 82, shirt: 11 },
  ] },
  { sport: 'basketball', name: 'Denver Nuggets', short: 'DEN', city: 'Denver', country: 'USA', logo: '🏔️', color: '#0E2240', strength: 92, players: [
    { name: 'Nikola Jokić', pos: 'C', rating: 95, shirt: 15 }, { name: 'Jamal Murray', pos: 'PG', rating: 86, shirt: 27 },
    { name: 'Aaron Gordon', pos: 'PF', rating: 84, shirt: 50 }, { name: 'Michael Porter Jr.', pos: 'SF', rating: 84, shirt: 1 },
    { name: 'Russell Westbrook', pos: 'PG', rating: 80, shirt: 4 }, { name: 'Christian Braun', pos: 'SG', rating: 82, shirt: 0 },
    { name: 'Peyton Watson', pos: 'SF', rating: 78, shirt: 8 },
  ] },
  { sport: 'basketball', name: 'Los Angeles Lakers', short: 'LAL', city: 'Los Angeles', country: 'USA', logo: '🟡', color: '#552583', strength: 88, players: [
    { name: 'LeBron James', pos: 'SF', rating: 90, shirt: 23 }, { name: 'Anthony Davis', pos: 'C', rating: 90, shirt: 3 },
    { name: 'Austin Reaves', pos: 'SG', rating: 83, shirt: 15 }, { name: "D'Angelo Russell", pos: 'PG', rating: 82, shirt: 1 },
    { name: 'Rui Hachimura', pos: 'PF', rating: 81, shirt: 28 }, { name: 'Gabe Vincent', pos: 'PG', rating: 77, shirt: 7 },
    { name: 'Dalton Knecht', pos: 'SG', rating: 80, shirt: 4 },
  ] },
  { sport: 'basketball', name: 'Golden State Warriors', short: 'GSW', city: 'San Francisco', country: 'USA', logo: '🌊', color: '#1D428A', strength: 87, players: [
    { name: 'Stephen Curry', pos: 'PG', rating: 93, shirt: 30 }, { name: 'Draymond Green', pos: 'PF', rating: 83, shirt: 23 },
    { name: 'Jimmy Butler', pos: 'SF', rating: 86, shirt: 10 }, { name: 'Brandin Podziemski', pos: 'SG', rating: 81, shirt: 2 },
    { name: 'Buddy Hield', pos: 'SG', rating: 80, shirt: 7 }, { name: 'Moses Moody', pos: 'SF', rating: 79, shirt: 4 },
    { name: 'Kevon Looney', pos: 'C', rating: 78, shirt: 5 },
  ] },
  { sport: 'basketball', name: 'Milwaukee Bucks', short: 'MIL', city: 'Milwaukee', country: 'USA', logo: '🦌', color: '#00471B', strength: 87, players: [
    { name: 'Giannis Antetokounmpo', pos: 'PF', rating: 93, shirt: 34 }, { name: 'Damian Lillard', pos: 'PG', rating: 88, shirt: 0 },
    { name: 'Khris Middleton', pos: 'SF', rating: 82, shirt: 22 }, { name: 'Brook Lopez', pos: 'C', rating: 81, shirt: 11 },
    { name: 'Bobby Portis', pos: 'PF', rating: 80, shirt: 9 }, { name: 'Taurean Prince', pos: 'SF', rating: 77, shirt: 12 },
    { name: 'AJ Green', pos: 'SG', rating: 77, shirt: 21 },
  ] },
  { sport: 'basketball', name: 'New York Knicks', short: 'NYK', city: 'New York', country: 'USA', logo: '🗽', color: '#006BB6', strength: 88, players: [
    { name: 'Jalen Brunson', pos: 'PG', rating: 88, shirt: 11 }, { name: 'Karl-Anthony Towns', pos: 'C', rating: 88, shirt: 32 },
    { name: 'Mikal Bridges', pos: 'SF', rating: 84, shirt: 25 }, { name: 'OG Anunoby', pos: 'SF', rating: 84, shirt: 8 },
    { name: 'Josh Hart', pos: 'SG', rating: 82, shirt: 3 }, { name: 'Miles McBride', pos: 'PG', rating: 79, shirt: 2 },
    { name: 'Mitchell Robinson', pos: 'C', rating: 80, shirt: 23 },
  ] },
  { sport: 'basketball', name: 'Oklahoma City Thunder', short: 'OKC', city: 'Oklahoma City', country: 'USA', logo: '⚡', color: '#007AC1', strength: 91, players: [
    { name: 'Shai Gilgeous-Alexander', pos: 'PG', rating: 93, shirt: 2 }, { name: 'Jalen Williams', pos: 'SF', rating: 86, shirt: 8 },
    { name: 'Chet Holmgren', pos: 'C', rating: 85, shirt: 7 }, { name: 'Lu Dort', pos: 'SG', rating: 82, shirt: 5 },
    { name: 'Alex Caruso', pos: 'SG', rating: 81, shirt: 9 }, { name: 'Isaiah Hartenstein', pos: 'C', rating: 81, shirt: 55 },
    { name: 'Cason Wallace', pos: 'PG', rating: 79, shirt: 22 },
  ] },
  { sport: 'basketball', name: 'Philadelphia 76ers', short: 'PHI', city: 'Philadelphia', country: 'USA', logo: '🛡️', color: '#006BB6', strength: 86, players: [
    { name: 'Joel Embiid', pos: 'C', rating: 92, shirt: 21 }, { name: 'Paul George', pos: 'SF', rating: 86, shirt: 8 },
    { name: 'Tyrese Maxey', pos: 'PG', rating: 87, shirt: 0 }, { name: 'Kelly Oubre Jr.', pos: 'SF', rating: 80, shirt: 9 },
    { name: 'Andre Drummond', pos: 'C', rating: 79, shirt: 1 }, { name: 'Caleb Martin', pos: 'PF', rating: 79, shirt: 16 },
    { name: 'Kyle Lowry', pos: 'PG', rating: 77, shirt: 7 },
  ] },
  { sport: 'basketball', name: 'Dallas Mavericks', short: 'DAL', city: 'Dallas', country: 'USA', logo: '🐴', color: '#00538C', strength: 88, players: [
    { name: 'Luka Dončić', pos: 'PG', rating: 94, shirt: 77 }, { name: 'Kyrie Irving', pos: 'SG', rating: 90, shirt: 11 },
    { name: 'Anthony Davis', pos: 'C', rating: 89, shirt: 3 }, { name: 'Klay Thompson', pos: 'SG', rating: 83, shirt: 31 },
    { name: 'P.J. Washington', pos: 'PF', rating: 80, shirt: 25 }, { name: 'Dereck Lively II', pos: 'C', rating: 80, shirt: 2 },
    { name: 'Naji Marshall', pos: 'SF', rating: 79, shirt: 13 },
  ] },
  { sport: 'basketball', name: 'Phoenix Suns', short: 'PHX', city: 'Phoenix', country: 'USA', logo: '🌞', color: '#E56020', strength: 86, players: [
    { name: 'Devin Booker', pos: 'SG', rating: 90, shirt: 1 }, { name: 'Kevin Durant', pos: 'SF', rating: 91, shirt: 35 },
    { name: 'Bradley Beal', pos: 'SG', rating: 83, shirt: 3 }, { name: 'Jusuf Nurkić', pos: 'C', rating: 79, shirt: 11 },
    { name: 'Tyus Jones', pos: 'PG', rating: 80, shirt: 21 }, { name: 'Ryan Dunn', pos: 'SF', rating: 76, shirt: 0 },
    { name: 'Royce O\'Neale', pos: 'PF', rating: 77, shirt: 0 },
  ] },
  { sport: 'basketball', name: 'Minnesota Timberwolves', short: 'MIN', city: 'Minneapolis', country: 'USA', logo: '🐺', color: '#0C2340', strength: 87, players: [
    { name: 'Anthony Edwards', pos: 'SG', rating: 90, shirt: 5 }, { name: 'Julius Randle', pos: 'PF', rating: 85, shirt: 30 },
    { name: 'Rudy Gobert', pos: 'C', rating: 83, shirt: 27 }, { name: 'Mike Conley', pos: 'PG', rating: 80, shirt: 10 },
    { name: 'Jaden McDaniels', pos: 'SF', rating: 81, shirt: 3 }, { name: 'Naz Reid', pos: 'C', rating: 81, shirt: 11 },
    { name: 'Donte DiVincenzo', pos: 'SG', rating: 80, shirt: 0 },
  ] },
  { sport: 'basketball', name: 'Miami Heat', short: 'MIA', city: 'Miami', country: 'USA', logo: '🔥', color: '#98002E', strength: 84, players: [
    { name: 'Bam Adebayo', pos: 'C', rating: 87, shirt: 13 }, { name: 'Tyler Herro', pos: 'SG', rating: 84, shirt: 14 },
    { name: 'Terry Rozier', pos: 'PG', rating: 80, shirt: 2 }, { name: 'Kel\'el Ware', pos: 'C', rating: 79, shirt: 55 },
    { name: 'Jaime Jaquez Jr.', pos: 'SF', rating: 80, shirt: 11 }, { name: 'Duncan Robinson', pos: 'SF', rating: 78, shirt: 55 },
    { name: 'Nikola Jović', pos: 'PF', rating: 78, shirt: 5 },
  ] },

  // ----------------------------- NHL -----------------------------
  { sport: 'nhl', name: 'Colorado Avalanche', short: 'COL', city: 'Denver', country: 'USA', logo: '❄️', color: '#6F263D', strength: 91, players: [
    { name: 'Nathan MacKinnon', pos: 'C', rating: 94, shirt: 29 }, { name: 'Cale Makar', pos: 'D', rating: 92, shirt: 8 },
    { name: 'Mikko Rantanen', pos: 'RW', rating: 90, shirt: 96 }, { name: 'Martin Necas', pos: 'RW', rating: 85, shirt: 88 },
    { name: 'Devon Toews', pos: 'D', rating: 87, shirt: 7 }, { name: 'Alexandar Georgiev', pos: 'G', rating: 83, shirt: 40 },
  ] },
  { sport: 'nhl', name: 'Edmonton Oilers', short: 'EDM', city: 'Edmonton', country: 'CAN', logo: '🛢️', color: '#041E42', strength: 92, players: [
    { name: 'Connor McDavid', pos: 'C', rating: 95, shirt: 97 }, { name: 'Leon Draisaitl', pos: 'C', rating: 93, shirt: 29 },
    { name: 'Evan Bouchard', pos: 'D', rating: 87, shirt: 2 }, { name: 'Stuart Skinner', pos: 'G', rating: 84, shirt: 74 },
    { name: 'Ryan Nugent-Hopkins', pos: 'C', rating: 85, shirt: 93 }, { name: 'Zach Hyman', pos: 'LW', rating: 86, shirt: 18 },
  ] },
  { sport: 'nhl', name: 'Florida Panthers', short: 'FLA', city: 'Sunrise', country: 'USA', logo: '🐆', color: '#C8213C', strength: 90, players: [
    { name: 'Aleksander Barkov', pos: 'C', rating: 91, shirt: 16 }, { name: 'Matthew Tkachuk', pos: 'LW', rating: 90, shirt: 19 },
    { name: 'Sergei Bobrovsky', pos: 'G', rating: 87, shirt: 72 }, { name: 'Sam Reinhart', pos: 'C', rating: 87, shirt: 13 },
    { name: 'Aaron Ekblad', pos: 'D', rating: 85, shirt: 5 }, { name: 'Carter Verhaeghe', pos: 'C', rating: 84, shirt: 23 },
  ] },
  { sport: 'nhl', name: 'Toronto Maple Leafs', short: 'TOR', city: 'Toronto', country: 'CAN', logo: '🍁', color: '#00205B', strength: 89, players: [
    { name: 'Auston Matthews', pos: 'C', rating: 93, shirt: 34 }, { name: 'William Nylander', pos: 'RW', rating: 89, shirt: 88 },
    { name: 'Mitch Marner', pos: 'RW', rating: 89, shirt: 16 }, { name: 'John Tavares', pos: 'C', rating: 86, shirt: 91 },
    { name: 'Morgan Rielly', pos: 'D', rating: 85, shirt: 44 }, { name: 'Joseph Woll', pos: 'G', rating: 82, shirt: 60 },
  ] },
  { sport: 'nhl', name: 'New York Rangers', short: 'NYR', city: 'New York', country: 'USA', logo: '🗽', color: '#0038A8', strength: 89, players: [
    { name: 'Artemi Panarin', pos: 'LW', rating: 91, shirt: 10 }, { name: 'Adam Fox', pos: 'D', rating: 89, shirt: 23 },
    { name: 'Igor Shesterkin', pos: 'G', rating: 89, shirt: 31 }, { name: 'Mika Zibanejad', pos: 'C', rating: 87, shirt: 93 },
    { name: 'Chris Kreider', pos: 'C', rating: 85, shirt: 20 }, { name: 'Vincent Trocheck', pos: 'C', rating: 84, shirt: 16 },
  ] },
  { sport: 'nhl', name: 'Dallas Stars', short: 'DAL', city: 'Dallas', country: 'USA', logo: '⭐', color: '#006847', strength: 89, players: [
    { name: 'Jason Robertson', pos: 'LW', rating: 90, shirt: 21 }, { name: 'Wyatt Johnston', pos: 'C', rating: 85, shirt: 53 },
    { name: 'Jake Oettinger', pos: 'G', rating: 87, shirt: 29 }, { name: 'Miro Heiskanen', pos: 'D', rating: 88, shirt: 4 },
    { name: 'Roope Hintz', pos: 'C', rating: 87, shirt: 24 }, { name: 'Tyler Seguin', pos: 'C', rating: 83, shirt: 91 },
  ] },
  { sport: 'nhl', name: 'Tampa Bay Lightning', short: 'TBL', city: 'Tampa', country: 'USA', logo: '⚡', color: '#002868', strength: 88, players: [
    { name: 'Nikita Kucherov', pos: 'RW', rating: 93, shirt: 86 }, { name: 'Brayden Point', pos: 'C', rating: 89, shirt: 21 },
    { name: 'Andrei Vasilevskiy', pos: 'G', rating: 90, shirt: 88 }, { name: 'Victor Hedman', pos: 'D', rating: 88, shirt: 77 },
    { name: 'Brandon Hagel', pos: 'LW', rating: 85, shirt: 38 }, { name: 'Jake Guentzel', pos: 'LW', rating: 87, shirt: 59 },
  ] },
  { sport: 'nhl', name: 'Vegas Golden Knights', short: 'VGK', city: 'Las Vegas', country: 'USA', logo: '🎰', color: '#B4975A', strength: 88, players: [
    { name: 'Jack Eichel', pos: 'C', rating: 90, shirt: 9 }, { name: 'Mark Stone', pos: 'RW', rating: 87, shirt: 61 },
    { name: 'Adin Hill', pos: 'G', rating: 85, shirt: 33 }, { name: 'Alex Pietrangelo', pos: 'D', rating: 87, shirt: 7 },
    { name: 'Pavel Dorofeyev', pos: 'RW', rating: 83, shirt: 38 }, { name: 'Tomas Hertl', pos: 'C', rating: 86, shirt: 48 },
  ] },
  { sport: 'nhl', name: 'Carolina Hurricanes', short: 'CAR', city: 'Raleigh', country: 'USA', logo: '🌀', color: '#CC0000', strength: 88, players: [
    { name: 'Sebastian Aho', pos: 'C', rating: 89, shirt: 20 }, { name: 'Seth Jarvis', pos: 'C', rating: 86, shirt: 24 },
    { name: 'Frederik Andersen', pos: 'G', rating: 86, shirt: 31 }, { name: 'Jaccob Slavin', pos: 'D', rating: 87, shirt: 74 },
    { name: 'Andrei Svechnikov', pos: 'LW', rating: 86, shirt: 37 }, { name: 'Brent Burns', pos: 'D', rating: 84, shirt: 8 },
  ] },
  { sport: 'nhl', name: 'Boston Bruins', short: 'BOS', city: 'Boston', country: 'USA', logo: '🐻', color: '#FFB81C', strength: 86, players: [
    { name: 'David Pastrnak', pos: 'RW', rating: 92, shirt: 88 }, { name: 'Brad Marchand', pos: 'LW', rating: 87, shirt: 63 },
    { name: 'Charlie McAvoy', pos: 'D', rating: 88, shirt: 73 }, { name: 'Jeremy Swayman', pos: 'G', rating: 86, shirt: 1 },
    { name: 'Pavel Zacha', pos: 'C', rating: 83, shirt: 18 }, { name: 'Hampus Lindholm', pos: 'D', rating: 85, shirt: 27 },
  ] },
  { sport: 'nhl', name: 'Los Angeles Kings', short: 'LAK', city: 'Los Angeles', country: 'USA', logo: '👑', color: '#111111', strength: 86, players: [
    { name: 'Anze Kopitar', pos: 'C', rating: 87, shirt: 11 }, { name: 'Adrian Kempe', pos: 'LW', rating: 87, shirt: 9 },
    { name: 'Drew Doughty', pos: 'D', rating: 86, shirt: 8 }, { name: 'Darcy Kuemper', pos: 'G', rating: 84, shirt: 35 },
    { name: 'Kevin Fiala', pos: 'LW', rating: 85, shirt: 22 }, { name: 'Quinton Byfield', pos: 'C', rating: 84, shirt: 55 },
  ] },
  { sport: 'nhl', name: 'Pittsburgh Penguins', short: 'PIT', city: 'Pittsburgh', country: 'USA', logo: '🐧', color: '#000000', strength: 85, players: [
    { name: 'Sidney Crosby', pos: 'C', rating: 91, shirt: 87 }, { name: 'Evgeni Malkin', pos: 'C', rating: 88, shirt: 71 },
    { name: 'Kris Letang', pos: 'D', rating: 86, shirt: 58 }, { name: 'Erik Karlsson', pos: 'D', rating: 86, shirt: 65 },
    { name: 'Bryan Rust', pos: 'RW', rating: 84, shirt: 17 }, { name: 'Tristan Jarry', pos: 'G', rating: 83, shirt: 35 },
  ] },

  // ----------------------------- TENNIS (individuals as teams) -----------------------------
  { sport: 'tennis', name: 'Novak Djokovic', short: 'DJO', city: 'Serbie', country: 'SRB', logo: '🎾', color: '#1A1A1A', strength: 94, players: [{ name: 'Novak Djokovic', pos: 'ATP', rating: 94, shirt: 1 }] },
  { sport: 'tennis', name: 'Carlos Alcaraz', short: 'ALC', city: 'Espagne', country: 'ESP', logo: '🎾', color: '#D50000', strength: 93, players: [{ name: 'Carlos Alcaraz', pos: 'ATP', rating: 93, shirt: 1 }] },
  { sport: 'tennis', name: 'Jannik Sinner', short: 'SIN', city: 'Italie', country: 'ITA', logo: '🎾', color: '#009688', strength: 94, players: [{ name: 'Jannik Sinner', pos: 'ATP', rating: 94, shirt: 1 }] },
  { sport: 'tennis', name: 'Daniil Medvedev', short: 'MED', city: 'Russie', country: 'RUS', logo: '🎾', color: '#1976D2', strength: 90, players: [{ name: 'Daniil Medvedev', pos: 'ATP', rating: 90, shirt: 1 }] },
  { sport: 'tennis', name: 'Alexander Zverev', short: 'ZVE', city: 'Allemagne', country: 'GER', logo: '🎾', color: '#FBC02D', strength: 90, players: [{ name: 'Alexander Zverev', pos: 'ATP', rating: 90, shirt: 1 }] },
  { sport: 'tennis', name: 'Taylor Fritz', short: 'FRI', city: 'USA', country: 'USA', logo: '🎾', color: '#388E3C', strength: 88, players: [{ name: 'Taylor Fritz', pos: 'ATP', rating: 88, shirt: 1 }] },
  { sport: 'tennis', name: 'Casper Ruud', short: 'RUU', city: 'Norvège', country: 'NOR', logo: '🎾', color: '#303F9F', strength: 87, players: [{ name: 'Casper Ruud', pos: 'ATP', rating: 87, shirt: 1 }] },
  { sport: 'tennis', name: 'Holger Rune', short: 'RUN', city: 'Danemark', country: 'DEN', logo: '🎾', color: '#7B1FA2', strength: 87, players: [{ name: 'Holger Rune', pos: 'ATP', rating: 87, shirt: 1 }] },
  { sport: 'tennis', name: 'Iga Swiatek', short: 'SWI', city: 'Pologne', country: 'POL', logo: '🎾', color: '#C2185B', strength: 93, players: [{ name: 'Iga Swiatek', pos: 'WTA', rating: 93, shirt: 1 }] },
  { sport: 'tennis', name: 'Aryna Sabalenka', short: 'SAB', city: 'Biélorussie', country: 'BLR', logo: '🎾', color: '#E64A19', strength: 93, players: [{ name: 'Aryna Sabalenka', pos: 'WTA', rating: 93, shirt: 1 }] },
  { sport: 'tennis', name: 'Coco Gauff', short: 'GAU', city: 'USA', country: 'USA', logo: '🎾', color: '#00897B', strength: 90, players: [{ name: 'Coco Gauff', pos: 'WTA', rating: 90, shirt: 1 }] },
  { sport: 'tennis', name: 'Elena Rybakina', short: 'RYB', city: 'Kazakhstan', country: 'KAZ', logo: '🎾', color: '#455A64', strength: 90, players: [{ name: 'Elena Rybakina', pos: 'WTA', rating: 90, shirt: 1 }] },
  { sport: 'tennis', name: 'Jessica Pegula', short: 'PEG', city: 'USA', country: 'USA', logo: '🎾', color: '#1976D2', strength: 88, players: [{ name: 'Jessica Pegula', pos: 'WTA', rating: 88, shirt: 1 }] },
  { sport: 'tennis', name: 'Zheng Qinwen', short: 'ZHE', city: 'Chine', country: 'CHN', logo: '🎾', color: '#D32F2F', strength: 89, players: [{ name: 'Zheng Qinwen', pos: 'WTA', rating: 89, shirt: 1 }] },
  { sport: 'tennis', name: 'Paula Badosa', short: 'BAD', city: 'Espagne', country: 'ESP', logo: '🎾', color: '#8E24AA', strength: 87, players: [{ name: 'Paula Badosa', pos: 'WTA', rating: 87, shirt: 1 }] },
  { sport: 'tennis', name: 'Madison Keys', short: 'KEY', city: 'USA', country: 'USA', logo: '🎾', color: '#F57C00', strength: 87, players: [{ name: 'Madison Keys', pos: 'WTA', rating: 87, shirt: 1 }] },
];

export async function seed(force = false) {
  if (force) await wipe();

  const insSport = db.prepare('INSERT OR IGNORE INTO sports (key, name, clock_config) VALUES (?, ?, ?)');
  const insComp = db.prepare('INSERT OR IGNORE INTO competitions (sport_id, key, name, format, season) VALUES (?, ?, ?, ?, ?)');
  const insTeam = db.prepare('INSERT INTO teams (sport_id, name, short_name, city, country, logo, color, strength, home_advantage) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insPlayer = db.prepare('INSERT INTO players (sport_id, name, position, rating, form, injury_status) VALUES (?, ?, ?, ?, ?, ?)');
  const insRoster = db.prepare('INSERT INTO team_roster (team_id, player_id, shirt_number, is_starter) VALUES (?, ?, ?, ?)');
  const insUser = db.prepare('INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?, ?, ?)');
  const insWallet = db.prepare('INSERT OR IGNORE INTO wallets (user_id, balance_cents) VALUES (?, ?)');
  const insSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const getSport = db.prepare('SELECT id FROM sports WHERE key = ?');
  const getComp = db.prepare('SELECT id FROM competitions WHERE sport_id = ? AND key = ?');
  const getTeam = db.prepare('SELECT id FROM teams WHERE sport_id = ? AND name = ?');

  // Password hashing is async — compute hashes BEFORE the synchronous transaction.
  const adminHash = await hashPassword(CONFIG.ADMIN_PASSWORD);
  const demoHash = await hashPassword('demo1234');

  const run = db.transaction(() => {
    for (const s of SPORTS) {
      insSport.run(s.key, s.name, JSON.stringify(s.clock_config));
    }
    for (const c of COMPETITIONS) {
      const sport = getSport.get(c.sport);
      insComp.run(sport.id, c.key, c.name, c.format, c.season);
    }
    for (const t of TEAMS) {
      const sport = getSport.get(t.sport);
      const ha = t.sport === 'football' ? 1.08 : t.sport === 'basketball' ? 1.03 : t.sport === 'nhl' ? 1.05 : 1.0;
      const info = insTeam.run(sport.id, t.name, t.short, t.city, t.country, t.logo, t.color, t.strength, ha);
      const teamId = info.lastInsertRowid;
      t.players.forEach((p, i) => {
        const form = 50 + Math.floor(Math.random() * 45);
        const pi = insPlayer.run(sport.id, p.name, p.pos, p.rating, form, 'ok');
        insRoster.run(teamId, pi.lastInsertRowid, p.shirt || i + 1, 1);
      });
    }

    // Fictional calendar generation (scheduled matches).
    generateCalendar();

    // Admin + demo accounts.
    insUser.run(CONFIG.ADMIN_USERNAME, adminHash, 'admin');
    insUser.run('demo', demoHash, 'user');
    const adminRow = db.prepare('SELECT id FROM users WHERE username = ?').get(CONFIG.ADMIN_USERNAME);
    const demoRow = db.prepare('SELECT id FROM users WHERE username = ?').get('demo');
    insWallet.run(adminRow.id, CONFIG.INITIAL_BALANCE_CENTS);
    insWallet.run(demoRow.id, CONFIG.INITIAL_BALANCE_CENTS);

    insSetting.run('simulation.forceRun', '0');
    insSetting.run('app.seeded', '1');
  });

  run();
  return { teams: TEAMS.length, sports: SPORTS.length };
}

async function wipe() {
  const tables = ['match_events', 'match_stats', 'match_lineups', 'bet_selections', 'bets',
    'wallet_transactions', 'wallets', 'market_selections', 'odds_history', 'markets',
    'matches', 'team_roster', 'players', 'teams', 'competitions', 'sports', 'audit_log', 'settings'];
  const tx = db.transaction(() => {
    for (const t of tables) db.exec(`DELETE FROM "${t}"`);
  });
  tx();
}

// Allow running directly: node src/data/seed.js
if (import.meta.url === `file://${process.argv[1]}`) {
  seed(true).then((r) => { console.log('Seed done:', r); process.exit(0); })
    .catch((e) => { console.error(e); process.exit(1); });
}
