"""Read-only connectivity/schema verification; does not insert fake research data."""
import os
import mysql.connector
with mysql.connector.connect(host=os.environ["MYSQL_HOST"],port=int(os.environ["MYSQL_PORT"]),user=os.environ["MYSQL_USER"],password=os.environ["MYSQL_PASSWORD"],database=os.environ["MYSQL_DATABASE"]) as conn:
    with conn.cursor() as c:
        c.execute("SHOW TABLES")
        actual={row[0] for row in c.fetchall()}
        expected={"TestSession","Trial","InteractionEvent"}
        if not expected <= actual:
            raise SystemExit(f"MySQL schema incomplete: {actual}")
        print("MySQL connection and three D4 tables verified.")
