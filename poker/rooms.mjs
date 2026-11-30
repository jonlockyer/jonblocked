import {randomBytes, randomInt} from "node:crypto";
import {bestHand, compareHands, handNames, shuffledDeck} from "./hand.mjs";

const rooms = new Map();
const stages = ["Preflop", "Flop", "Turn", "River"];
const offlineAfter = 15_000;
export const roomLifetime = 30 * 60_000;

export class GameError extends Error {}

function ensure(condition, message) {
  if (!condition) throw new GameError(message);
}

function online(player, now) {
  return !player.left && now - player.seen < offlineAfter;
}

function addPlayer(room, name, device, now) {
  ensure(typeof device === "string" && /^[a-f0-9]{32}$/.test(device), "Enable browser storage to take a seat.");
  ensure(!room.players.some(player => !player.left && player.device === device), "This browser already has a seat at this table.");
  const cleanName = typeof name === "string" ? name.trim().slice(0, 20) : "";
  ensure(cleanName, "Enter a player name.");
  const player = {
    seat: room.nextSeat++, token: randomBytes(24).toString("hex"), name: cleanName,
    device, awards: new Set(), wins: 0, cards: [], folded: false, seen: now, left: false
  };
  room.players.push(player);
  return player;
}

function event(room, text) {
  room.history = [...room.history.slice(-11), text];
}

function cleanSeats(room, now) {
  if (room.stage >= 0) return;
  room.players = room.players.filter(player => !player.left && now - player.seen < 120_000);
}

function updateHost(room, now) {
  if (room.players.some(player => player.seat === room.host && online(player, now))) return;
  const next = room.players.find(player => online(player, now));
  if (next && next.seat !== room.host) {
    room.host = next.seat;
    event(room, next.name + " is now hosting.");
  }
}

function setTurn(room, player, now) {
  room.turn = player.seat;
  room.turnId++;
  room.deadline = now + room.seconds * 1000;
}

function clockwise(players, after) {
  return players.find(player => player.seat > after) ?? players[0];
}

function activePlayers(room) {
  return room.players.filter(player => player.cards.length && !player.folded);
}

function finish(room, contenders) {
  let winners = contenders;
  let winningCards = [];
  let label = "Last player in";
  if (contenders.length > 1) {
    const ranked = contenders.map(player => ({player, ...bestHand([...room.board, ...player.cards])}));
    ranked.sort((a, b) => compareHands(b.score, a.score));
    const top = ranked[0];
    winners = ranked.filter(hand => compareHands(hand.score, top.score) === 0).map(hand => hand.player);
    label = handNames[top.score[0]];
    winningCards = top.cards;
  }
  for (const winner of winners) {
    winner.wins++;
    winner.awards.add("poker:" + room.id + ":" + room.round);
  }
  room.result = {
    winners: winners.map(({seat, name}) => ({seat, name})),
    label,
    winningCards,
    showdown: contenders.length > 1
  };
  room.stage = -1;
  room.turn = null;
  room.deadline = null;
  event(room, winners.map(player => player.name).join(" & ") + (winners.length > 1 ? " tie · " : " wins · ") + label);
}

function advance(room, after, now) {
  const active = activePlayers(room);
  if (active.length === 1) return finish(room, active);
  const waiting = active.filter(player => !room.checked.has(player.seat));
  if (waiting.length) return setTurn(room, clockwise(waiting, after), now);
  if (room.stage === 3) return finish(room, active);
  room.stage++;
  room.deck.pop();
  const count = room.stage === 1 ? 3 : 1;
  for (let i = 0; i < count; i++) room.board.push(room.deck.pop());
  event(room, stages[room.stage] + " revealed.");
  room.checked.clear();
  setTurn(room, clockwise(active, room.dealer), now);
}

function act(room, player, action, now, automatic = false) {
  if (action === "fold") player.folded = true;
  room.checked.add(player.seat);
  event(room, player.name + (action === "fold" ? " folded" : " checked") + (automatic ? " · time expired." : "."));
  advance(room, player.seat, now);
}

function tick(room, now) {
  if (room.deadline !== null && room.deadline <= now) {
    const player = room.players.find(seat => seat.seat === room.turn);
    act(room, player, online(player, now) ? "check" : "fold", now, true);
  }
}

function start(room, now) {
  ensure(room.stage < 0, "Finish the current hand first.");
  const seated = room.players.filter(player => online(player, now));
  ensure(seated.length >= 2, "At least two connected players are needed.");
  const dealer = clockwise(seated, room.dealer ?? 0);
  room.dealer = dealer.seat;
  room.round++;
  room.stage = 0;
  room.result = null;
  room.deck = shuffledDeck();
  room.board = [];
  room.checked.clear();
  for (const player of room.players) {
    player.cards = [];
    player.folded = false;
  }
  const order = [...seated.filter(player => player.seat > dealer.seat), ...seated.filter(player => player.seat <= dealer.seat)];
  for (let i = 0; i < 2; i++) {
    for (const player of order) player.cards.push(room.deck.pop());
  }
  event(room, "Hand " + room.round + " dealt · " + dealer.name + " is dealer.");
  setTurn(room, order[0], now);
}

function view(room, viewer, now) {
  return {
    code: room.code, seats: room.seats, seconds: room.seconds, round: room.round,
    stage: stages[room.stage] ?? (room.result ? "Result" : "Lobby"),
    turn: room.turn, turnId: room.turnId, deadline: room.deadline, now,
    host: room.host, dealer: room.dealer, you: viewer.seat,
    board: room.board, cashAwards: [...viewer.awards], history: room.history, result: room.result,
    players: room.players.map(player => ({
      seat: player.seat, name: player.name, wins: player.wins, online: online(player, now), folded: player.folded,
      cardCount: player.cards.length,
      cards: player === viewer || (room.result?.showdown && !player.folded) ? player.cards : []
    }))
  };
}

export function makeRoomCode() {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from({length: 6}, () => alphabet[randomInt(alphabet.length)]).join("");
}

export function runCommand(input, now = Date.now(), storage = rooms, assignedCode) {
  const {action, name, token, turnId} = input;
  const code = typeof input.code === "string" ? input.code.trim().toUpperCase() : "";
  for (const [key, room] of storage) {
    if (now - room.lastSeen > roomLifetime) storage.delete(key);
  }

  if (action === "create") {
    ensure(storage.size < 16, "The server has too many open rooms.");
    const seats = Number(input.seats);
    const seconds = Number(input.seconds);
    ensure(Number.isInteger(seats) && seats >= 2 && seats <= 6 && [20, 35, 60].includes(seconds), "Choose valid room settings.");
    let newCode = assignedCode ?? makeRoomCode();
    while (!assignedCode && storage.has(newCode)) newCode = makeRoomCode();
    ensure(!storage.has(newCode), "That room code is already active.");
    const room = {
      code: newCode, id: randomBytes(16).toString("hex"), seats, seconds, players: [], nextSeat: 1, host: 1,
      dealer: null, round: 0, stage: -1, board: [], checked: new Set(),
      turnId: 0, turn: null, deadline: null, history: [], result: null, lastSeen: now
    };
    const player = addPlayer(room, name, input.device, now);
    event(room, player.name + " opened the table.");
    storage.set(newCode, room);
    return {token: player.token, room: view(room, player, now)};
  }

  const room = storage.get(code);
  ensure(room, "That room is closed or the code is incorrect.");
  if (action === "join") {
    tick(room, now);
    cleanSeats(room, now);
    ensure(room.stage < 0, "A hand is in progress. Join after the result.");
    ensure(room.players.length < room.seats, "This table is full.");
    const player = addPlayer(room, name, input.device, now);
    room.lastSeen = now;
    updateHost(room, now);
    event(room, player.name + " joined.");
    return {token: player.token, room: view(room, player, now)};
  }

  const player = room.players.find(candidate => !candidate.left && candidate.token === token);
  ensure(player, "Your seat expired. Join the room again.");
  player.seen = room.lastSeen = now;
  tick(room, now);
  cleanSeats(room, now);
  updateHost(room, now);

  switch (action) {
    case "state":
      if (Array.isArray(input.savedAwards)) {
        for (const award of input.savedAwards.slice(0, 32)) player.awards.delete(award);
      }
      break;
    case "deal":
      ensure(room.host === player.seat, "Only the host can deal.");
      ensure(input.round === room.round, "This hand was already dealt.");
      start(room, now);
      break;
    case "check":
    case "fold":
      ensure(room.turn === player.seat && room.turnId === turnId, "That turn has ended.");
      act(room, player, action, now);
      break;
    case "leave":
      player.left = true;
      event(room, player.name + " left the table.");
      if (room.stage >= 0 && player.cards.length && !player.folded) {
        player.folded = true;
        if (activePlayers(room).length === 1 || room.turn === player.seat) advance(room, player.seat, now);
      }
      updateHost(room, now);
      return {};
    default:
      throw new GameError("Unknown table action.");
  }
  return {room: view(room, player, now)};
}
