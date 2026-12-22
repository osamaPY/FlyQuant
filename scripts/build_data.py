"""Rebuild data/processed: first the tables of the whole brain, then the piece of it that FlyQuant uses.

Usage:  .venv/Scripts/python.exe scripts/build_data.py

The two notebooks are the pipeline; this script just runs them. One source of truth.
"""

import os
import subprocess
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
RUN_DIR = PROJECT / "runs" / "notebook_runs"
RUN_DIR.mkdir(parents=True, exist_ok=True)

env = {**os.environ, "PATH": os.pathsep.join((str(Path(sys.executable).parent), os.environ.get("PATH", "")))}
for name in ("02_preprocess.ipynb", "03_subgraph.ipynb"):
    print(f"running {name} ...", flush=True)
    completed = subprocess.run(
        [
            sys.executable, "-m", "nbconvert",
            "--to", "notebook", "--execute",
            str(PROJECT / "notebooks" / name),
            "--output-dir", str(RUN_DIR),
            "--ExecutePreprocessor.timeout=1800",
            "--ExecutePreprocessor.kernel_name=python3",
        ],
        cwd=PROJECT,
        env=env,
        check=False,
    )
    if completed.returncode:  # the second needs what the first one makes
        raise SystemExit(completed.returncode)
print("done. outputs in data/processed/")
