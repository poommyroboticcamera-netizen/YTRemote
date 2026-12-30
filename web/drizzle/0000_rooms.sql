CREATE TABLE rooms (
 id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, owner TEXT NOT NULL, invite TEXT NOT NULL,
 guest TEXT, waiting TEXT, requested INTEGER, seen INTEGER NOT NULL, state TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX rooms_expire ON rooms(seen);
--> statement-breakpoint
CREATE TABLE events (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 at INTEGER NOT NULL, nonce TEXT NOT NULL, command TEXT NOT NULL, UNIQUE(room,nonce)
);
--> statement-breakpoint
CREATE TABLE limits (k TEXT PRIMARY KEY, attempts INTEGER NOT NULL, until INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX limits_expire ON limits(until);
