"""Run from the project root with Python and Node installed."""
import json
import random
import subprocess
import sys
from pathlib import Path

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from lambda_function import plan

rng = random.Random(2026)
cases = []
for _ in range(250):
    rows = [{"need": rng.randint(1, 130), "temp": rng.randint(-10, 12)}
            for i in range(rng.randint(1, 15))]
    cases.append([rows, rng.randint(0, sum(r['need'] for r in rows)+40)])
for supply in [0, 1, 2, 30, 9999, 10000]:
    cases.append([[{"need": 10000, "temp": -50}]*30, supply])
js = (folder/'js'/'engine.js').read_text(encoding='utf8') + """
const cases=JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(([r,s])=>alternatives(r,s,simulate(r,s).plan))));
"""
out = subprocess.run(['node','-e',js], input=json.dumps(cases), check=True,
                     text=True, capture_output=True)
for (rows, stock), methods in zip(cases, json.loads(out.stdout), strict=True):
    assert methods[-1][1] == plan(stock, rows), (rows, stock, methods)
    for name, quantities in methods:
        assert sum(quantities) == min(stock, sum(r['need'] for r in rows))
        assert all(type(q) is int and 0 <= q <= r['need']
                   for q, r in zip(quantities, rows, strict=True))
print(f'{len(cases)} scenarios passed')
