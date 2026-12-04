/*============================================================================================================================================
                                                              LIBRARY.TS
============================================================================================================================================*/
// 💾 Local component library + session autosave (browser localStorage, no server required).

import type { LibraryEntry, PropDocument } from '../core/types';

const LIBRARY_KEY = 'solidarc.library.v2';
const SESSION_KEY = 'solidarc.session.v2';
const MAX_ENTRIES = 60;

function readJson<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

function writeJson(key: string, value: unknown): boolean {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
}

export interface SessionSnapshot {
    document: PropDocument;
    savedAt: string;
    wireframe: boolean;
    grid: boolean;
}

export class PropLibrary {
    private entries: LibraryEntry[] = readJson<LibraryEntry[]>(LIBRARY_KEY, []);

    list(): LibraryEntry[] {
        return [...this.entries].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    }

    count(): number {
        return this.entries.length;
    }

    save(document: PropDocument, thumbnail?: string): LibraryEntry {
        const entry: LibraryEntry = {
            id: document.stableIdentifier,
            title: document.title,
            componentId: document.componentId,
            category: document.definition?.category ?? 'Saved',
            createdAt: new Date().toISOString(),
            source: 'saved',
            document: JSON.parse(JSON.stringify(document)) as PropDocument,
            thumbnail,
        };

        this.entries = [entry, ...this.entries.filter((existing) => existing.id !== entry.id)].slice(0, MAX_ENTRIES);
        if (!writeJson(LIBRARY_KEY, this.entries)) {
            // Retry without thumbnails if the quota was blown by preview images.
            this.entries = this.entries.map((existing) => ({ ...existing, thumbnail: undefined }));
            writeJson(LIBRARY_KEY, this.entries);
        }
        return entry;
    }

    remove(id: string): void {
        this.entries = this.entries.filter((entry) => entry.id !== id);
        writeJson(LIBRARY_KEY, this.entries);
    }

    get(id: string): LibraryEntry | undefined {
        return this.entries.find((entry) => entry.id === id);
    }

    clear(): void {
        this.entries = [];
        writeJson(LIBRARY_KEY, this.entries);
    }

    saveSession(snapshot: SessionSnapshot): void {
        writeJson(SESSION_KEY, snapshot);
    }

    loadSession(): SessionSnapshot | undefined {
        const snapshot = readJson<SessionSnapshot | undefined>(SESSION_KEY, undefined);
        if (!snapshot?.document?.componentId) return undefined;
        return snapshot;
    }

    clearSession(): void {
        try {
            localStorage.removeItem(SESSION_KEY);
        } catch {
            /* storage unavailable */
        }
    }
}
