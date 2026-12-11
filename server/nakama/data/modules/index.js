"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};

// src/match.ts
var OpCode = {
  // Client → Server
  UPDATE_PLAYER: 0,
  UPDATE_PLAYER_NAME: 1,
  READY_TO_CONNECT: 2,
  DISCONNECT_STREAM: 3,
  CONNECT_TO_COMPUTER: 4,
  DISCONNECT_FROM_COMPUTER: 5,
  STOP_SCREEN_SHARE: 6,
  CONNECT_TO_WHITEBOARD: 7,
  DISCONNECT_FROM_WHITEBOARD: 8,
  VIDEO_CONNECTED: 9,
  ADD_CHAT_MESSAGE: 10,
  SEND_ROOM_DATA: 11,
  UPDATE_STATUS: 12,
  UPDATE_JOB_TITLE: 13,
  // Server → Client only
  FULL_STATE: 50,
  PLAYER_ADDED: 51,
  PLAYER_REMOVED: 52,
  PLAYER_UPDATED: 53,
  COMPUTER_USER_ADDED: 54,
  COMPUTER_USER_REMOVED: 55,
  WHITEBOARD_USER_ADDED: 56,
  WHITEBOARD_USER_REMOVED: 57,
  CHAT_MESSAGE_ADDED: 58
};
function generateRoomId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let r = "";
  for (let i = 0; i < 12; i++) r += chars[Math.floor(Math.random() * chars.length)];
  return r;
}
function send(dispatcher, opCode, data, presences) {
  if (presences === void 0) presences = null;
  dispatcher.broadcastMessage(opCode, JSON.stringify(data), presences);
}
var matchInit = (_ctx, _logger, _nk, params) => {
  var _a, _b, _c;
  const name = (_a = params["name"]) != null ? _a : "Public Lobby";
  const description = (_b = params["description"]) != null ? _b : "";
  const password = (_c = params["password"]) != null ? _c : null;
  const isPublic = params["isPublic"] === "true";
  const computers = {};
  for (let i = 0; i < 5; i++) computers[String(i)] = { connectedUser: [] };
  const whiteboards = {};
  for (let i = 0; i < 3; i++) whiteboards[String(i)] = { roomId: generateRoomId(), connectedUser: [] };
  const state = { players: {}, computers: computers, whiteboards: whiteboards, chatMessages: [], name: name, description: description, password: password, isPublic: isPublic };
  const label = JSON.stringify({ name: name, description: description, hasPassword: !!password, public: isPublic });
  return { state: state, tickRate: 5, label: label };
};
var matchJoinAttempt = (_ctx, _logger, nk, _dispatcher, _tick, state, _presence, metadata) => {
  if (state.password) {
    const incoming = metadata["password"];
    if (!incoming) return { state: state, accept: false, rejectMessage: "Password is required" };
    if (!nk.bcryptCompare(incoming, state.password)) return { state: state, accept: false, rejectMessage: "Password is incorrect" };
  }
  return { state: state, accept: true };
};
var matchJoin = (_ctx, _logger, _nk, dispatcher, _tick, state, presences) => {
  for (const p of presences) {
    state.players[p.sessionId] = {
      userId: p.userId,
      name: "",
      x: 705,
      y: 500,
      anim: "adam_idle_down",
      readyToConnect: false,
      videoConnected: false,
      status: "available",
      jobTitle: ""
    };
    send(dispatcher, OpCode.SEND_ROOM_DATA, { id: p.sessionId, name: state.name, description: state.description }, [p]);
    send(dispatcher, OpCode.FULL_STATE, {
      players: state.players,
      computers: state.computers,
      whiteboards: state.whiteboards,
      chatMessages: state.chatMessages,
      mySessionId: p.sessionId
    }, [p]);
    send(dispatcher, OpCode.PLAYER_ADDED, { sessionId: p.sessionId, player: state.players[p.sessionId] });
  }
  return { state: state };
};
var matchLeave = (_ctx, _logger, _nk, dispatcher, _tick, state, presences) => {
  for (const p of presences) {
    delete state.players[p.sessionId];
    for (const comp of Object.values(state.computers)) comp.connectedUser = comp.connectedUser.filter((id) => id !== p.sessionId);
    for (const wb of Object.values(state.whiteboards)) wb.connectedUser = wb.connectedUser.filter((id) => id !== p.sessionId);
    send(dispatcher, OpCode.PLAYER_REMOVED, { sessionId: p.sessionId });
  }
  return { state: state };
};
var matchLoop = (_ctx, _logger, _nk, dispatcher, _tick, state, messages) => {
  var _a;
  for (const msg of messages) {
    const sid = msg.sender.sessionId;
    let data = {};
    try {
      data = JSON.parse(msg.data);
    } catch (e) {
      continue;
    }
    switch (msg.opCode) {
      case OpCode.UPDATE_PLAYER: {
        const p = state.players[sid];
        if (!p) break;
        const changes = [];
        if (data.x !== void 0 && p.x !== data.x) {
          p.x = data.x;
          changes.push({ field: "x", value: data.x });
        }
        if (data.y !== void 0 && p.y !== data.y) {
          p.y = data.y;
          changes.push({ field: "y", value: data.y });
        }
        if (data.anim !== void 0 && p.anim !== data.anim) {
          p.anim = data.anim;
          changes.push({ field: "anim", value: data.anim });
        }
        for (const c of changes) send(dispatcher, OpCode.PLAYER_UPDATED, __spreadValues({ sessionId: sid }, c));
        break;
      }
      case OpCode.UPDATE_PLAYER_NAME: {
        const p = state.players[sid];
        if (!p || !data.name) break;
        p.name = data.name;
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "name", value: data.name });
        break;
      }
      case OpCode.UPDATE_STATUS: {
        const p = state.players[sid];
        if (!p || !data.status) break;
        p.status = data.status;
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "status", value: data.status });
        break;
      }
      case OpCode.UPDATE_JOB_TITLE: {
        const p = state.players[sid];
        if (!p) break;
        p.jobTitle = (_a = data.jobTitle) != null ? _a : "";
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "jobTitle", value: p.jobTitle });
        break;
      }
      case OpCode.READY_TO_CONNECT: {
        const p = state.players[sid];
        if (!p) break;
        p.readyToConnect = true;
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "readyToConnect", value: true });
        break;
      }
      case OpCode.VIDEO_CONNECTED: {
        const p = state.players[sid];
        if (!p) break;
        p.videoConnected = true;
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "videoConnected", value: true });
        break;
      }
      case OpCode.CONNECT_TO_COMPUTER: {
        const comp = state.computers[data.computerId];
        if (!comp || comp.connectedUser.includes(sid)) break;
        comp.connectedUser.push(sid);
        send(dispatcher, OpCode.COMPUTER_USER_ADDED, { computerId: data.computerId, sessionId: sid });
        break;
      }
      case OpCode.DISCONNECT_FROM_COMPUTER: {
        const comp = state.computers[data.computerId];
        if (!comp) break;
        comp.connectedUser = comp.connectedUser.filter((id) => id !== sid);
        send(dispatcher, OpCode.COMPUTER_USER_REMOVED, { computerId: data.computerId, sessionId: sid });
        break;
      }
      case OpCode.STOP_SCREEN_SHARE:
        send(dispatcher, OpCode.STOP_SCREEN_SHARE, { clientId: sid, computerId: data.computerId });
        break;
      case OpCode.CONNECT_TO_WHITEBOARD: {
        const wb = state.whiteboards[data.whiteboardId];
        if (!wb || wb.connectedUser.includes(sid)) break;
        wb.connectedUser.push(sid);
        send(dispatcher, OpCode.WHITEBOARD_USER_ADDED, { whiteboardId: data.whiteboardId, sessionId: sid });
        break;
      }
      case OpCode.DISCONNECT_FROM_WHITEBOARD: {
        const wb = state.whiteboards[data.whiteboardId];
        if (!wb) break;
        wb.connectedUser = wb.connectedUser.filter((id) => id !== sid);
        send(dispatcher, OpCode.WHITEBOARD_USER_REMOVED, { whiteboardId: data.whiteboardId, sessionId: sid });
        break;
      }
      case OpCode.ADD_CHAT_MESSAGE: {
        const p = state.players[sid];
        if (!p || !data.content) break;
        const chatMsg = { author: p.name || sid, createdAt: Date.now(), content: data.content };
        state.chatMessages.push(chatMsg);
        if (state.chatMessages.length > 50) state.chatMessages.shift();
        send(dispatcher, OpCode.CHAT_MESSAGE_ADDED, chatMsg);
        send(dispatcher, OpCode.ADD_CHAT_MESSAGE, { clientId: sid, content: data.content });
        break;
      }
      case OpCode.DISCONNECT_STREAM:
        send(dispatcher, OpCode.DISCONNECT_STREAM, { clientId: sid });
        break;
    }
  }
  return { state: state };
};
var matchTerminate = (_ctx, _l, _nk, _d, _t, state) => ({ state: state });
var matchSignal = (_ctx, _l, _nk, _d, _t, state) => ({ state: state });

// src/index.ts
var PROFILE_COLLECTION = "player_profiles";
var PROFILE_KEY = "profile";
var rpcFindOrCreatePublic = (_ctx, logger, nk, _payload) => {
  const matches = nk.matchList(10, true, void 0, 0, 100, "*");
  const pub = matches.find((m) => {
    var _a;
    try {
      return JSON.parse((_a = m.label) != null ? _a : "{}").public === true;
    } catch (e) {
      return false;
    }
  });
  if (pub) {
    logger.info(`Reusing public match: ${pub.matchId}`);
    return JSON.stringify({ matchId: pub.matchId });
  }
  const matchId = nk.matchCreate("workverse", {
    name: "Public Lobby",
    description: "For making friends and familiarizing yourself with the controls",
    isPublic: "true"
  });
  logger.info(`Created public match: ${matchId}`);
  return JSON.stringify({ matchId: matchId });
};
var rpcCreateCustomMatch = (_ctx, logger, nk, payload) => {
  if (!payload) throw new Error("Missing payload");
  const data = JSON.parse(payload);
  const params = { name: data.name, description: data.description, isPublic: "false" };
  if (data.password) params.password = nk.bcryptHash(data.password);
  const matchId = nk.matchCreate("workverse", params);
  logger.info(`Created custom match: ${matchId}`);
  return JSON.stringify({ matchId: matchId });
};
var rpcListCustomMatches = (_ctx, _logger, nk, _payload) => {
  const matches = nk.matchList(10, true, void 0, 0, 100, "*");
  const custom = matches.filter((m) => {
    var _a;
    try {
      return JSON.parse((_a = m.label) != null ? _a : "{}").public !== true;
    } catch (e) {
      return false;
    }
  }).map((m) => {
    var _a;
    let meta = {};
    try {
      meta = JSON.parse((_a = m.label) != null ? _a : "{}");
    } catch (e) {
    }
    return { roomId: m.matchId, clients: m.size, metadata: meta };
  });
  return JSON.stringify(custom);
};
var rpcSaveProfile = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error("Missing payload");
  var data = JSON.parse(payload);
  var val = {};
  val.name = data.name;
  val.jobTitle = data.jobTitle;
  val.avatarKey = data.avatarKey;
  nk.storageWrite([{
    collection: PROFILE_COLLECTION,
    key: PROFILE_KEY,
    userId: ctx.userId,
    value: val,
    permissionRead: 1,
    permissionWrite: 1
  }]);
  logger.info("Saved profile for user " + ctx.userId);
  return JSON.stringify({ success: true });
};
var rpcLoadProfile = (ctx, _logger, nk, _payload) => {
  const result = nk.storageRead([{
    collection: PROFILE_COLLECTION,
    key: PROFILE_KEY,
    userId: ctx.userId
  }]);
  if (result && result.length > 0) return JSON.stringify(result[0].value);
  return JSON.stringify({});
};
function InitModule(_ctx, logger, _nk, initializer) {
  initializer.registerMatch("workverse", {
    matchInit: matchInit,
    matchJoinAttempt: matchJoinAttempt,
    matchJoin: matchJoin,
    matchLeave: matchLeave,
    matchLoop: matchLoop,
    matchTerminate: matchTerminate,
    matchSignal: matchSignal
  });
  initializer.registerRpc("find_or_create_public", rpcFindOrCreatePublic);
  initializer.registerRpc("create_custom_match", rpcCreateCustomMatch);
  initializer.registerRpc("list_custom_matches", rpcListCustomMatches);
  initializer.registerRpc("save_profile", rpcSaveProfile);
  initializer.registerRpc("load_profile", rpcLoadProfile);
  logger.info("Workverse Nakama module loaded");
}
globalThis["InitModule"] = InitModule;
