"""Persist real events. Local JSONL is deliberately labelled development-only."""
import json, os
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[2]
def utc(ms=None):
    return datetime.fromtimestamp((ms/1000 if ms is not None else datetime.now(timezone.utc).timestamp()), timezone.utc).isoformat(timespec="milliseconds").replace("+00:00","Z")

class Store:
    def __init__(self):
        self.kind = os.getenv("COCKPIT_STORAGE","jsonl")
        self.path = ROOT/"data"/"events.jsonl"
        self.path.parent.mkdir(exist_ok=True)
        if self.kind not in ("jsonl","mysql"):
            raise ValueError("COCKPIT_STORAGE must be jsonl or mysql")
    def connection(self):
        import mysql.connector
        return mysql.connector.connect(host=os.getenv("MYSQL_HOST","127.0.0.1"),port=int(os.getenv("MYSQL_PORT","3306")),user=os.getenv("MYSQL_USER","cockpit"),password=os.getenv("MYSQL_PASSWORD",""),database=os.getenv("MYSQL_DATABASE","smart_cockpit"))
    def write(self, table, row):
        if self.kind == "jsonl":
            with self.path.open("a",encoding="utf-8") as f:
                f.write(json.dumps({"table":table,**row},ensure_ascii=False)+"\n")
            return
        if table not in ("TestSession","Trial","InteractionEvent"):
            raise ValueError("Unknown table")
        def value(v):
            return v[:-1].replace("T"," ") if isinstance(v,str) and len(v)==24 and v.endswith("Z") else v
        fields=list(row)
        sql=f"INSERT INTO {table} ({','.join(fields)}) VALUES ({','.join(['%s']*len(fields))}) ON DUPLICATE KEY UPDATE "+",".join(f"{k}=VALUES({k})" for k in fields[1:])
        with self.connection() as conn:
            with conn.cursor() as c:
                c.execute(sql,[value(row[k]) for k in fields])
            conn.commit()
    def events(self, session_id):
        if self.kind=="jsonl":
            if not self.path.exists(): return []
            return [r for line in self.path.read_text().splitlines() if (r:=json.loads(line)).get("table")=="InteractionEvent" and r["session_id"]==session_id]
        with self.connection() as conn:
            with conn.cursor(dictionary=True) as c:
                c.execute("SELECT * FROM InteractionEvent WHERE session_id=%s ORDER BY timestamp DESC",(session_id,))
                return c.fetchall()
