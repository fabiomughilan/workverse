"use strict";
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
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
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

// src/maps.ts
var DEFAULT_MAP_ID = "office";
var MAP_IDS = ["office", "open-floor", "campus", "team"];
function isMapId(id) {
  return typeof id === "string" && MAP_IDS.indexOf(id) !== -1;
}

// src/teams.ts
var SYSTEM_USER = "00000000-0000-0000-0000-000000000000";
var TEAM_COLLECTION = "teams";
var TEAM_CODE_COLLECTION = "team_codes";
var TEAM_MEMBER_COLLECTION = "team_members";
var PROFILE_COLLECTION = "player_profiles";
var PROFILE_KEY = "profile";
var MAX_PAGES = 20;
var MAX_TITLE_LENGTH = 80;
var MAX_HIERARCHY_DEPTH = 50;
function forRole(team, role) {
  return role === "member" ? __spreadProps(__spreadValues({}, team), { inviteCode: "" }) : team;
}
var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
  let code = "";
  for (let i = 0; i < 8; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}
function memberKey(teamId, userId) {
  return `${teamId}:${userId}`;
}
function readTeam(nk, teamId) {
  const res = nk.storageRead([{ collection: TEAM_COLLECTION, key: teamId, userId: SYSTEM_USER }]);
  return res && res.length > 0 ? res[0].value : null;
}
function readMembership(nk, teamId, userId) {
  const res = nk.storageRead([{ collection: TEAM_MEMBER_COLLECTION, key: memberKey(teamId, userId), userId: SYSTEM_USER }]);
  return res && res.length > 0 ? res[0].value : null;
}
function requireMember(nk, teamId, userId) {
  if (!teamId) throw new Error("Choose a team first");
  const membership = readMembership(nk, teamId, userId);
  if (!membership) throw new Error("You are not a member of this team");
  return membership;
}
function requireRole(nk, teamId, userId, roles) {
  const membership = requireMember(nk, teamId, userId);
  if (!roles.includes(membership.role)) throw new Error("Your team role does not allow this");
  return membership;
}
function listMembers(nk, teamId) {
  const out = [];
  let cursor = void 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = cursor ? nk.storageList(null, TEAM_MEMBER_COLLECTION, 100, cursor) : nk.storageList(null, TEAM_MEMBER_COLLECTION, 100);
    for (const obj of res.objects) {
      const m = obj.value;
      if (m.teamId === teamId) out.push(m);
    }
    if (!res.cursor) break;
    cursor = res.cursor;
  }
  return out;
}
function readProfile(nk, userId) {
  const res = nk.storageRead([{ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId }]);
  return res && res.length > 0 ? res[0].value : {};
}
function writeTeam(nk, team) {
  nk.storageWrite([{ collection: TEAM_COLLECTION, key: team.id, userId: SYSTEM_USER, value: team, permissionRead: 2, permissionWrite: 0 }]);
}
function writeMembership(nk, m) {
  nk.storageWrite([{ collection: TEAM_MEMBER_COLLECTION, key: memberKey(m.teamId, m.userId), userId: SYSTEM_USER, value: m, permissionRead: 2, permissionWrite: 0 }]);
}
var USER_TEAMS_COLLECTION = "user_teams";
function writeUserTeamIds(nk, userId, teamIds) {
  nk.storageWrite([{ collection: USER_TEAMS_COLLECTION, key: userId, userId: SYSTEM_USER, value: { teamIds }, permissionRead: 0, permissionWrite: 0 }]);
}
function scanMembershipsOf(nk, userId) {
  const out = [];
  let cursor = void 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = cursor ? nk.storageList(null, TEAM_MEMBER_COLLECTION, 100, cursor) : nk.storageList(null, TEAM_MEMBER_COLLECTION, 100);
    for (const obj of res.objects) {
      const m = obj.value;
      if (m.userId === userId) out.push(m);
    }
    if (!res.cursor) break;
    cursor = res.cursor;
  }
  return out;
}
function readUserTeamIds(nk, userId) {
  var _a, _b;
  const res = nk.storageRead([{ collection: USER_TEAMS_COLLECTION, key: userId, userId: SYSTEM_USER }]);
  if (res && res.length > 0) return (_b = (_a = res[0].value) == null ? void 0 : _a.teamIds) != null ? _b : [];
  const teamIds = scanMembershipsOf(nk, userId).map((m) => m.teamId);
  writeUserTeamIds(nk, userId, teamIds);
  return teamIds;
}
function addUserTeam(nk, userId, teamId) {
  const ids = readUserTeamIds(nk, userId);
  if (!ids.includes(teamId)) writeUserTeamIds(nk, userId, [...ids, teamId]);
}
function removeUserTeam(nk, userId, teamId) {
  const ids = readUserTeamIds(nk, userId);
  writeUserTeamIds(nk, userId, ids.filter((id) => id !== teamId));
}
function writeCode(nk, code, teamId) {
  nk.storageWrite([{ collection: TEAM_CODE_COLLECTION, key: code, userId: SYSTEM_USER, value: { teamId }, permissionRead: 2, permissionWrite: 0 }]);
}
function readCodeTeam(nk, code) {
  var _a;
  const res = nk.storageRead([{ collection: TEAM_CODE_COLLECTION, key: code, userId: SYSTEM_USER }]);
  return res && res.length > 0 ? (_a = res[0].value) == null ? void 0 : _a.teamId : null;
}
function parse(payload) {
  if (!payload) throw new Error("Missing payload");
  return JSON.parse(payload);
}
var rpcCreateTeam = (ctx, logger, nk, payload) => {
  var _a, _b;
  const data = parse(payload);
  const name = ((_a = data.name) != null ? _a : "").trim();
  if (!name || name.length > 60) throw new Error("Team name must be 1 to 60 characters");
  if (data.mapId !== void 0 && !isMapId(data.mapId)) throw new Error("Unknown map");
  const team = {
    id: nk.uuidv4(),
    name,
    inviteCode: newCode(),
    createdBy: ctx.userId,
    createdAt: Date.now(),
    mapId: (_b = data.mapId) != null ? _b : DEFAULT_MAP_ID
  };
  writeTeam(nk, team);
  writeCode(nk, team.inviteCode, team.id);
  writeMembership(nk, { teamId: team.id, userId: ctx.userId, role: "owner", joinedAt: Date.now() });
  addUserTeam(nk, ctx.userId, team.id);
  logger.info(`Created team ${team.id} for user ${ctx.userId}`);
  return JSON.stringify({ team, role: "owner" });
};
var rpcListMyTeams = (ctx, _logger, nk, _payload) => {
  const teamIds = readUserTeamIds(nk, ctx.userId);
  const teams = teamIds.map((teamId) => {
    const membership = readMembership(nk, teamId, ctx.userId);
    const team = membership ? readTeam(nk, teamId) : null;
    return team && membership ? { team: forRole(team, membership.role), role: membership.role } : null;
  }).filter((t) => t !== null).sort((a, b) => a.team.name.localeCompare(b.team.name));
  return JSON.stringify(teams);
};
var rpcJoinTeam = (ctx, _logger, nk, payload) => {
  var _a;
  const data = parse(payload);
  const code = ((_a = data.code) != null ? _a : "").trim().toUpperCase();
  const teamId = code ? readCodeTeam(nk, code) : null;
  const team = teamId ? readTeam(nk, teamId) : null;
  if (!team) throw new Error("That invite code is not valid");
  const existing = readMembership(nk, team.id, ctx.userId);
  const role = existing ? existing.role : "member";
  if (!existing) {
    writeMembership(nk, { teamId: team.id, userId: ctx.userId, role, joinedAt: Date.now() });
    addUserTeam(nk, ctx.userId, team.id);
  }
  return JSON.stringify({ team: forRole(team, role), role });
};
var rpcListTeamMembers = (ctx, _logger, nk, payload) => {
  const { teamId } = parse(payload);
  requireMember(nk, teamId != null ? teamId : "", ctx.userId);
  const rows = listMembers(nk, teamId).map((m) => {
    var _a, _b, _c;
    const profile = readProfile(nk, m.userId);
    return {
      userId: m.userId,
      role: m.role,
      name: profile.name || "Someone",
      photo: (_a = profile.photo) != null ? _a : "",
      jobTitle: (_b = m.jobTitle) != null ? _b : "",
      managerId: (_c = m.managerId) != null ? _c : ""
    };
  });
  const names = new Map(rows.map((r) => [r.userId, r.name]));
  const members = rows.map((r) => {
    var _a;
    return __spreadProps(__spreadValues({}, r), { managerName: r.managerId ? (_a = names.get(r.managerId)) != null ? _a : "" : "" });
  });
  const order = { owner: 0, admin: 1, member: 2 };
  members.sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));
  return JSON.stringify(members);
};
var rpcUpdateMemberDetails = (ctx, _logger, nk, payload) => {
  var _a, _b, _c, _d;
  const data = parse(payload);
  if (!data.teamId || !data.userId) throw new Error("Missing team or member");
  requireRole(nk, data.teamId, ctx.userId, ["owner", "admin"]);
  const target = readMembership(nk, data.teamId, data.userId);
  if (!target) throw new Error("That person is not in this team");
  const title = ((_b = (_a = data.jobTitle) != null ? _a : target.jobTitle) != null ? _b : "").trim();
  if (title.length > MAX_TITLE_LENGTH) throw new Error("Job title must be 80 characters or fewer");
  let manager = (_c = target.managerId) != null ? _c : "";
  if (data.managerId !== void 0) {
    manager = data.managerId.trim();
    if (manager === data.userId) throw new Error("Someone cannot manage themselves");
    if (manager) {
      if (!readMembership(nk, data.teamId, manager)) throw new Error("The manager must be in this team");
      let current = manager;
      for (let step = 0; current && step < MAX_HIERARCHY_DEPTH; step++) {
        if (current === data.userId) throw new Error("That would make a reporting loop");
        current = (_d = readMembership(nk, data.teamId, current)) == null ? void 0 : _d.managerId;
      }
    }
  }
  writeMembership(nk, __spreadProps(__spreadValues({}, target), { jobTitle: title, managerId: manager || void 0 }));
  return JSON.stringify({ success: true });
};
var rpcSetMemberRole = (ctx, _logger, nk, payload) => {
  const { teamId, userId, role } = parse(payload);
  if (!teamId || !userId) throw new Error("Missing team or member");
  if (role !== "admin" && role !== "member") throw new Error("Role must be admin or member");
  requireRole(nk, teamId, ctx.userId, ["owner"]);
  const target = readMembership(nk, teamId, userId);
  if (!target) throw new Error("That person is not in this team");
  if (target.role === "owner") throw new Error("The owner\u2019s role cannot be changed");
  writeMembership(nk, __spreadProps(__spreadValues({}, target), { role }));
  return JSON.stringify({ success: true });
};
var rpcRemoveMember = (ctx, _logger, nk, payload) => {
  const { teamId, userId } = parse(payload);
  if (!teamId || !userId) throw new Error("Missing team or member");
  const caller = requireRole(nk, teamId, ctx.userId, ["owner", "admin"]);
  const target = readMembership(nk, teamId, userId);
  if (!target) throw new Error("That person is not in this team");
  if (target.role === "owner") throw new Error("The owner cannot be removed");
  if (caller.role === "admin" && target.role === "admin") throw new Error("Only the owner can remove an admin");
  nk.storageDelete([{ collection: TEAM_MEMBER_COLLECTION, key: memberKey(teamId, userId), userId: SYSTEM_USER }]);
  removeUserTeam(nk, userId, teamId);
  for (const report of listMembers(nk, teamId)) {
    if (report.managerId === userId) writeMembership(nk, __spreadProps(__spreadValues({}, report), { managerId: void 0 }));
  }
  return JSON.stringify({ success: true });
};
function mapIdOfTeam(nk, teamId) {
  const team = readTeam(nk, teamId);
  return team && isMapId(team.mapId) ? team.mapId : DEFAULT_MAP_ID;
}
var rpcSetTeamMap = (ctx, _logger, nk, payload) => {
  const { teamId, mapId } = parse(payload);
  requireRole(nk, teamId != null ? teamId : "", ctx.userId, ["owner", "admin"]);
  if (!isMapId(mapId)) throw new Error("Unknown map");
  const team = readTeam(nk, teamId);
  if (!team) throw new Error("Team not found");
  const updated = __spreadProps(__spreadValues({}, team), { mapId });
  writeTeam(nk, updated);
  return JSON.stringify(updated);
};
var rpcResetInviteCode = (ctx, _logger, nk, payload) => {
  const { teamId } = parse(payload);
  requireRole(nk, teamId != null ? teamId : "", ctx.userId, ["owner", "admin"]);
  const team = readTeam(nk, teamId);
  if (!team) throw new Error("Team not found");
  nk.storageDelete([{ collection: TEAM_CODE_COLLECTION, key: team.inviteCode, userId: SYSTEM_USER }]);
  const updated = __spreadProps(__spreadValues({}, team), { inviteCode: newCode() });
  writeTeam(nk, updated);
  writeCode(nk, updated.inviteCode, updated.id);
  return JSON.stringify(updated);
};

// src/roomMeetings.ts
var ROOM_ID = /^[a-z][\w-]{0,39}$/i;
function leaveMeeting(meetings, sessionId, except) {
  for (const roomId of Object.keys(meetings)) {
    if (roomId === except || !meetings[roomId].members[sessionId]) continue;
    delete meetings[roomId].members[sessionId];
    if (Object.keys(meetings[roomId].members).length === 0) delete meetings[roomId];
    return true;
  }
  return false;
}
function renameMember(meetings, from, to) {
  for (const meeting of Object.values(meetings)) {
    if (!meeting.members[from]) continue;
    meeting.members[to] = meeting.members[from];
    delete meeting.members[from];
    return true;
  }
  return false;
}
function updateMeeting(meetings, sessionId, data, newBoardId) {
  if (data.roomId === null) return leaveMeeting(meetings, sessionId);
  if (typeof data.roomId !== "string" || !ROOM_ID.test(data.roomId)) return false;
  leaveMeeting(meetings, sessionId, data.roomId);
  if (!Object.prototype.hasOwnProperty.call(meetings, data.roomId)) {
    meetings[data.roomId] = { startedAt: Date.now(), boardId: newBoardId(), members: {} };
  }
  meetings[data.roomId].members[sessionId] = {
    mic: data.mic === true,
    camera: data.camera === true,
    screen: data.screen === true,
    board: data.board === true
  };
  return true;
}

// src/desks.ts
var DESK_COLLECTION = "team_desks";
var DESK_ID = /^[a-z_]{1,30}:\d{1,6}(,\d{1,6})?$/;
var SAVE_TRIES = 3;
function isDeskId(v) {
  return typeof v === "string" && DESK_ID.test(v);
}
function readRecord(nk, teamId) {
  var _a;
  const res = nk.storageRead([{ collection: DESK_COLLECTION, key: teamId, userId: SYSTEM_USER }]);
  return res && res.length > 0 ? { desks: (_a = res[0].value.desks) != null ? _a : {}, version: res[0].version } : { desks: {}, version: "*" };
}
function withOwners(nk, teamId, desks) {
  const userIds = Object.values(desks);
  if (!userIds.length) return {};
  const members = nk.storageRead(userIds.map((id) => ({ collection: TEAM_MEMBER_COLLECTION, key: memberKey(teamId, id), userId: SYSTEM_USER })));
  const profiles = nk.storageRead(userIds.map((id) => ({ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId: id })));
  const out = {};
  for (const deskId of Object.keys(desks)) {
    const userId = desks[deskId];
    if (!members.some((m) => m.value.userId === userId)) continue;
    const profile = profiles.find((p) => p.userId === userId);
    out[deskId] = { userId, name: (profile == null ? void 0 : profile.value.name) || "Someone" };
  }
  return out;
}
function readDesks(nk, teamId) {
  return withOwners(nk, teamId, readRecord(nk, teamId).desks);
}
function changeDesk(nk, teamId, userId, deskId) {
  for (let attempt = 1; ; attempt++) {
    const { desks, version } = readRecord(nk, teamId);
    const current = withOwners(nk, teamId, desks);
    if (deskId && current[deskId]) return current;
    const next = {};
    for (const id of Object.keys(current)) if (current[id].userId !== userId) next[id] = current[id].userId;
    if (deskId) next[deskId] = userId;
    try {
      nk.storageWrite([{ collection: DESK_COLLECTION, key: teamId, userId: SYSTEM_USER, value: { desks: next }, version, permissionRead: 0, permissionWrite: 0 }]);
      return withOwners(nk, teamId, next);
    } catch (e) {
      if (attempt === SAVE_TRIES) throw e;
    }
  }
}

// src/match.ts
var MATCH_TICK_RATE = 10;
var PUBLIC_CLOSE_AFTER_TICKS = 30 * MATCH_TICK_RATE;
var PUBLIC_OFFICE_CAP = 100;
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
  // Client sends { to }. The server answers both people with { from, to, blocked }.
  WAVE: 14,
  // Client sends { deskId }, or null to give up the desk they have. The server answers with DESKS.
  CLAIM_DESK: 15,
  // Client sends { roomId, mic, camera, screen, board } to join a meeting room's meeting or change what
  // it shares there, or { roomId: null } to leave. The server answers everyone with MEETINGS.
  MEETING: 16,
  // Client sends { to } when it declines or cancels a call. Only that person gets DISCONNECT_STREAM.
  END_CALL: 17,
  // Server → Client only
  FULL_STATE: 50,
  // Positions of every player that moved since the last tick: { players: [{ sessionId, x, y, anim }] }
  SNAPSHOT: 60,
  // Who has which desk: { desks: { [deskId]: { userId, name } } }
  DESKS: 61,
  // The meetings going on now: { now, meetings: { [roomId]: Meeting } }
  MEETINGS: 62,
  PLAYER_ADDED: 51,
  PLAYER_REMOVED: 52,
  PLAYER_UPDATED: 53,
  COMPUTER_USER_ADDED: 54,
  COMPUTER_USER_REMOVED: 55,
  WHITEBOARD_USER_ADDED: 56,
  WHITEBOARD_USER_REMOVED: 57,
  CHAT_MESSAGE_ADDED: 58
};
var MAX_COMPUTERS = 32;
var MAX_WHITEBOARDS = 8;
var STATUS_TEXT_MAX = 60;
var WAVE_GAP_TICKS = 2 * MATCH_TICK_RATE;
var DESK_GAP_TICKS = MATCH_TICK_RATE / 2;
function generateRoomId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let r = "";
  for (let i = 0; i < 12; i++) r += chars[Math.floor(Math.random() * chars.length)];
  return r;
}
function send(dispatcher, opCode, data, presences = null) {
  dispatcher.broadcastMessage(opCode, JSON.stringify(data), presences);
}
function sendMeetings(dispatcher, state) {
  send(dispatcher, OpCode.MEETINGS, { now: Date.now(), meetings: state.meetings });
}
var matchInit = (_ctx, _logger, _nk, params) => {
  var _a, _b, _c, _d;
  const name = (_a = params["name"]) != null ? _a : "Public Lobby";
  const description = (_b = params["description"]) != null ? _b : "";
  const password = (_c = params["password"]) != null ? _c : null;
  const isPublic = params["isPublic"] === "true";
  const teamId = (_d = params["teamId"]) != null ? _d : "";
  const mapId = isMapId(params["mapId"]) ? params["mapId"] : DEFAULT_MAP_ID;
  const computers = {};
  for (let i = 0; i < MAX_COMPUTERS; i++) computers[String(i)] = { connectedUser: [] };
  const whiteboards = {};
  for (let i = 0; i < MAX_WHITEBOARDS; i++) whiteboards[String(i)] = { roomId: generateRoomId(), connectedUser: [] };
  const state = { teamId, players: {}, computers, whiteboards, chatMessages: [], name, description, password, isPublic, mapId, emptyTicks: 0, moved: {}, presences: {}, lastWaveTick: {}, desks: {}, lastDeskTick: {}, meetings: {}, returning: {} };
  const label = JSON.stringify({ name, description, hasPassword: !!password, public: isPublic, teamId, mapId });
  return { state, tickRate: MATCH_TICK_RATE, label };
};
var matchJoinAttempt = (_ctx, _logger, nk, _dispatcher, _tick, state, presence, metadata) => {
  var _a;
  if (!readMembership(nk, state.teamId, presence.userId)) {
    return { state, accept: false, rejectMessage: "You are not a member of this team" };
  }
  const was = metadata["was"];
  const returning = typeof was === "string" && ((_a = state.players[was]) == null ? void 0 : _a.userId) === presence.userId;
  if (state.isPublic && !returning && Object.keys(state.players).length >= PUBLIC_OFFICE_CAP) {
    return { state, accept: false, rejectMessage: "This office is full. Try again in a moment." };
  }
  if (state.password) {
    const incoming = metadata["password"];
    if (!incoming) return { state, accept: false, rejectMessage: "Password is required" };
    if (!nk.bcryptCompare(incoming, state.password)) return { state, accept: false, rejectMessage: "Password is incorrect" };
  }
  if (returning) state.returning[presence.sessionId] = was;
  return { state, accept: true };
};
function leaveItems(dispatcher, state, sid) {
  for (const id of Object.keys(state.computers)) {
    const comp = state.computers[id];
    if (!comp.connectedUser.includes(sid)) continue;
    comp.connectedUser = comp.connectedUser.filter((user) => user !== sid);
    send(dispatcher, OpCode.COMPUTER_USER_REMOVED, { computerId: id, sessionId: sid });
  }
  for (const id of Object.keys(state.whiteboards)) {
    const wb = state.whiteboards[id];
    if (!wb.connectedUser.includes(sid)) continue;
    wb.connectedUser = wb.connectedUser.filter((user) => user !== sid);
    send(dispatcher, OpCode.WHITEBOARD_USER_REMOVED, { whiteboardId: id, sessionId: sid });
  }
}
function forget(state, sid) {
  delete state.players[sid];
  delete state.presences[sid];
  delete state.lastWaveTick[sid];
  delete state.lastDeskTick[sid];
}
var matchJoin = (_ctx, logger, nk, dispatcher, _tick, state, presences) => {
  try {
    state.desks = readDesks(nk, state.teamId);
  } catch (e) {
    logger.error(`Could not read desks: ${e}`);
  }
  for (const p of presences) {
    const was = state.returning[p.sessionId];
    delete state.returning[p.sessionId];
    const before = was ? state.players[was] : void 0;
    let inMeeting = false;
    if (before) {
      leaveItems(dispatcher, state, was);
      forget(state, was);
      inMeeting = renameMember(state.meetings, was, p.sessionId);
    }
    state.presences[p.sessionId] = p;
    state.players[p.sessionId] = before != null ? before : {
      userId: p.userId,
      name: "",
      x: 705,
      y: 500,
      anim: "adam_idle_down",
      readyToConnect: false,
      videoConnected: false,
      status: "available",
      statusNote: { text: "", until: 0 },
      jobTitle: ""
    };
    send(dispatcher, OpCode.SEND_ROOM_DATA, { id: p.sessionId, name: state.name, description: state.description }, [p]);
    send(dispatcher, OpCode.FULL_STATE, {
      players: state.players,
      computers: state.computers,
      whiteboards: state.whiteboards,
      chatMessages: state.chatMessages,
      desks: state.desks,
      meetings: state.meetings,
      now: Date.now(),
      mySessionId: p.sessionId,
      back: !!before
    }, [p]);
    if (before) send(dispatcher, OpCode.PLAYER_REMOVED, { sessionId: was, back: true });
    send(dispatcher, OpCode.PLAYER_ADDED, { sessionId: p.sessionId, player: state.players[p.sessionId], back: !!before });
    if (inMeeting) sendMeetings(dispatcher, state);
  }
  return { state };
};
var matchLeave = (_ctx, _logger, _nk, dispatcher, _tick, state, presences) => {
  for (const p of presences) {
    delete state.returning[p.sessionId];
    if (!state.players[p.sessionId]) continue;
    forget(state, p.sessionId);
    leaveItems(dispatcher, state, p.sessionId);
    send(dispatcher, OpCode.PLAYER_REMOVED, { sessionId: p.sessionId });
    if (leaveMeeting(state.meetings, p.sessionId)) sendMeetings(dispatcher, state);
  }
  return { state };
};
function matchDataText(data) {
  if (typeof data === "string") return data;
  const bytes = new Uint8Array(data);
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const c = bytes[i++];
    let cp;
    if (c < 128) cp = c;
    else if (c < 224) cp = (c & 31) << 6 | bytes[i++] & 63;
    else if (c < 240) cp = (c & 15) << 12 | (bytes[i++] & 63) << 6 | bytes[i++] & 63;
    else cp = (c & 7) << 18 | (bytes[i++] & 63) << 12 | (bytes[i++] & 63) << 6 | bytes[i++] & 63;
    if (cp < 65536) {
      out += String.fromCharCode(cp);
    } else {
      cp -= 65536;
      out += String.fromCharCode(55296 + (cp >> 10), 56320 + (cp & 1023));
    }
  }
  return out;
}
var matchLoop = (_ctx, logger, nk, dispatcher, tick, state, messages) => {
  var _a, _b;
  for (const msg of messages) {
    const sid = msg.sender.sessionId;
    let data = {};
    try {
      data = JSON.parse(matchDataText(msg.data));
    } catch (e) {
      continue;
    }
    switch (msg.opCode) {
      case OpCode.UPDATE_PLAYER: {
        const p = state.players[sid];
        if (!p) break;
        const before = p.x + "|" + p.y + "|" + p.anim;
        if (typeof data.x === "number") p.x = data.x;
        if (typeof data.y === "number") p.y = data.y;
        if (typeof data.anim === "string") p.anim = data.anim;
        if (before !== p.x + "|" + p.y + "|" + p.anim) state.moved[sid] = true;
        break;
      }
      case OpCode.UPDATE_PLAYER_NAME: {
        const p = state.players[sid];
        if (!p || !data.name) break;
        p.name = data.name;
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "name", value: data.name });
        const desk = Object.values(state.desks).find((d) => d.userId === p.userId);
        if (desk && desk.name !== data.name) {
          desk.name = data.name;
          send(dispatcher, OpCode.DESKS, { desks: state.desks });
        }
        break;
      }
      case OpCode.UPDATE_STATUS: {
        const p = state.players[sid];
        if (!p || !data.status) break;
        p.status = data.status;
        const note = (_a = data.statusNote) != null ? _a : {};
        p.statusNote = {
          text: typeof note.text === "string" ? note.text.trim().slice(0, STATUS_TEXT_MAX) : "",
          until: typeof note.until === "number" ? note.until : 0
        };
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "status", value: data.status });
        send(dispatcher, OpCode.PLAYER_UPDATED, { sessionId: sid, field: "statusNote", value: p.statusNote });
        break;
      }
      case OpCode.WAVE: {
        const target = state.players[data.to];
        const targetPresence = state.presences[data.to];
        const senderPresence = state.presences[sid];
        if (!target || !targetPresence || !senderPresence || data.to === sid) break;
        const last = state.lastWaveTick[sid];
        if (last !== void 0 && tick - last < WAVE_GAP_TICKS) break;
        state.lastWaveTick[sid] = tick;
        const blocked = target.status === "dnd";
        send(dispatcher, OpCode.WAVE, { from: sid, to: data.to, blocked }, blocked ? [senderPresence] : [senderPresence, targetPresence]);
        break;
      }
      case OpCode.CLAIM_DESK: {
        const p = state.players[sid];
        if (!p || data.deskId !== null && !isDeskId(data.deskId)) break;
        const last = state.lastDeskTick[sid];
        if (last !== void 0 && tick - last < DESK_GAP_TICKS) break;
        state.lastDeskTick[sid] = tick;
        try {
          state.desks = changeDesk(nk, state.teamId, p.userId, data.deskId);
        } catch (e) {
          logger.error(`Could not save a desk: ${e}`);
        }
        send(dispatcher, OpCode.DESKS, { desks: state.desks });
        break;
      }
      case OpCode.MEETING: {
        if (state.players[sid] && updateMeeting(state.meetings, sid, data, generateRoomId)) sendMeetings(dispatcher, state);
        break;
      }
      case OpCode.UPDATE_JOB_TITLE: {
        const p = state.players[sid];
        if (!p) break;
        p.jobTitle = (_b = data.jobTitle) != null ? _b : "";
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
      case OpCode.END_CALL: {
        const to = state.presences[data.to];
        if (to) send(dispatcher, OpCode.DISCONNECT_STREAM, { clientId: sid }, [to]);
        break;
      }
    }
  }
  const moved = Object.keys(state.moved).filter((sid) => state.players[sid]).map((sid) => ({ sessionId: sid, x: state.players[sid].x, y: state.players[sid].y, anim: state.players[sid].anim }));
  state.moved = {};
  if (moved.length) send(dispatcher, OpCode.SNAPSHOT, { players: moved });
  if (state.isPublic) {
    state.emptyTicks = Object.keys(state.players).length === 0 ? state.emptyTicks + 1 : 0;
    if (state.emptyTicks >= PUBLIC_CLOSE_AFTER_TICKS) return null;
  }
  return { state };
};
var matchTerminate = (_ctx, _l, _nk, _d, _t, state) => ({ state });
var matchSignal = (_ctx, _l, _nk, _d, _t, state) => {
  const people = [];
  for (const p of Object.values(state.players)) {
    if (!p.name || people.some((q) => q.userId === p.userId)) continue;
    people.push({ userId: p.userId, name: p.name, jobTitle: p.jobTitle, status: p.status, statusNote: p.statusNote });
  }
  return { state, data: JSON.stringify(people) };
};

// src/meetings.ts
var MEETING_COLLECTION = "meetings";
var PROFILE_COLLECTION2 = "player_profiles";
var PROFILE_KEY2 = "profile";
var MAX_PAGES2 = 20;
function isLive(m, now) {
  return !m.cancelled && m.startsAt + m.durationMin * 6e4 > now;
}
function displayName(nk, userId) {
  var _a;
  const res = nk.storageRead([{ collection: PROFILE_COLLECTION2, key: PROFILE_KEY2, userId }]);
  return res && res.length > 0 && ((_a = res[0].value) == null ? void 0 : _a.name) || "Someone";
}
function listPage(nk, cursor) {
  return cursor ? nk.storageList(null, MEETING_COLLECTION, 100, cursor) : nk.storageList(null, MEETING_COLLECTION, 100);
}
function listAllMeetings(nk) {
  const out = [];
  let cursor = void 0;
  for (let page = 0; page < MAX_PAGES2; page++) {
    const res = listPage(nk, cursor);
    for (const obj of res.objects) out.push(obj.value);
    if (!res.cursor) break;
    cursor = res.cursor;
  }
  return out;
}
function findMeeting(nk, id) {
  let cursor = void 0;
  for (let page = 0; page < MAX_PAGES2; page++) {
    const res = listPage(nk, cursor);
    for (const obj of res.objects) {
      if (obj.key === id) return { record: obj.value, userId: obj.userId };
    }
    if (!res.cursor) break;
    cursor = res.cursor;
  }
  return null;
}
var rpcCreateMeeting = (ctx, logger, nk, payload) => {
  var _a, _b, _c;
  if (!payload) throw new Error("Missing payload");
  const data = JSON.parse(payload);
  const teamId = (_a = data.teamId) != null ? _a : "";
  requireMember(nk, teamId, ctx.userId);
  const title = ((_b = data.title) != null ? _b : "").trim();
  const durationMin = Number(data.durationMin);
  const startsAt = Number(data.startsAt);
  if (!title || title.length > 80) throw new Error("Title must be 1 to 80 characters");
  if (!Number.isFinite(startsAt)) throw new Error("Invalid start time");
  if (!Number.isFinite(durationMin) || durationMin < 5 || durationMin > 480) throw new Error("Duration must be 5 to 480 minutes");
  const record = {
    id: nk.uuidv4(),
    teamId,
    title,
    description: ((_c = data.description) != null ? _c : "").trim().slice(0, 500),
    startsAt,
    durationMin,
    createdBy: ctx.userId,
    createdByName: displayName(nk, ctx.userId),
    roomId: null,
    cancelled: false,
    createdAt: Date.now()
  };
  nk.storageWrite([{
    collection: MEETING_COLLECTION,
    key: record.id,
    userId: ctx.userId,
    value: record,
    permissionRead: 2,
    permissionWrite: 0
  }]);
  logger.info(`Created meeting ${record.id} for user ${ctx.userId}`);
  return JSON.stringify(record);
};
var rpcListMeetings = (ctx, _logger, nk, payload) => {
  var _a;
  const teamId = payload ? (_a = JSON.parse(payload).teamId) != null ? _a : "" : "";
  requireMember(nk, teamId, ctx.userId);
  const now = Date.now();
  const live = listAllMeetings(nk).filter((m) => m.teamId === teamId && isLive(m, now));
  live.sort((a, b) => a.startsAt - b.startsAt);
  return JSON.stringify(live);
};
var rpcCancelMeeting = (ctx, _logger, nk, payload) => {
  if (!payload) throw new Error("Missing payload");
  const { id } = JSON.parse(payload);
  const found = id ? findMeeting(nk, id) : null;
  if (!found) throw new Error("Meeting not found");
  if (found.userId !== ctx.userId) {
    const membership = readMembership(nk, found.record.teamId, ctx.userId);
    if (!membership || membership.role !== "owner" && membership.role !== "admin") {
      throw new Error("Only the organizer or a team admin can cancel this meeting");
    }
  }
  const record = __spreadProps(__spreadValues({}, found.record), { cancelled: true });
  nk.storageWrite([{
    collection: MEETING_COLLECTION,
    key: record.id,
    userId: found.userId,
    value: record,
    permissionRead: 2,
    permissionWrite: 0
  }]);
  return JSON.stringify(record);
};
var rpcJoinMeeting = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error("Missing payload");
  const { id } = JSON.parse(payload);
  const found = id ? findMeeting(nk, id) : null;
  if (!found) throw new Error("Meeting not found");
  if (!isLive(found.record, Date.now())) throw new Error("This meeting has ended or was cancelled");
  requireMember(nk, found.record.teamId, ctx.userId);
  const { record, userId } = found;
  if (record.roomId && nk.matchGet(record.roomId)) {
    return JSON.stringify({ roomId: record.roomId, teamId: record.teamId });
  }
  const roomId = nk.matchCreate("workverse", {
    name: record.title,
    description: record.description,
    isPublic: "false",
    teamId: record.teamId,
    mapId: mapIdOfTeam(nk, record.teamId)
  });
  nk.storageWrite([{
    collection: MEETING_COLLECTION,
    key: record.id,
    userId,
    value: __spreadProps(__spreadValues({}, record), { roomId }),
    permissionRead: 2,
    permissionWrite: 0
  }]);
  logger.info(`Created room ${roomId} for meeting ${record.id}`);
  return JSON.stringify({ roomId, teamId: record.teamId });
};

// src/chat.ts
var CHANNEL_COLLECTION = "team_channels";
var MAX_CHANNELS = 50;
var MAX_TITLE = 40;
var STARTER_SLUGS = ["general", "standup", "random"];
var MAX_EMOJI_LENGTH = 16;
var MAX_REACTIONS = 12;
var ROOM = 2;
var DIRECT = 4;
var TEAM_ROOM = /^workverse-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-/;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function parse2(payload) {
  if (!payload) throw new Error("Missing payload");
  return JSON.parse(payload);
}
function channelFor(nk, row, userId) {
  const mode = Number(row.stream_mode);
  if (mode === ROOM) {
    const team = TEAM_ROOM.exec(row.stream_label);
    if (team) {
      requireMember(nk, team[1], userId);
      return `${ROOM}...${row.stream_label}`;
    }
  } else if (mode === DIRECT && (row.stream_subject === userId || row.stream_descriptor === userId)) {
    return `${DIRECT}.${row.stream_subject}.${row.stream_descriptor}.`;
  }
  throw new Error("You are not in this conversation");
}
var rpcReactToMessage = (ctx, _logger, nk, payload) => {
  var _a, _b;
  const { messageId, emoji } = parse2(payload);
  if (!messageId || !UUID.test(messageId)) throw new Error("Choose a message");
  if (!emoji || emoji.length > MAX_EMOJI_LENGTH || /[\s\x00-\x7f]/.test(emoji)) throw new Error("Choose an emoji");
  const rows = nk.sqlQuery(
    `SELECT sender_id::TEXT, username, content::TEXT, stream_mode, stream_subject::TEXT, stream_descriptor::TEXT, stream_label
     FROM message WHERE id = $1::UUID`,
    [messageId]
  );
  if (rows.length === 0) throw new Error("This message was deleted");
  const row = rows[0];
  const channelId = channelFor(nk, row, ctx.userId);
  const content = JSON.parse(row.content);
  const reactions = __spreadValues({}, (_a = content.reactions) != null ? _a : {});
  const people = (_b = reactions[emoji]) != null ? _b : [];
  if (people.includes(ctx.userId)) {
    const rest = people.filter((id) => id !== ctx.userId);
    if (rest.length > 0) reactions[emoji] = rest;
    else delete reactions[emoji];
  } else {
    if (!reactions[emoji] && Object.keys(reactions).length >= MAX_REACTIONS) throw new Error("This message has enough different reactions");
    reactions[emoji] = [...people, ctx.userId];
  }
  nk.channelMessageUpdate(channelId, messageId, __spreadProps(__spreadValues({}, content), { reactions }), row.sender_id, row.username, true);
  return JSON.stringify({ reactions });
};
function readChannels(nk, teamId) {
  const found = nk.storageRead([{ collection: CHANNEL_COLLECTION, key: teamId, userId: SYSTEM_USER }]);
  if (!found || found.length === 0) return { channels: [], version: "*" };
  return { channels: found[0].value.channels, version: found[0].version };
}
var rpcListChannels = (ctx, _logger, nk, payload) => {
  const { teamId } = parse2(payload);
  requireMember(nk, teamId != null ? teamId : "", ctx.userId);
  return JSON.stringify(readChannels(nk, teamId).channels);
};
var rpcCreateChannel = (ctx, _logger, nk, payload) => {
  var _a, _b;
  const data = parse2(payload);
  const teamId = (_a = data.teamId) != null ? _a : "";
  requireMember(nk, teamId, ctx.userId);
  const title = String((_b = data.title) != null ? _b : "").trim().replace(/\s+/g, " ").slice(0, MAX_TITLE);
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!slug) throw new Error("Use letters or numbers in the channel name");
  if (STARTER_SLUGS.includes(slug)) return JSON.stringify({ slug, title: title.charAt(0).toUpperCase() + title.slice(1).toLowerCase() });
  const { channels, version } = readChannels(nk, teamId);
  const existing = channels.find((c) => c.slug === slug);
  if (existing) return JSON.stringify(existing);
  if (channels.length >= MAX_CHANNELS) throw new Error(`A team can have ${MAX_CHANNELS} channels`);
  const entry = { slug, title };
  nk.storageWrite([{
    collection: CHANNEL_COLLECTION,
    key: teamId,
    userId: SYSTEM_USER,
    value: { channels: [...channels, entry] },
    version,
    permissionRead: 0,
    permissionWrite: 0
  }]);
  return JSON.stringify(entry);
};

// src/studioLayout.ts
var WIDTH = 64;
var HEIGHT = 48;
var STEPS = 4;
var MAX_ROOMS = 80;
var MAX_DOORS = 120;
var MAX_OBJECTS = 800;
var MAX_NAME = 40;
var MAX_COMPUTERS2 = 32;
var MAX_WHITEBOARDS2 = 8;
var DIRECTIONS = ["up", "down", "left", "right"];
var WORD = /^[a-z0-9-]{1,32}$/;
function whole(v, min, max) {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}
function word(v) {
  return typeof v === "string" && WORD.test(v);
}
function list(v, max, what) {
  if (!Array.isArray(v)) throw new Error("The " + what + " are missing");
  if (v.length > max) throw new Error("There are too many " + what);
  for (const item of v) if (!item || typeof item !== "object") throw new Error("One of the " + what + " cannot be read");
  return v;
}
function validateStudioLayout(value) {
  const data = value;
  if (data.width !== WIDTH || data.height !== HEIGHT) throw new Error("The layout has the wrong size");
  const spawn = data.spawn;
  if (!spawn || !whole(spawn.c, 0, WIDTH - 1) || !whole(spawn.r, 0, HEIGHT - 1)) throw new Error("The start point is outside the office");
  const ids = {};
  const id = (v) => {
    if (!whole(v, 1, 1e9) || ids[String(v)]) throw new Error("Two parts of the office share a number");
    ids[String(v)] = true;
    return v;
  };
  const rooms = list(data.rooms, MAX_ROOMS, "rooms").map((r) => {
    if (r.kind !== "room" && r.kind !== "area") throw new Error("A room has an unknown type");
    const smallW = r.kind === "room" ? 3 : 1;
    const smallH = r.kind === "room" ? 5 : 1;
    if (!whole(r.x, 0, WIDTH) || !whole(r.y, 0, HEIGHT) || !whole(r.w, smallW, WIDTH - r.x) || !whole(r.h, smallH, HEIGHT - r.y)) {
      throw new Error("A room is outside the office or too small");
    }
    if (typeof r.name !== "string" || r.name.length > MAX_NAME) throw new Error("A room name is too long");
    if (!word(r.floor) || !word(r.wall)) throw new Error("A room has an unknown floor or wall");
    return __spreadProps(__spreadValues({ id: id(r.id), kind: r.kind, name: r.name }, r.meeting === true ? { meeting: true } : {}), { x: r.x, y: r.y, w: r.w, h: r.h, floor: r.floor, wall: r.wall });
  });
  const doors = list(data.doors, MAX_DOORS, "doorways").map((d) => {
    if (d.side !== "h" && d.side !== "v") throw new Error("A doorway has an unknown type");
    if (!whole(d.x, 0, WIDTH) || !whole(d.y, 0, HEIGHT) || !whole(d.len, 1, 8)) throw new Error("A doorway is outside the office");
    return { id: id(d.id), side: d.side, x: d.x, y: d.y, len: d.len };
  });
  let computers = 0;
  let whiteboards = 0;
  const objects = list(data.objects, MAX_OBJECTS, "objects").map((o) => {
    if (!word(o.k) || o.s !== void 0 && !word(o.s)) throw new Error("An object has an unknown type");
    if (o.d !== void 0 && DIRECTIONS.indexOf(o.d) === -1) throw new Error("An object has an unknown direction");
    if (!whole(o.x, 0, WIDTH * STEPS) || !whole(o.y, 0, HEIGHT * STEPS)) throw new Error("An object is outside the office");
    if (o.k === "computer") computers++;
    if (o.k === "whiteboard") whiteboards++;
    return __spreadProps(__spreadValues(__spreadValues({ id: id(o.id), k: o.k }, o.s !== void 0 ? { s: o.s } : {}), o.d !== void 0 ? { d: o.d } : {}), { x: o.x, y: o.y });
  });
  if (computers > MAX_COMPUTERS2) throw new Error("An office connects up to " + MAX_COMPUTERS2 + " computers");
  if (whiteboards > MAX_WHITEBOARDS2) throw new Error("An office connects up to " + MAX_WHITEBOARDS2 + " whiteboards");
  return { version: 2, width: WIDTH, height: HEIGHT, spawn: { c: spawn.c, r: spawn.r }, rooms, doors, objects };
}

// src/teamLayout.ts
var LAYOUT_WIDTH = 40;
var LAYOUT_HEIGHT = 30;
var LAYOUT_COLLECTION = "team_layouts";
var GROUND_GIDS = { min: 1, max: 2560 };
var RANGES = {
  Chair: { min: 2561, max: 2583 },
  Objects: { min: 2584, max: 3431 },
  // Modern office, walkable decoration
  ObjectsOnCollide: { min: 2584, max: 3431 },
  // Modern office, solid furniture
  Computer: { min: 4680, max: 4684 },
  Whiteboard: { min: 4685, max: 4687 },
  VendingMachine: { min: 5488, max: 5488 }
};
var CHAIR_DIRECTIONS = ["up", "down", "left", "right"];
function isInt(v) {
  return typeof v === "number" && Number.isInteger(v);
}
function validateLayout(value) {
  const data = value;
  if (!data || typeof data !== "object") throw new Error("The layout is missing");
  if (data.version === 2) return validateStudioLayout(value);
  if (data.width !== LAYOUT_WIDTH || data.height !== LAYOUT_HEIGHT) throw new Error("The layout has the wrong size");
  if (!Array.isArray(data.ground) || data.ground.length !== LAYOUT_WIDTH * LAYOUT_HEIGHT) {
    throw new Error("The floor is incomplete");
  }
  for (const g of data.ground) {
    if (!isInt(g) || g !== 0 && (g < GROUND_GIDS.min || g > GROUND_GIDS.max)) throw new Error("The floor uses an unknown tile");
  }
  const spawn = data.spawn;
  if (!spawn || !isInt(spawn.c) || !isInt(spawn.r) || spawn.c < 0 || spawn.r < 0 || spawn.c >= LAYOUT_WIDTH || spawn.r >= LAYOUT_HEIGHT) {
    throw new Error("The spawn point is outside the room");
  }
  if (!Array.isArray(data.items)) throw new Error("The items are missing");
  if (data.items.length > LAYOUT_WIDTH * LAYOUT_HEIGHT) throw new Error("There are too many items");
  const cells = /* @__PURE__ */ new Set();
  for (const item of data.items) {
    if (!isInt(item.c) || !isInt(item.r) || item.c < 0 || item.r < 0 || item.c >= LAYOUT_WIDTH || item.r >= LAYOUT_HEIGHT) {
      throw new Error("An item is outside the room");
    }
    const cell = item.r * LAYOUT_WIDTH + item.c;
    if (cells.has(cell)) throw new Error("Two items share one tile");
    cells.add(cell);
    const range = RANGES[item.layer];
    if (!range) throw new Error("An item uses an unknown layer");
    if (!isInt(item.gid) || item.gid < range.min || item.gid > range.max) throw new Error("An item uses an unknown tile");
    if (item.layer === "Chair") {
      if (!item.dir || CHAIR_DIRECTIONS.indexOf(item.dir) === -1) throw new Error("A chair has no direction");
    } else if (item.dir !== void 0) {
      throw new Error("Only chairs have a direction");
    }
  }
  return {
    version: 1,
    width: LAYOUT_WIDTH,
    height: LAYOUT_HEIGHT,
    spawn: { c: spawn.c, r: spawn.r },
    ground: data.ground.map((g) => g | 0),
    items: data.items.map((i) => __spreadValues({ c: i.c, r: i.r, layer: i.layer, gid: i.gid }, i.dir ? { dir: i.dir } : {}))
  };
}
function readLayout(nk, teamId) {
  const res = nk.storageRead([{ collection: LAYOUT_COLLECTION, key: teamId, userId: SYSTEM_USER }]);
  return res && res.length > 0 ? res[0].value : null;
}
function parse3(payload) {
  if (!payload) throw new Error("Missing payload");
  return JSON.parse(payload);
}
var rpcGetTeamLayout = (ctx, _logger, nk, payload) => {
  const { teamId } = parse3(payload);
  requireMember(nk, teamId != null ? teamId : "", ctx.userId);
  return JSON.stringify({ layout: readLayout(nk, teamId) });
};
var rpcSetTeamLayout = (ctx, _logger, nk, payload) => {
  const { teamId, layout } = parse3(payload);
  requireRole(nk, teamId != null ? teamId : "", ctx.userId, ["owner", "admin"]);
  const clean = validateLayout(layout);
  nk.storageWrite([
    { collection: LAYOUT_COLLECTION, key: teamId, userId: SYSTEM_USER, value: clean, permissionRead: 0, permissionWrite: 0 }
  ]);
  return JSON.stringify({ success: true });
};

// src/office.ts
var OFFICE_COLLECTION = "team_office";
function currentOffice(nk, teamId) {
  const res = nk.storageRead([{ collection: OFFICE_COLLECTION, key: teamId, userId: SYSTEM_USER }]);
  if (!res || res.length === 0) return { match: null, version: "*" };
  let match = null;
  try {
    match = nk.matchGet(res[0].value.matchId);
  } catch (e) {
  }
  return { match, version: res[0].version };
}
function peopleIn(nk, matchId) {
  return JSON.parse(nk.matchSignal(matchId, "") || "[]");
}

// src/alerts.ts
var DEVICE_COLLECTION = "alert_devices";
var DEVICE_KEY = "devices";
var MAX_DEVICES = 10;
var MAX_ENDPOINT = 1e3;
var BROWSER_KEY = /^[A-Za-z0-9_-]{16,200}$/;
var SAVE_TRIES2 = 3;
var RING_COLLECTION = "rings";
var RING_MS = 6e4;
var JOIN_MS = 18e4;
var RING_GAP_MS = 5e3;
var SEND_TIMEOUT_MS = 6e3;
var MESSAGE_TTL_S = 24 * 60 * 60;
var RING_TTL_S = 40;
var MAX_MENTIONED = 50;
var MAX_BODY = 180;
var DIRECT2 = 4;
var ROOM2 = 2;
var TEAM_ROOM2 = /^workverse-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(.+)$/;
var UUID2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
var RINGING = 101;
var RING_OVER = 102;
var RING_ANSWERED = 103;
function parse4(payload) {
  if (!payload) throw new Error("Missing payload");
  return JSON.parse(payload);
}
function readDevices(nk, userIds) {
  if (userIds.length === 0) return [];
  return nk.storageRead(userIds.map((userId) => ({ collection: DEVICE_COLLECTION, key: DEVICE_KEY, userId }))).map((o) => {
    var _a;
    return { userId: o.userId, version: o.version, devices: (_a = o.value.devices) != null ? _a : [] };
  });
}
function changeDevices(nk, userId, change) {
  var _a, _b;
  for (let attempt = 1; ; attempt++) {
    const found = readDevices(nk, [userId])[0];
    const value = { devices: change((_a = found == null ? void 0 : found.devices) != null ? _a : []) };
    try {
      nk.storageWrite([{ collection: DEVICE_COLLECTION, key: DEVICE_KEY, userId, value, version: (_b = found == null ? void 0 : found.version) != null ? _b : "*", permissionRead: 0, permissionWrite: 0 }]);
      return;
    } catch (e) {
      if (attempt === SAVE_TRIES2) throw e;
    }
  }
}
var rpcSaveAlertDevice = (ctx, _logger, nk, payload) => {
  const { endpoint, p256dh, auth } = parse4(payload);
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > MAX_ENDPOINT) throw new Error("This browser cannot get alerts");
  if (!BROWSER_KEY.test(String(p256dh)) || !BROWSER_KEY.test(String(auth))) throw new Error("This browser cannot get alerts");
  const device = { endpoint, p256dh, auth };
  changeDevices(nk, ctx.userId, (devices) => [...devices.filter((d) => d.endpoint !== endpoint), device].slice(-MAX_DEVICES));
  return JSON.stringify({ success: true });
};
var rpcRemoveAlertDevice = (ctx, _logger, nk, payload) => {
  const { endpoint } = parse4(payload);
  changeDevices(nk, ctx.userId, (devices) => devices.filter((d) => d.endpoint !== endpoint));
  return JSON.stringify({ success: true });
};
function sendAlert(ctx, logger, nk, userIds, alert, ttl) {
  var _a;
  const { PUSH_URL: url, PUSH_SECRET: secret } = (_a = ctx.env) != null ? _a : {};
  if (!url || !secret) return 0;
  const owners = readDevices(nk, userIds);
  const devices = owners.reduce((all, o) => all.concat(o.devices), []);
  if (devices.length === 0) return 0;
  try {
    const res = nk.httpRequest(
      url,
      "post",
      { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      JSON.stringify({ devices, alert, ttl }),
      SEND_TIMEOUT_MS
    );
    if (res.code !== 200) {
      logger.error(`Alerts were not sent: the sender answered ${res.code}`);
      return 0;
    }
    const { sent, gone } = JSON.parse(res.body);
    for (const o of owners) {
      if (o.devices.some((d) => gone.includes(d.endpoint))) changeDevices(nk, o.userId, (list2) => list2.filter((d) => !gone.includes(d.endpoint)));
    }
    return sent;
  } catch (e) {
    logger.error(`Alerts were not sent: ${e}`);
    return 0;
  }
}
function namesOf(nk, userIds) {
  const names = {};
  if (userIds.length === 0) return names;
  for (const o of nk.storageRead(userIds.map((userId) => ({ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId })))) {
    if (o.value.name) names[o.userId] = o.value.name;
  }
  return names;
}
function undisturbed(nk, teamId) {
  try {
    const { match } = currentOffice(nk, teamId);
    return match ? peopleIn(nk, match.matchId).filter((p) => p.status === "dnd").map((p) => p.userId) : [];
  } catch (e) {
    return [];
  }
}
function plain(text) {
  const words = text.replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, "$1").replace(/\*\*|~~|`+/g, "").replace(/(^|\s)_([^_\n]+)_/g, "$1$2").trim();
  const letters = Array.from(words);
  return letters.length > MAX_BODY ? `${letters.slice(0, MAX_BODY).join("")}\u2026` : words;
}
var rpcAlertMessage = (ctx, logger, nk, payload) => {
  var _a, _b;
  const { messageId, teamId = "" } = parse4(payload);
  if (!messageId || !UUID2.test(messageId)) throw new Error("Choose a message");
  requireMember(nk, teamId, ctx.userId);
  const rows = nk.sqlQuery(
    `SELECT content::TEXT, stream_mode, stream_subject::TEXT, stream_descriptor::TEXT, stream_label
     FROM message WHERE id = $1::UUID AND sender_id = $2::UUID AND create_time > now() - INTERVAL '2 minutes'`,
    [messageId, ctx.userId]
  );
  if (rows.length === 0) return JSON.stringify({ sent: 0 });
  const row = rows[0];
  const text = String((_a = JSON.parse(row.content).text) != null ? _a : "");
  const mode = Number(row.stream_mode);
  const myName = (_b = namesOf(nk, [ctx.userId])[ctx.userId]) != null ? _b : "Someone";
  let people = [];
  let key = "";
  let title = myName;
  if (mode === DIRECT2) {
    const other = row.stream_subject === ctx.userId ? row.stream_descriptor : row.stream_subject;
    if (other !== ctx.userId && readMembership(nk, teamId, other)) people = [other];
    key = `dm:${ctx.userId}`;
  } else if (mode === ROOM2) {
    const room = TEAM_ROOM2.exec(row.stream_label);
    if (!room || room[1] !== teamId || !text.includes("@")) return JSON.stringify({ sent: 0 });
    const others = listMembers(nk, teamId).map((m) => m.userId).filter((id) => id !== ctx.userId);
    const names = namesOf(nk, others);
    const said = text.toLowerCase();
    people = others.filter((id) => names[id] && said.includes(`@${names[id].toLowerCase()}`)).slice(0, MAX_MENTIONED);
    key = `room:${teamId}:${room[2]}`;
    title = `${myName} in #${room[2]}`;
  }
  if (people.length > 0) {
    const quiet = undisturbed(nk, teamId);
    people = people.filter((id) => !quiet.includes(id));
  }
  const url = `/play?team=${teamId}&chat=${encodeURIComponent(key)}`;
  return JSON.stringify({ sent: sendAlert(ctx, logger, nk, people, { title, body: plain(text), tag: key, url }, MESSAGE_TTL_S) });
};
var ringKey = (from, to) => `${from}:${to}`;
function readRing(nk, from, to) {
  const res = nk.storageRead([{ collection: RING_COLLECTION, key: ringKey(from, to), userId: SYSTEM_USER }]);
  const ring = res && res.length > 0 ? res[0].value : null;
  return ring && ring.until > Date.now() ? ring : null;
}
function writeRing(nk, from, to, ring) {
  nk.storageWrite([{ collection: RING_COLLECTION, key: ringKey(from, to), userId: SYSTEM_USER, value: ring, permissionRead: 0, permissionWrite: 0 }]);
}
function tellApp(logger, nk, userId, code, content) {
  try {
    nk.notificationSend(userId, "call", content, code, null, false);
  } catch (e) {
    logger.warn(`Could not tell ${userId} about a call: ${e}`);
  }
}
function hasAppOpen(nk, userId) {
  return nk.streamUserList({ mode: 0, subject: userId }, true, true).length > 0;
}
var rpcRingPerson = (ctx, logger, nk, payload) => {
  var _a, _b, _c, _d;
  const { to = "", teamId = "", roomId = "" } = parse4(payload);
  requireMember(nk, teamId, ctx.userId);
  if (to === ctx.userId || !UUID2.test(to) || !readMembership(nk, teamId, to)) throw new Error("They are not in this team");
  let room = null;
  try {
    room = nk.matchGet(roomId);
  } catch (e) {
  }
  if (!room || JSON.parse((_a = room.label) != null ? _a : "{}").teamId !== teamId) throw new Error("Join the office first");
  if (undisturbed(nk, teamId).includes(to)) return JSON.stringify({ quiet: true, reached: false });
  const now = Date.now();
  const before = readRing(nk, ctx.userId, to);
  if (before && now - before.lastAt < RING_GAP_MS) return JSON.stringify({ quiet: false, reached: true });
  writeRing(nk, ctx.userId, to, { teamId, roomId, until: Math.max(now + RING_MS, (_b = before == null ? void 0 : before.until) != null ? _b : 0), lastAt: now, answered: (_c = before == null ? void 0 : before.answered) != null ? _c : false });
  const name = (_d = namesOf(nk, [ctx.userId])[ctx.userId]) != null ? _d : "Someone";
  tellApp(logger, nk, to, RINGING, { from: ctx.userId, name });
  const sent = sendAlert(ctx, logger, nk, [to], {
    title: `${name} is calling`,
    body: "Tap to join the call.",
    tag: `call:${ctx.userId}`,
    url: `/play?team=${teamId}&call=${ctx.userId}`,
    ring: true
  }, RING_TTL_S);
  return JSON.stringify({ quiet: false, reached: sent > 0 || hasAppOpen(nk, to) });
};
var rpcStopRing = (ctx, logger, nk, payload) => {
  var _a;
  const { to = "", connected = false } = parse4(payload);
  const ring = readRing(nk, ctx.userId, to);
  if (!ring) return JSON.stringify({ success: true });
  nk.storageDelete([{ collection: RING_COLLECTION, key: ringKey(ctx.userId, to), userId: SYSTEM_USER }]);
  tellApp(logger, nk, to, RING_OVER, { from: ctx.userId });
  if (!connected && !ring.answered) {
    const name = (_a = namesOf(nk, [ctx.userId])[ctx.userId]) != null ? _a : "Someone";
    sendAlert(ctx, logger, nk, [to], {
      title: `Missed call from ${name}`,
      body: "Tap to send a message.",
      tag: `call:${ctx.userId}`,
      url: `/play?team=${ring.teamId}&chat=${encodeURIComponent(`dm:${ctx.userId}`)}`
    }, MESSAGE_TTL_S);
  }
  return JSON.stringify({ success: true });
};
var rpcAnswerRing = (ctx, logger, nk, payload) => {
  var _a;
  const { from = "", accept = false } = parse4(payload);
  const ring = readRing(nk, from, ctx.userId);
  if (!ring) return JSON.stringify({ over: true });
  requireMember(nk, ring.teamId, ctx.userId);
  if (accept) writeRing(nk, from, ctx.userId, __spreadProps(__spreadValues({}, ring), { until: Date.now() + JOIN_MS, answered: true }));
  else nk.storageDelete([{ collection: RING_COLLECTION, key: ringKey(from, ctx.userId), userId: SYSTEM_USER }]);
  tellApp(logger, nk, from, RING_ANSWERED, { from: ctx.userId, accept });
  tellApp(logger, nk, ctx.userId, RING_OVER, { from });
  return JSON.stringify(accept ? { teamId: ring.teamId, roomId: ring.roomId, name: (_a = namesOf(nk, [from])[from]) != null ? _a : "Someone" } : { over: true });
};

// src/index.ts
var PROFILE_COLLECTION3 = "player_profiles";
var PROFILE_KEY3 = "profile";
function teamIdFrom(payload) {
  if (!payload) throw new Error("Missing payload");
  const data = JSON.parse(payload);
  if (!data.teamId) throw new Error("Choose a team first");
  return data.teamId;
}
var MATCHES_READ = 1e3;
function matchesForTeam(nk, teamId) {
  return nk.matchList(MATCHES_READ, true, void 0, 0, PUBLIC_OFFICE_CAP, "*").filter((m) => {
    var _a;
    try {
      return JSON.parse((_a = m.label) != null ? _a : "{}").teamId === teamId;
    } catch (e) {
      return false;
    }
  });
}
var OFFICE_TRIES = 3;
var rpcFindOrCreatePublic = (ctx, logger, nk, payload) => {
  const teamId = teamIdFrom(payload);
  requireMember(nk, teamId, ctx.userId);
  let created = "";
  for (let attempt = 1; ; attempt++) {
    const { match, version } = currentOffice(nk, teamId);
    if (match && match.size < PUBLIC_OFFICE_CAP) {
      logger.info(`Reusing public match: ${match.matchId}`);
      return JSON.stringify({ matchId: match.matchId });
    }
    const [other] = matchesForTeam(nk, teamId).filter((m) => {
      var _a;
      try {
        return JSON.parse((_a = m.label) != null ? _a : "{}").public === true && m.size < PUBLIC_OFFICE_CAP;
      } catch (e) {
        return false;
      }
    }).sort((a, b) => b.size - a.size);
    if (!other && !created) {
      created = nk.matchCreate("workverse", {
        name: "Public Lobby",
        description: "For making friends and familiarizing yourself with the controls",
        isPublic: "true",
        teamId,
        mapId: mapIdOfTeam(nk, teamId)
      });
      logger.info(`Created public match: ${created}`);
    }
    const matchId = other ? other.matchId : created;
    try {
      nk.storageWrite([{ collection: OFFICE_COLLECTION, key: teamId, userId: SYSTEM_USER, value: { matchId }, version, permissionRead: 0, permissionWrite: 0 }]);
      return JSON.stringify({ matchId });
    } catch (e) {
      if (attempt === OFFICE_TRIES) {
        logger.error(`Could not save the office of team ${teamId}: ${e}`);
        return JSON.stringify({ matchId });
      }
    }
  }
};
var rpcCreateCustomMatch = (ctx, logger, nk, payload) => {
  var _a;
  if (!payload) throw new Error("Missing payload");
  const data = JSON.parse(payload);
  const teamId = (_a = data.teamId) != null ? _a : "";
  requireMember(nk, teamId, ctx.userId);
  const params = { name: data.name, description: data.description, isPublic: "false", teamId, mapId: mapIdOfTeam(nk, teamId) };
  if (data.password) params.password = nk.bcryptHash(data.password);
  const matchId = nk.matchCreate("workverse", params);
  logger.info(`Created custom match: ${matchId}`);
  return JSON.stringify({ matchId });
};
var rpcListCustomMatches = (ctx, _logger, nk, payload) => {
  const teamId = teamIdFrom(payload);
  requireMember(nk, teamId, ctx.userId);
  const custom = matchesForTeam(nk, teamId).filter((m) => {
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
var rpcListOfficePeople = (ctx, logger, nk, payload) => {
  var _a;
  const teamId = teamIdFrom(payload);
  requireMember(nk, teamId, ctx.userId);
  const people = [];
  for (const m of matchesForTeam(nk, teamId)) {
    try {
      if (JSON.parse((_a = m.label) != null ? _a : "{}").public !== true) continue;
      for (const p of peopleIn(nk, m.matchId)) {
        if (!people.some((q) => q.userId === p.userId)) people.push(p);
      }
    } catch (e) {
      logger.warn(`Could not read who is in ${m.matchId}: ${e}`);
    }
  }
  return JSON.stringify(people);
};
var MAX_PHOTO_LENGTH = 2e5;
var PHOTO_PREFIX = /^data:image\/(jpeg|png|webp);base64,/;
var rpcSaveProfile = (ctx, logger, nk, payload) => {
  var _a, _b;
  if (!payload) throw new Error("Missing payload");
  const incoming = JSON.parse(payload);
  const stored = nk.storageRead([{ collection: PROFILE_COLLECTION3, key: PROFILE_KEY3, userId: ctx.userId }]);
  const existing = stored && stored.length > 0 ? stored[0].value : {};
  if (incoming.photo !== void 0 && incoming.photo !== "") {
    if (incoming.photo.length > MAX_PHOTO_LENGTH || !PHOTO_PREFIX.test(incoming.photo)) {
      throw new Error("Choose a smaller JPEG, PNG or WebP picture");
    }
  }
  const photo = incoming.photo === void 0 ? existing.photo : incoming.photo;
  const profile = __spreadValues({
    name: (_a = incoming.name) != null ? _a : existing.name,
    avatarKey: (_b = incoming.avatarKey) != null ? _b : existing.avatarKey
  }, photo ? { photo } : {});
  nk.storageWrite([{
    collection: PROFILE_COLLECTION3,
    key: PROFILE_KEY3,
    userId: ctx.userId,
    value: profile,
    permissionRead: 1,
    permissionWrite: 1
  }]);
  logger.info(`Saved profile for user ${ctx.userId}`);
  return JSON.stringify({ success: true });
};
var rpcLoadProfile = (ctx, _logger, nk, _payload) => {
  const result = nk.storageRead([{
    collection: PROFILE_COLLECTION3,
    key: PROFILE_KEY3,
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
  initializer.registerRpc("list_office_people", rpcListOfficePeople);
  initializer.registerRpc("save_profile", rpcSaveProfile);
  initializer.registerRpc("load_profile", rpcLoadProfile);
  initializer.registerRpc("create_meeting", rpcCreateMeeting);
  initializer.registerRpc("list_meetings", rpcListMeetings);
  initializer.registerRpc("cancel_meeting", rpcCancelMeeting);
  initializer.registerRpc("join_meeting", rpcJoinMeeting);
  initializer.registerRpc("create_team", rpcCreateTeam);
  initializer.registerRpc("list_my_teams", rpcListMyTeams);
  initializer.registerRpc("join_team", rpcJoinTeam);
  initializer.registerRpc("list_team_members", rpcListTeamMembers);
  initializer.registerRpc("set_member_role", rpcSetMemberRole);
  initializer.registerRpc("update_member_details", rpcUpdateMemberDetails);
  initializer.registerRpc("remove_member", rpcRemoveMember);
  initializer.registerRpc("reset_invite_code", rpcResetInviteCode);
  initializer.registerRpc("set_team_map", rpcSetTeamMap);
  initializer.registerRpc("list_channels", rpcListChannels);
  initializer.registerRpc("create_channel", rpcCreateChannel);
  initializer.registerRpc("react_to_message", rpcReactToMessage);
  initializer.registerRpc("get_team_layout", rpcGetTeamLayout);
  initializer.registerRpc("set_team_layout", rpcSetTeamLayout);
  initializer.registerRpc("save_alert_device", rpcSaveAlertDevice);
  initializer.registerRpc("remove_alert_device", rpcRemoveAlertDevice);
  initializer.registerRpc("alert_message", rpcAlertMessage);
  initializer.registerRpc("ring_person", rpcRingPerson);
  initializer.registerRpc("stop_ring", rpcStopRing);
  initializer.registerRpc("answer_ring", rpcAnswerRing);
  logger.info("Workverse Nakama module loaded");
}
globalThis["InitModule"] = InitModule;
