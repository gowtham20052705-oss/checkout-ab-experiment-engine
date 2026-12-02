import duckdb, os, glob, time

con = duckdb.connect()
sql_files = sorted(glob.glob(os.path.join("queries", "*.sql")))

for sql_path in sql_files:
    name = os.path.basename(sql_path)
    with open(sql_path, "r", encoding="utf-8") as f:
        sql = f.read()
    t0 = time.perf_counter()
    res = con.execute(sql).df()
    print(f"OK {name}: {len(res)} rows ({time.perf_counter()-t0:.3f}s)")
