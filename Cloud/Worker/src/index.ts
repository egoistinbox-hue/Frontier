// Frontier AutoSpace Cloudflare Free-Tier Gateway Worker
// Responsibilities:
// 1. Launcher manifest & R2 build metadata (/manifest.json)
// 2. Unified Identity Verification: Xsolla (Google OAuth) + Epic Online Services JWT -> Canonical account_id
// 3. Cross-Provider Account Linking & Merge (/account/link) — zero duplicate accounts/purchases
// 4. Photon Custom Authentication Webhook (/photon/auth)
// 5. Canonical `.UserProfile` Cloud Save Sync (/cloud/profile)
// 6. Xsolla Pay Station Checkout + Signature-Verified Webhooks (/xsolla/checkout, /xsolla/webhook)
// 7. Atomic Promo/Creator Code Redemption (/cloud/redeem)

export interface Env {
    AUTOSPACE_DB: D1Database;
    JWKS_CACHE: KVNamespace;
    LAUNCHER_BUCKET: R2Bucket;

    ENVIRONMENT: string;
    EPIC_CLIENT_ID: string;
    EPIC_SANDBOX_ID: string;
    EPIC_DEPLOYMENT_ID: string;
    XSOLLA_PROJECT_ID: string;
    XSOLLA_MERCHANT_ID: string;
    XSOLLA_LOGIN_PROJECT_ID: string;
    LAUNCHER_LATEST_VERSION: string;
    LAUNCHER_MIN_VERSION: string;
    LAUNCHER_R2_PUBLIC_BASE_URL: string;

    // Wrangler Secrets
    XSOLLA_API_KEY?: string;
    XSOLLA_WEBHOOK_SECRET?: string;
    XSOLLA_LOGIN_SECRET?: string;
    PHOTON_WEBHOOK_SECRET?: string;
}

type IdentityProvider = 'xsolla_google' | 'xsolla' | 'epic_eas' | 'epic_puid';

interface VerifiedIdentity {
    provider: IdentityProvider;
    externalId: string;
    displayName: string;
    email: string | null;
    emailVerified: boolean;
    issuer: string;
}

interface AccountRow {
    account_id: string;
    display_name: string;
    primary_email: string | null;
    primary_email_verified: number;
    credits: number;
    epiccoin: number;
    pigment: number;
    voltcoin: number;
    owned_clusters_mask: number;
    equipped_cluster_idx: number;
    installed_apps_mask: number;
    purchased_skus_json: string;
    profile_revision: number;
    profile_updated_unix_ms: number;
    profile_sha256: string | null;
    profile_payload_b64: string | null;
    created_unix_ms: number;
    updated_unix_ms: number;
}

interface JwkKey {
    kid?: string;
    kty: string;
    alg?: string;
    use?: string;
    n?: string;
    e?: string;
    crv?: string;
    x?: string;
    y?: string;
}

const EPIC_JWKS_URL = 'https://api.epicgames.dev/epic/oauth/v2/.well-known/jwks.json';
const XSOLLA_JWKS_URL = 'https://login.xsolla.com/api/oauth2/jwks';

const SKU_CATALOG: Record<
    string,
    { credits?: number; epiccoin?: number; pigment?: number; clusterBit?: number; appBit?: number }
> = {
    epiccoin_pack_small: { epiccoin: 12000 },
    epiccoin_pack_pro: { epiccoin: 50000 },
    cluster_apex: { clusterBit: 1 << 1 },
    cluster_cyber: { clusterBit: 1 << 2 },
    cluster_chrono: { clusterBit: 1 << 3 },
    arcade_neon_drift: { appBit: 1 << 0 },
};

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
        },
    });
}

function base64UrlDecodeBytes(input: string): Uint8Array {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; ++i) {
        out[i] = bin.charCodeAt(i);
    }
    return out;
}

function base64UrlDecodeText(input: string): string {
    return new TextDecoder().decode(base64UrlDecodeBytes(input));
}

function timingSafeEqualHex(a: string, b: string): boolean {
    if (a.length !== b.length) {
        return false;
    }
    let diff = 0;
    for (let i = 0; i < a.length; ++i) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

async function sha1Hex(text: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

async function fetchCachedJwks(env: Env, cacheKey: string, url: string): Promise<JwkKey[]> {
    const cached = await env.JWKS_CACHE.get(cacheKey, 'json') as { keys?: JwkKey[] } | null;
    if (cached?.keys && Array.isArray(cached.keys)) {
        return cached.keys;
    }
    const resp = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!resp.ok) {
        throw new Error(`JWKS fetch failed (${resp.status}) for ${url}`);
    }
    const doc = (await resp.json()) as { keys?: JwkKey[] };
    if (!doc.keys || !Array.isArray(doc.keys)) {
        throw new Error(`Malformed JWKS response from ${url}`);
    }
    await env.JWKS_CACHE.put(cacheKey, JSON.stringify(doc), { expirationTtl: 3600 });
    return doc.keys;
}

async function verifyJwtWithJwks(
    token: string,
    keys: JwkKey[],
    expectedAudience: string | null,
): Promise<Record<string, unknown>> {
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new Error('Malformed JWT');
    }
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlDecodeText(headerB64)) as { alg?: string; kid?: string };
    const payload = JSON.parse(base64UrlDecodeText(payloadB64)) as Record<string, unknown>;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < nowSec - 30) {
        throw new Error('JWT expired');
    }
    if (expectedAudience) {
        const aud = payload.aud;
        const audOk =
            aud === expectedAudience ||
            (Array.isArray(aud) && aud.includes(expectedAudience));
        if (!audOk) {
            throw new Error('JWT audience mismatch');
        }
    }

    const candidates = header.kid
        ? keys.filter((k) => k.kid === header.kid)
        : keys;
    const signedBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = base64UrlDecodeBytes(sigB64);

    for (const jwk of candidates) {
        const alg = header.alg ?? jwk.alg ?? 'RS256';
        let importAlg: RsaHashedImportParams | EcKeyImportParams;
        let verifyAlg: AlgorithmIdentifier | EcdsaParams;
        if (alg === 'RS256' && jwk.kty === 'RSA') {
            importAlg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
            verifyAlg = { name: 'RSASSA-PKCS1-v1_5' };
        } else if (alg === 'ES256' && jwk.kty === 'EC') {
            importAlg = { name: 'ECDSA', namedCurve: 'P-256' };
            verifyAlg = { name: 'ECDSA', hash: 'SHA-256' };
        } else {
            continue;
        }
        const cryptoKey = await crypto.subtle.importKey('jwk', jwk, importAlg, false, ['verify']);
        const valid = await crypto.subtle.verify(verifyAlg, cryptoKey, sigBytes, signedBytes);
        if (valid) {
            return payload;
        }
    }
    throw new Error('JWT signature verification failed');
}

async function verifyJwtWithHmacSha256(token: string, secret: string): Promise<Record<string, unknown>> {
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new Error('Malformed JWT');
    }
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlDecodeText(headerB64)) as { alg?: string };
    if (header.alg !== 'HS256') {
        throw new Error('Expected HS256 JWT');
    }
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify'],
    );
    const valid = await crypto.subtle.verify(
        'HMAC',
        key,
        base64UrlDecodeBytes(sigB64),
        new TextEncoder().encode(`${headerB64}.${payloadB64}`),
    );
    if (!valid) {
        throw new Error('HS256 JWT signature invalid');
    }
    const payload = JSON.parse(base64UrlDecodeText(payloadB64)) as Record<string, unknown>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < nowSec - 30) {
        throw new Error('JWT expired');
    }
    return payload;
}

async function verifyExternalToken(
    env: Env,
    token: string,
    providerHint?: string,
): Promise<VerifiedIdentity> {
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new Error('Invalid JWT structure');
    }
    const unverifiedPayload = JSON.parse(base64UrlDecodeText(parts[1])) as Record<string, unknown>;
    const iss = String(unverifiedPayload.iss ?? '');

    const looksEpic =
        providerHint === 'epic' ||
        providerHint === 'epic_eas' ||
        providerHint === 'epic_puid' ||
        iss.includes('epicgames');

    if (looksEpic) {
        const keys = await fetchCachedJwks(env, 'jwks:epic:v2', EPIC_JWKS_URL);
        const payload = await verifyJwtWithJwks(
            token,
            keys,
            env.EPIC_CLIENT_ID ? env.EPIC_CLIENT_ID : null,
        );
        const sub = String(payload.sub ?? '');
        if (!sub) {
            throw new Error('Epic JWT missing sub');
        }
        const isPuid = typeof payload.puid === 'string' || iss.includes('/auth/v1/oauth') === false;
        const externalId = String(payload.puid ?? sub);
        const provider: IdentityProvider = payload.puid ? 'epic_puid' : 'epic_eas';
        return {
            provider: isPuid && provider === 'epic_puid' ? 'epic_puid' : 'epic_eas',
            externalId,
            displayName: String(payload.dn ?? payload.nickname ?? 'EpicDriver'),
            email: typeof payload.email === 'string' ? payload.email.toLowerCase() : null,
            emailVerified: payload.email_verified === true,
            issuer: String(payload.iss ?? ''),
        };
    }

    // Xsolla Login (including Google OAuth social login via Xsolla)
    const header = JSON.parse(base64UrlDecodeText(parts[0])) as { alg?: string };
    let payload: Record<string, unknown>;
    if (header.alg === 'HS256' && env.XSOLLA_LOGIN_SECRET) {
        payload = await verifyJwtWithHmacSha256(token, env.XSOLLA_LOGIN_SECRET);
    } else {
        const keys = await fetchCachedJwks(env, 'jwks:xsolla:v2', XSOLLA_JWKS_URL);
        payload = await verifyJwtWithJwks(
            token,
            keys,
            env.XSOLLA_LOGIN_PROJECT_ID ? env.XSOLLA_LOGIN_PROJECT_ID : null,
        );
    }
    const sub = String(payload.sub ?? payload.id ?? '');
    if (!sub) {
        throw new Error('Xsolla JWT missing sub');
    }
    const socialProvider = String(payload.provider ?? payload.auth_provider ?? '');
    const isGoogle = socialProvider.toLowerCase().includes('google') || payload.is_google === true;
    return {
        provider: isGoogle ? 'xsolla_google' : 'xsolla',
        externalId: sub,
        displayName: String(payload.nickname ?? payload.name ?? payload.username ?? 'GoogleDriver'),
        email: typeof payload.email === 'string' ? payload.email.toLowerCase() : null,
        emailVerified: payload.is_email_confirmed === true || payload.email_verified === true,
        issuer: String(payload.iss ?? 'xsolla'),
    };
}

async function findAccountByIdentity(
    db: D1Database,
    provider: IdentityProvider,
    externalId: string,
): Promise<AccountRow | null> {
    return await db
        .prepare(
            `SELECT a.* FROM accounts a
             INNER JOIN account_identities i ON i.account_id = a.account_id
             WHERE i.provider = ?1 AND i.external_id = ?2
             LIMIT 1`,
        )
        .bind(provider, externalId)
        .first<AccountRow>();
}

async function resolveOrCreateCanonicalAccount(
    db: D1Database,
    identity: VerifiedIdentity,
): Promise<{ account: AccountRow; created: boolean; existingEmailMatchHint: boolean }> {
    const existing = await findAccountByIdentity(db, identity.provider, identity.externalId);
    if (existing) {
        return { account: existing, created: false, existingEmailMatchHint: false };
    }

    // Security check: if a DIFFERENT account already owns this verified email, flag a hint so the client
    // prompts the user to link rather than silently creating a duplicate OR silently auto-merging unverified claims.
    let emailMatchAccount: { account_id: string } | null = null;
    if (identity.email && identity.emailVerified) {
        emailMatchAccount = await db
            .prepare(
                `SELECT account_id FROM account_identities
                 WHERE verified_email = ?1 AND email_verified = 1
                 LIMIT 1`,
            )
            .bind(identity.email)
            .first<{ account_id: string }>();
    }

    const now = Date.now();
    const accountId = `acct_${crypto.randomUUID().replace(/-/g, '')}`;
    await db.batch([
        db
            .prepare(
                `INSERT INTO accounts (
                    account_id, display_name, primary_email, primary_email_verified,
                    created_unix_ms, updated_unix_ms
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?5)`,
            )
            .bind(
                accountId,
                identity.displayName.slice(0, 48),
                identity.email,
                identity.emailVerified ? 1 : 0,
                now,
            ),
        db
            .prepare(
                `INSERT INTO account_identities (
                    provider, external_id, account_id, verified_email, email_verified, linked_unix_ms
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
            )
            .bind(
                identity.provider,
                identity.externalId,
                accountId,
                identity.email,
                identity.emailVerified ? 1 : 0,
                now,
            ),
    ]);

    const createdAccount = await db
        .prepare('SELECT * FROM accounts WHERE account_id = ?1')
        .bind(accountId)
        .first<AccountRow>();
    if (!createdAccount) {
        throw new Error('Failed to load newly created account');
    }
    return {
        account: createdAccount,
        created: true,
        existingEmailMatchHint: emailMatchAccount !== null,
    };
}

async function mergeAndLinkAccounts(
    db: D1Database,
    keepAccount: AccountRow,
    secondaryIdentity: VerifiedIdentity,
): Promise<{ account: AccountRow; mergedFromAccountId: string | null }> {
    const now = Date.now();
    const existingSecondaryOwner = await findAccountByIdentity(
        db,
        secondaryIdentity.provider,
        secondaryIdentity.externalId,
    );

    if (!existingSecondaryOwner) {
        await db
            .prepare(
                `INSERT INTO account_identities (
                    provider, external_id, account_id, verified_email, email_verified, linked_unix_ms
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
            )
            .bind(
                secondaryIdentity.provider,
                secondaryIdentity.externalId,
                keepAccount.account_id,
                secondaryIdentity.email,
                secondaryIdentity.emailVerified ? 1 : 0,
                now,
            )
            .run();
        return { account: keepAccount, mergedFromAccountId: null };
    }

    if (existingSecondaryOwner.account_id === keepAccount.account_id) {
        return { account: keepAccount, mergedFromAccountId: null };
    }

    // Merge `existingSecondaryOwner` (drop) into `keepAccount` (keep) atomically:
    // union purchased SKUs, bitwise-OR cluster/app masks, preserve total wallet balances, keep newest `.UserProfile`
    const keepSkus = JSON.parse(keepAccount.purchased_skus_json || '[]') as string[];
    const dropSkus = JSON.parse(existingSecondaryOwner.purchased_skus_json || '[]') as string[];
    const mergedSkus = Array.from(new Set([...keepSkus, ...dropSkus]));
    const useDropProfile = existingSecondaryOwner.profile_revision > keepAccount.profile_revision;

    await db.batch([
        db
            .prepare(
                `UPDATE accounts SET
                    credits = ?2,
                    epiccoin = ?3,
                    pigment = ?4,
                    voltcoin = ?5,
                    owned_clusters_mask = ?6,
                    installed_apps_mask = ?7,
                    purchased_skus_json = ?8,
                    profile_revision = ?9,
                    profile_updated_unix_ms = ?10,
                    profile_sha256 = ?11,
                    profile_payload_b64 = ?12,
                    updated_unix_ms = ?13
                 WHERE account_id = ?1`,
            )
            .bind(
                keepAccount.account_id,
                keepAccount.credits + existingSecondaryOwner.credits,
                keepAccount.epiccoin + existingSecondaryOwner.epiccoin,
                keepAccount.pigment + existingSecondaryOwner.pigment,
                keepAccount.voltcoin + existingSecondaryOwner.voltcoin,
                keepAccount.owned_clusters_mask | existingSecondaryOwner.owned_clusters_mask,
                keepAccount.installed_apps_mask | existingSecondaryOwner.installed_apps_mask,
                JSON.stringify(mergedSkus),
                useDropProfile ? existingSecondaryOwner.profile_revision : keepAccount.profile_revision,
                useDropProfile
                    ? existingSecondaryOwner.profile_updated_unix_ms
                    : keepAccount.profile_updated_unix_ms,
                useDropProfile ? existingSecondaryOwner.profile_sha256 : keepAccount.profile_sha256,
                useDropProfile ? existingSecondaryOwner.profile_payload_b64 : keepAccount.profile_payload_b64,
                now,
            ),
        db
            .prepare('UPDATE account_identities SET account_id = ?1 WHERE account_id = ?2')
            .bind(keepAccount.account_id, existingSecondaryOwner.account_id),
        db
            .prepare('UPDATE purchases SET account_id = ?1 WHERE account_id = ?2')
            .bind(keepAccount.account_id, existingSecondaryOwner.account_id),
        db
            .prepare('UPDATE OR IGNORE code_redemptions SET account_id = ?1 WHERE account_id = ?2')
            .bind(keepAccount.account_id, existingSecondaryOwner.account_id),
        db
            .prepare('DELETE FROM accounts WHERE account_id = ?1')
            .bind(existingSecondaryOwner.account_id),
    ]);

    const merged = await db
        .prepare('SELECT * FROM accounts WHERE account_id = ?1')
        .bind(keepAccount.account_id)
        .first<AccountRow>();
    if (!merged) {
        throw new Error('Failed to read merged account');
    }
    return { account: merged, mergedFromAccountId: existingSecondaryOwner.account_id };
}

function formatPublicAccount(account: AccountRow, linkedProviders: string[]) {
    return {
        accountId: account.account_id,
        displayName: account.display_name,
        linkedProviders,
        wallet: {
            credits: account.credits,
            epiccoin: account.epiccoin,
            pigment: account.pigment,
            voltcoin: account.voltcoin,
        },
        entitlements: {
            ownedClustersMask: account.owned_clusters_mask,
            equippedClusterIndex: account.equipped_cluster_idx,
            installedAppsMask: account.installed_apps_mask,
            purchasedSkus: JSON.parse(account.purchased_skus_json || '[]'),
        },
        profile: {
            fileSuffix: '.UserProfile',
            revision: account.profile_revision,
            updatedUnixMs: account.profile_updated_unix_ms,
            sha256: account.profile_sha256,
        },
    };
}

async function listLinkedProviders(db: D1Database, accountId: string): Promise<string[]> {
    const rows = await db
        .prepare('SELECT provider FROM account_identities WHERE account_id = ?1')
        .bind(accountId)
        .all<{ provider: string }>();
    return (rows.results ?? []).map((r) => r.provider);
}

async function authenticateBearer(request: Request, env: Env): Promise<{
    identity: VerifiedIdentity;
    account: AccountRow;
    existingEmailMatchHint: boolean;
}> {
    const auth = request.headers.get('Authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!token) {
        throw new Error('Missing Bearer token');
    }
    const hint = request.headers.get('X-Auth-Provider') ?? undefined;
    const identity = await verifyExternalToken(env, token, hint);
    const resolved = await resolveOrCreateCanonicalAccount(env.AUTOSPACE_DB, identity);
    return {
        identity,
        account: resolved.account,
        existingEmailMatchHint: resolved.existingEmailMatchHint,
    };
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        try {
            if (request.method === 'GET' && url.pathname === '/health') {
                return jsonResponse({ ok: true, service: 'autospace-cloud-gateway', env: env.ENVIRONMENT });
            }

            if (request.method === 'GET' && url.pathname === '/manifest.json') {
                return jsonResponse({
                    product: 'Frontier.Launcher',
                    latestVersion: env.LAUNCHER_LATEST_VERSION,
                    minRequiredVersion: env.LAUNCHER_MIN_VERSION,
                    r2BaseUrl: env.LAUNCHER_R2_PUBLIC_BASE_URL,
                    saveFormatSuffix: '.UserProfile',
                    authProviders: ['xsolla_google', 'epic_portal'],
                    games: [
                        {
                            id: 'autospace',
                            title: 'AutoSpace',
                            tagline: 'Automotive Studio · Vehicle Configurator · Surfel GI & FrontierOS',
                            version: env.LAUNCHER_LATEST_VERSION,
                            minVersion: env.LAUNCHER_MIN_VERSION,
                            status: 'playable',
                            executable: 'AutoSpaceLaunch',
                            saveFile: 'AutoSpace.UserProfile',
                            photonAppRegionDefault: 'eu',
                            r2Artifact: 'autospace/AutoSpace-latest.zip',
                            patchNotes: [
                                'FrontierOS Connect app with unified Google (Xsolla) + Epic sign-in',
                                'EOS Lobby search, create, join & automatic Photon Realtime room bind',
                                'Portable .UserProfile save format synced across Local, Cloudflare & EOS',
                            ],
                        },
                        {
                            id: 'battlezone',
                            title: 'Project: Battlezone',
                            tagline: 'Tactical Armored Combat · Shared Frontier Account & Photon Cloud',
                            version: '0.0.0-planned',
                            minVersion: '0.0.0-planned',
                            status: 'coming_soon',
                            executable: 'BattlezoneLaunch',
                            saveFile: 'Battlezone.UserProfile',
                            photonAppRegionDefault: 'eu',
                            r2Artifact: null,
                            patchNotes: [
                                'Queued on Frontier Launcher roadmap — reuses the exact same canonical account, wallet & Xsolla/Epic session.',
                            ],
                        },
                    ],
                });
            }

            // Verify Xsolla (Google) or Epic token and return canonical account_id + wallet/entitlements
            if (request.method === 'POST' && url.pathname === '/auth/session') {
                const { account, existingEmailMatchHint } = await authenticateBearer(request, env);
                const providers = await listLinkedProviders(env.AUTOSPACE_DB, account.account_id);
                return jsonResponse({
                    ok: true,
                    existingEmailMatchHint,
                    account: formatPublicAccount(account, providers),
                });
            }

            // Link a secondary login (e.g., Epic <-> Google/Xsolla) into one canonical account_id
            if (request.method === 'POST' && url.pathname === '/account/link') {
                const { account } = await authenticateBearer(request, env);
                const body = (await request.json()) as {
                    secondaryToken?: string;
                    secondaryProvider?: string;
                };
                if (!body.secondaryToken) {
                    return jsonResponse({ ok: false, error: 'Missing secondaryToken' }, 400);
                }
                const secondaryIdentity = await verifyExternalToken(
                    env,
                    body.secondaryToken,
                    body.secondaryProvider,
                );
                const merged = await mergeAndLinkAccounts(env.AUTOSPACE_DB, account, secondaryIdentity);
                const providers = await listLinkedProviders(env.AUTOSPACE_DB, merged.account.account_id);
                return jsonResponse({
                    ok: true,
                    mergedFromAccountId: merged.mergedFromAccountId,
                    account: formatPublicAccount(merged.account, providers),
                });
            }

            // Photon Custom Authentication webhook (Photon passes client token & provider hint)
            if (request.method === 'POST' && url.pathname === '/photon/auth') {
                if (env.PHOTON_WEBHOOK_SECRET) {
                    const secretHdr = request.headers.get('X-Photon-Secret') ?? '';
                    if (!timingSafeEqualHex(secretHdr, env.PHOTON_WEBHOOK_SECRET)) {
                        return jsonResponse({ ResultCode: 3, Message: 'Unauthorized Photon webhook' }, 401);
                    }
                }
                const body = (await request.json().catch(() => ({}))) as {
                    token?: string;
                    provider?: string;
                };
                const token = body.token ?? url.searchParams.get('token') ?? '';
                const provider = body.provider ?? url.searchParams.get('provider') ?? undefined;
                if (!token) {
                    return jsonResponse({ ResultCode: 2, Message: 'Missing auth token' }, 400);
                }
                const identity = await verifyExternalToken(env, token, provider);
                const { account } = await resolveOrCreateCanonicalAccount(env.AUTOSPACE_DB, identity);
                return jsonResponse({
                    ResultCode: 1,
                    UserId: account.account_id,
                    Nickname: account.display_name,
                    Data: {
                        accountId: account.account_id,
                        ownedClustersMask: account.owned_clusters_mask,
                    },
                });
            }

            // Download canonical `.UserProfile` container + server-authoritative wallet/entitlements
            if (request.method === 'GET' && url.pathname === '/cloud/profile') {
                const { account } = await authenticateBearer(request, env);
                const providers = await listLinkedProviders(env.AUTOSPACE_DB, account.account_id);
                return jsonResponse({
                    ok: true,
                    account: formatPublicAccount(account, providers),
                    userProfilePayloadBase64: account.profile_payload_b64,
                });
            }

            // Upload `.UserProfile` container (rejects stale revisions; preserves authoritative wallet/SKUs)
            if (request.method === 'POST' && url.pathname === '/cloud/profile') {
                const { account } = await authenticateBearer(request, env);
                const body = (await request.json()) as {
                    revision?: number;
                    userProfilePayloadBase64?: string;
                    displayName?: string;
                };
                if (!body.userProfilePayloadBase64 || typeof body.revision !== 'number') {
                    return jsonResponse({ ok: false, error: 'Missing revision or payload' }, 400);
                }
                if (body.revision < account.profile_revision) {
                    return jsonResponse(
                        {
                            ok: false,
                            error: 'stale_revision',
                            serverRevision: account.profile_revision,
                            userProfilePayloadBase64: account.profile_payload_b64,
                        },
                        409,
                    );
                }
                const rawBin = Uint8Array.from(atob(body.userProfilePayloadBase64), (c) => c.charCodeAt(0));
                if (rawBin.byteLength > 512 * 1024) {
                    return jsonResponse({ ok: false, error: 'Profile exceeds 512 KB ceiling' }, 413);
                }
                const digest = await sha256Hex(rawBin);
                const now = Date.now();
                await env.AUTOSPACE_DB
                    .prepare(
                        `UPDATE accounts SET
                            display_name = ?2,
                            profile_revision = ?3,
                            profile_updated_unix_ms = ?4,
                            profile_sha256 = ?5,
                            profile_payload_b64 = ?6,
                            updated_unix_ms = ?4
                         WHERE account_id = ?1`,
                    )
                    .bind(
                        account.account_id,
                        (body.displayName ?? account.display_name).slice(0, 48),
                        body.revision,
                        now,
                        digest,
                        body.userProfilePayloadBase64,
                    )
                    .run();
                return jsonResponse({
                    ok: true,
                    revision: body.revision,
                    sha256: digest,
                    updatedUnixMs: now,
                });
            }

            // Create an Xsolla Pay Station token (UserId = canonical account_id so Google & Epic share purchases)
            if (request.method === 'POST' && url.pathname === '/xsolla/checkout') {
                const { account } = await authenticateBearer(request, env);
                if (!env.XSOLLA_API_KEY || !env.XSOLLA_MERCHANT_ID || !env.XSOLLA_PROJECT_ID) {
                    return jsonResponse({ ok: false, error: 'Xsolla not configured on Worker' }, 503);
                }
                const body = (await request.json()) as { sku?: string; sandbox?: boolean };
                const sku = body.sku ?? '';
                if (!SKU_CATALOG[sku]) {
                    return jsonResponse({ ok: false, error: 'Unknown SKU' }, 400);
                }
                const authBasic = btoa(`${env.XSOLLA_MERCHANT_ID}:${env.XSOLLA_API_KEY}`);
                const xsollaResp = await fetch(
                    `https://store.xsolla.com/api/v2/project/${env.XSOLLA_PROJECT_ID}/payment/item/${encodeURIComponent(sku)}`,
                    {
                        method: 'POST',
                        headers: {
                            Authorization: `Basic ${authBasic}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            sandbox: Boolean(body.sandbox),
                            user: {
                                id: { value: account.account_id },
                                name: { value: account.display_name },
                            },
                        }),
                    },
                );
                const xsollaBody = await xsollaResp.json();
                return jsonResponse(xsollaBody, xsollaResp.status);
            }

            // Xsolla Webhook receiver (user_validation, payment, refund)
            if (request.method === 'POST' && url.pathname === '/xsolla/webhook') {
                if (!env.XSOLLA_WEBHOOK_SECRET) {
                    return jsonResponse({ error: { code: 'INVALID_SIGNATURE' } }, 500);
                }
                const rawBody = await request.text();
                const sigHdr = request.headers.get('Authorization') ?? '';
                const providedHex = sigHdr.startsWith('Signature ') ? sigHdr.slice(10).trim().toLowerCase() : '';
                const expectedHex = (await sha1Hex(rawBody + env.XSOLLA_WEBHOOK_SECRET)).toLowerCase();
                if (!providedHex || !timingSafeEqualHex(providedHex, expectedHex)) {
                    return jsonResponse({ error: { code: 'INVALID_SIGNATURE', message: 'Invalid signature' } }, 400);
                }

                const event = JSON.parse(rawBody) as {
                    notification_type?: string;
                    user?: { id?: string };
                    transaction?: { id?: number | string; payment_method_name?: string };
                    purchase?: {
                        total?: { amount?: number; currency?: string };
                        virtual_items?: { items?: Array<{ sku?: string; amount?: number }> };
                    };
                };
                const accountId = event.user?.id ?? '';
                const acct = await env.AUTOSPACE_DB
                    .prepare('SELECT * FROM accounts WHERE account_id = ?1')
                    .bind(accountId)
                    .first<AccountRow>();
                if (!acct) {
                    return jsonResponse({ error: { code: 'INVALID_USER', message: 'Unknown canonical account' } }, 400);
                }

                if (event.notification_type === 'user_validation') {
                    return new Response(null, { status: 204 });
                }

                if (event.notification_type === 'payment') {
                    const txId = String(event.transaction?.id ?? '');
                    const items = event.purchase?.virtual_items?.items ?? [];
                    const now = Date.now();
                    const existingTx = await env.AUTOSPACE_DB
                        .prepare('SELECT external_tx_id FROM purchases WHERE provider = ?1 AND external_tx_id = ?2')
                        .bind('xsolla', txId)
                        .first();
                    if (existingTx) {
                        return new Response(null, { status: 204 });
                    }

                    let epiccoinDelta = 0;
                    let creditsDelta = 0;
                    let clusterMask = acct.owned_clusters_mask;
                    let appMask = acct.installed_apps_mask;
                    const skus = new Set<string>(JSON.parse(acct.purchased_skus_json || '[]'));

                    const stmts: D1PreparedStatement[] = [];
                    for (const item of items) {
                        const sku = item.sku ?? '';
                        const qty = Math.max(1, item.amount ?? 1);
                        const grant = SKU_CATALOG[sku];
                        if (grant) {
                            epiccoinDelta += (grant.epiccoin ?? 0) * qty;
                            creditsDelta += (grant.credits ?? 0) * qty;
                            if (grant.clusterBit) clusterMask |= grant.clusterBit;
                            if (grant.appBit) appMask |= grant.appBit;
                        }
                        if (sku) {
                            skus.add(sku);
                            stmts.push(
                                env.AUTOSPACE_DB
                                    .prepare(
                                        `INSERT INTO purchases (
                                            provider, external_tx_id, account_id, sku, quantity,
                                            amount_cents, currency, status, created_unix_ms
                                         ) VALUES ('xsolla', ?1, ?2, ?3, ?4, ?5, ?6, 'completed', ?7)`,
                                    )
                                    .bind(
                                        `${txId}:${sku}`,
                                        acct.account_id,
                                        sku,
                                        qty,
                                        Math.round((event.purchase?.total?.amount ?? 0) * 100),
                                        event.purchase?.total?.currency ?? 'USD',
                                        now,
                                    ),
                            );
                        }
                    }

                    stmts.push(
                        env.AUTOSPACE_DB
                            .prepare(
                                `UPDATE accounts SET
                                    credits = credits + ?2,
                                    epiccoin = epiccoin + ?3,
                                    owned_clusters_mask = ?4,
                                    installed_apps_mask = ?5,
                                    purchased_skus_json = ?6,
                                    updated_unix_ms = ?7
                                 WHERE account_id = ?1`,
                            )
                            .bind(
                                acct.account_id,
                                creditsDelta,
                                epiccoinDelta,
                                clusterMask,
                                appMask,
                                JSON.stringify(Array.from(skus)),
                                now,
                            ),
                    );
                    await env.AUTOSPACE_DB.batch(stmts);
                    return new Response(null, { status: 204 });
                }

                return new Response(null, { status: 204 });
            }

            // Atomic promo / creator code redemption
            if (request.method === 'POST' && url.pathname === '/cloud/redeem') {
                const { account } = await authenticateBearer(request, env);
                const body = (await request.json()) as { code?: string };
                const code = (body.code ?? '').trim().toUpperCase();
                if (!code) {
                    return jsonResponse({ ok: false, error: 'Missing code' }, 400);
                }
                const row = await env.AUTOSPACE_DB
                    .prepare('SELECT * FROM redeem_codes WHERE code = ?1')
                    .bind(code)
                    .first<{
                        code: string;
                        reward_credits: number;
                        reward_epiccoin: number;
                        reward_pigment: number;
                        reward_sku: string | null;
                        max_uses: number;
                        uses_count: number;
                        expires_unix_ms: number | null;
                    }>();
                const now = Date.now();
                if (!row || row.uses_count >= row.max_uses || (row.expires_unix_ms && row.expires_unix_ms < now)) {
                    return jsonResponse({ ok: false, error: 'Invalid or expired code' }, 404);
                }
                const already = await env.AUTOSPACE_DB
                    .prepare('SELECT 1 FROM code_redemptions WHERE code = ?1 AND account_id = ?2')
                    .bind(code, account.account_id)
                    .first();
                if (already) {
                    return jsonResponse({ ok: false, error: 'Code already redeemed' }, 409);
                }

                const skus = new Set<string>(JSON.parse(account.purchased_skus_json || '[]'));
                if (row.reward_sku) skus.add(row.reward_sku);

                await env.AUTOSPACE_DB.batch([
                    env.AUTOSPACE_DB
                        .prepare('INSERT INTO code_redemptions (code, account_id, redeemed_unix_ms) VALUES (?1, ?2, ?3)')
                        .bind(code, account.account_id, now),
                    env.AUTOSPACE_DB
                        .prepare('UPDATE redeem_codes SET uses_count = uses_count + 1 WHERE code = ?1')
                        .bind(code),
                    env.AUTOSPACE_DB
                        .prepare(
                            `UPDATE accounts SET
                                credits = credits + ?2,
                                epiccoin = epiccoin + ?3,
                                pigment = pigment + ?4,
                                purchased_skus_json = ?5,
                                updated_unix_ms = ?6
                             WHERE account_id = ?1`,
                        )
                        .bind(
                            account.account_id,
                            row.reward_credits,
                            row.reward_epiccoin,
                            row.reward_pigment,
                            JSON.stringify(Array.from(skus)),
                            now,
                        ),
                ]);

                return jsonResponse({
                    ok: true,
                    code,
                    rewardCredits: row.reward_credits,
                    rewardEpiccoin: row.reward_epiccoin,
                    rewardPigment: row.reward_pigment,
                    rewardSku: row.reward_sku,
                });
            }

            return jsonResponse({ ok: false, error: 'Not found' }, 404);
        } catch (err) {
            return jsonResponse(
                { ok: false, error: err instanceof Error ? err.message : 'Internal error' },
                500,
            );
        }
    },
};
