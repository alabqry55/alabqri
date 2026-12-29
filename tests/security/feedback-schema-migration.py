#!/usr/bin/env python3
"""Offline SQLite rehearsal for migration 0013; never connects to D1."""
import sqlite3
from pathlib import Path

migration = Path("migrations/0013_feedback_comments_schema_repair.sql").read_text(encoding="utf-8")
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE feedback_meta (id INTEGER PRIMARY KEY CHECK(id=1), likes INTEGER NOT NULL DEFAULT 370);
INSERT INTO feedback_meta(id, likes) VALUES (1, 412);
CREATE TABLE feedback_ratings (
  rating TEXT PRIMARY KEY CHECK(rating IN ('excellent','good','average','suggestion')),
  count INTEGER NOT NULL DEFAULT 0
);
INSERT INTO feedback_ratings(rating,count) VALUES ('excellent',251),('good',64);
""")
before_meta = db.execute("SELECT id, likes FROM feedback_meta").fetchall()
before_ratings = db.execute("SELECT rating, count FROM feedback_ratings ORDER BY rating").fetchall()
db.executescript(migration)
db.executescript(migration)  # CREATE IF NOT EXISTS must be safe on rerun.
assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
assert db.execute("PRAGMA foreign_key_check").fetchall() == []
assert db.execute("SELECT id, likes FROM feedback_meta").fetchall() == before_meta
assert db.execute("SELECT rating, count FROM feedback_ratings ORDER BY rating").fetchall() == before_ratings
db.execute(
    "INSERT INTO feedback(name, text, rating) VALUES (?, ?, ?)",
    ("زائر", "اختبار محلي", "excellent"),
)
row = db.execute("SELECT name, text, rating FROM feedback").fetchone()
assert row == ("زائر", "اختبار محلي", "excellent")
assert db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name='idx_feedback_created_at'").fetchone()[0] == 1
print("PASS: migration 0013 creates feedback and index; preserves likes/ratings; rerun safe; integrity OK.")
db.close()
