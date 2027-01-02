// Minimal Nakama TypeScript runtime type definitions
// Source: https://github.com/heroiclabs/nakama-common/blob/master/runtime/runtime.d.ts

declare namespace nkruntime {
  export interface Context {
    env: { [key: string]: string }
    executionMode: string
    headers: { [key: string]: string[] }
    queryParams: { [key: string]: string[] }
    userId: string
    username: string
    vars: { [key: string]: string }
    userSessionExp: number
    sessionId: string
    clientIp: string
    clientPort: string
    matchId: string
    matchNode: string
    matchLabel: string
    matchTickRate: number
    lang: string
  }

  export interface Logger {
    debug(msg: string, ...params: any[]): void
    info(msg: string, ...params: any[]): void
    warn(msg: string, ...params: any[]): void
    error(msg: string, ...params: any[]): void
    fields: { [key: string]: string }
    withFields(fields: { [key: string]: string }): Logger
  }

  export interface Presence {
    userId: string
    sessionId: string
    username: string
    node: string
    status: string
    hidden?: boolean
    persistence?: boolean
  }

  export interface MatchDispatcher {
    broadcastMessage(opCode: number, data: string, presences?: Presence[] | null, sender?: Presence | null, reliable?: boolean): void
    broadcastMessageDeferred(opCode: number, data: string, presences?: Presence[] | null, sender?: Presence | null, reliable?: boolean): void
    matchKick(presences: Presence[]): void
    matchLabelUpdate(label: string): void
  }

  export interface MatchMessage {
    sender: Presence
    opCode: number
    data: string
    reliable: boolean
    receiveTimeMs: number
  }

  export interface MatchData {
    sender: Presence
    opCode: number
    data: Uint8Array
    reliable: boolean
    receiveTimeMs: number
  }

  export interface Match {
    matchId: string
    authoritative: boolean
    label?: string
    size: number
    tickRate: number
    handlerName: string
  }

  export interface MatchInitResult<T> {
    state: T
    tickRate: number
    label: string
  }

  export interface MatchJoinAttemptResult<T> {
    state: T
    accept: boolean
    rejectMessage?: string
  }

  export interface MatchJoinResult<T> {
    state: T
  }

  export interface MatchLeaveResult<T> {
    state: T
  }

  export interface MatchLoopResult<T> {
    state: T
  }

  export interface MatchTerminateResult<T> {
    state: T
  }

  export interface MatchSignalResult<T> {
    state: T
    data?: string
  }

  export type MatchInitFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, params: { [key: string]: string }) => MatchInitResult<T>
  export type MatchJoinAttemptFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, dispatcher: MatchDispatcher, tick: number, state: T, presence: Presence, metadata: { [key: string]: any }) => MatchJoinAttemptResult<T>
  export type MatchJoinFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, dispatcher: MatchDispatcher, tick: number, state: T, presences: Presence[]) => MatchJoinResult<T>
  export type MatchLeaveFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, dispatcher: MatchDispatcher, tick: number, state: T, presences: Presence[]) => MatchLeaveResult<T>
  export type MatchLoopFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, dispatcher: MatchDispatcher, tick: number, state: T, messages: MatchMessage[]) => MatchLoopResult<T> | null
  export type MatchTerminateFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, dispatcher: MatchDispatcher, tick: number, state: T, graceSeconds: number) => MatchTerminateResult<T>
  export type MatchSignalFunction<T = any> = (ctx: Context, logger: Logger, nk: Nakama, dispatcher: MatchDispatcher, tick: number, state: T, data?: string) => MatchSignalResult<T>
  export type RpcFunction = (ctx: Context, logger: Logger, nk: Nakama, payload: string) => string

  export interface MatchHandler<T = any> {
    matchInit: MatchInitFunction<T>
    matchJoinAttempt: MatchJoinAttemptFunction<T>
    matchJoin: MatchJoinFunction<T>
    matchLeave: MatchLeaveFunction<T>
    matchLoop: MatchLoopFunction<T>
    matchTerminate: MatchTerminateFunction<T>
    matchSignal?: MatchSignalFunction<T>
  }

  export interface Initializer {
    registerRpc(id: string, func: RpcFunction): void
    registerReqBefore(id: string, func: any): void
    registerReqAfter(id: string, func: any): void
    registerMatch<T>(name: string, handler: MatchHandler<T>): void
    registerMatchmakerMatched(func: any): void
    registerTournamentEnd(func: any): void
    registerTournamentReset(func: any): void
    registerLeaderboardReset(func: any): void
    registerShutdown(func: any): void
    registerPurchaseNotificationApple(func: any): void
    registerSubscriptionNotificationApple(func: any): void
    registerPurchaseNotificationGoogle(func: any): void
    registerSubscriptionNotificationGoogle(func: any): void
  }

  export interface StorageWriteRequest {
    collection: string
    key: string
    userId: string
    value: object
    version?: string
    permissionRead?: number
    permissionWrite?: number
  }

  export interface StorageReadRequest {
    collection: string
    key: string
    userId: string
  }

  export interface StorageDeleteRequest {
    collection: string
    key: string
    userId: string
  }

  export interface StorageObject {
    collection: string
    key: string
    userId: string
    value: any
    version: string
    permissionRead: number
    permissionWrite: number
  }

  export interface Nakama {
    // Match
    matchCreate(module: string, params?: { [key: string]: string }): string
    matchSignal(id: string, data: string): string
    matchGet(id: string): Match | null
    matchList(limit: number, authoritative?: boolean, label?: string | null, minSize?: number, maxSize?: number, query?: string): Match[]

    // Storage
    storageWrite(objectsData: StorageWriteRequest[]): void
    storageRead(objectIds: StorageReadRequest[]): StorageObject[]
    storageDelete(objectIds: StorageDeleteRequest[]): void
    storageList(userId: string, collection: string, limit: number, cursor?: string): { objects: StorageObject[]; cursor?: string }

    // Chat
    channelMessageUpdate(channelId: string, messageId: string, content?: object, senderId?: string, senderUsername?: string, persist?: boolean): object

    // Notifications. One that is not persistent reaches only people who are connected now.
    notificationSend(userId: string, subject: string, content: object, code: number, senderId?: string | null, persistent?: boolean): void
    streamUserList(stream: { mode: number; subject?: string; subcontext?: string; label?: string }, includeHidden?: boolean, includeNotHidden?: boolean): Presence[]

    // Throws when there is no answer in time.
    httpRequest(url: string, method: string, headers?: { [key: string]: string }, body?: string, timeoutMs?: number): { code: number; headers: { [key: string]: string[] }; body: string }

    // Database
    sqlQuery(sql: string, args?: any[]): { [column: string]: any }[]

    // Misc
    uuidv4(): string

    // Crypto
    bcryptHash(input: string): string
    bcryptCompare(hash: string, plaintext: string): boolean
    md5Hash(input: string): string
    sha256Hash(input: string): string
    hmacSHA256Hash(input: string, key: string): Uint8Array
    rsaSHA256Hash(input: string, key: string): string

    // Other commonly used APIs
    uuidV4(): string
    logger: Logger
  }
}
