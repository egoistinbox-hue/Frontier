-- Canonical Frontier AutoSpace D1 schema (Free Tier SQLite)
-- Key invariant: ONE canonical `accounts.account_id` per human.
-- Multiple external logins (`xsolla_google`, `epic_eas`, `epic_puid`) map to the same `account_id`
-- via `account_identities`, so purchases, wallet balances, and `.UserProfile` saves never fragment.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
    account_id              TEXT PRIMARY KEY,
    display_name            TEXT NOT NULL DEFAULT 'Nomad',
    primary_email           TEXT DEFAULT NULL,
    primary_email_verified  INTEGER NOT NULL DEFAULT 0,

    -- Authoritative wallet & entitlements (never trusted from client uploads)
    credits                 REAL NOT NULL DEFAULT 12500.0,
    epiccoin                INTEGER NOT NULL DEFAULT 40000,
    pigment                 REAL NOT NULL DEFAULT 1250.0,
    voltcoin                REAL NOT NULL DEFAULT 28.4,
    owned_clusters_mask     INTEGER NOT NULL DEFAULT 1,
    equipped_cluster_idx    INTEGER NOT NULL DEFAULT 0,
    installed_apps_mask     INTEGER NOT NULL DEFAULT 0,
    purchased_skus_json     TEXT NOT NULL DEFAULT '[]',

    -- Canonical `.UserProfile` snapshot (binary Frontier SpaceContainer encoded as base64 or manifest text)
    profile_revision        INTEGER NOT NULL DEFAULT 1,
    profile_updated_unix_ms INTEGER NOT NULL DEFAULT 0,
    profile_sha256          TEXT DEFAULT NULL,
    profile_payload_b64     TEXT DEFAULT NULL,

    created_unix_ms         INTEGER NOT NULL,
    updated_unix_ms         INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS account_identities (
    provider        TEXT NOT NULL, -- 'xsolla_google' | 'xsolla' | 'epic_eas' | 'epic_puid'
    external_id     TEXT NOT NULL,
    account_id      TEXT NOT NULL,
    verified_email  TEXT DEFAULT NULL,
    email_verified  INTEGER NOT NULL DEFAULT 0,
    linked_unix_ms  INTEGER NOT NULL,
    PRIMARY KEY (provider, external_id),
    FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_account_identities_account_id
    ON account_identities(account_id);

CREATE INDEX IF NOT EXISTS idx_account_identities_verified_email
    ON account_identities(verified_email)
    WHERE email_verified = 1 AND verified_email IS NOT NULL;

CREATE TABLE IF NOT EXISTS purchases (
    provider        TEXT NOT NULL, -- 'xsolla' | 'epic_ecom'
    external_tx_id  TEXT NOT NULL,
    account_id      TEXT NOT NULL,
    sku             TEXT NOT NULL,
    quantity        INTEGER NOT NULL DEFAULT 1,
    amount_cents    INTEGER NOT NULL DEFAULT 0,
    currency        TEXT NOT NULL DEFAULT 'USD',
    status          TEXT NOT NULL DEFAULT 'completed', -- 'completed' | 'refunded'
    raw_meta_json   TEXT DEFAULT NULL,
    created_unix_ms INTEGER NOT NULL,
    PRIMARY KEY (provider, external_tx_id),
    FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS redeem_codes (
    code               TEXT PRIMARY KEY,
    reward_credits     REAL NOT NULL DEFAULT 0.0,
    reward_epiccoin    INTEGER NOT NULL DEFAULT 0,
    reward_pigment     REAL NOT NULL DEFAULT 0.0,
    reward_sku         TEXT DEFAULT NULL,
    max_uses           INTEGER NOT NULL DEFAULT 1,
    uses_count         INTEGER NOT NULL DEFAULT 0,
    expires_unix_ms    INTEGER DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS code_redemptions (
    code             TEXT NOT NULL,
    account_id       TEXT NOT NULL,
    redeemed_unix_ms INTEGER NOT NULL,
    PRIMARY KEY (code, account_id),
    FOREIGN KEY (code) REFERENCES redeem_codes(code) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES accounts(account_id) ON DELETE CASCADE
);
