set -eu
export PYTHONHASHSEED=0
node tokenize.cjs
python3 rank.py
python3 evaluate.py
node loc.cjs
python3 loc.py
node verify.cjs
