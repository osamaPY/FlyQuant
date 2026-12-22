from __future__ import annotations

import argparse
import json
import math
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import Request, urlopen

import yfinance as yf

ROOT = Path(__file__).resolve().parents[1]
SYMBOLS = {"bitcoin": "BTC-USD", "ether": "ETH-USD"}  # the fly trades bitcoin; ether is only used in the hedging game


BOOK = "https://api.exchange.coinbase.com/products/BTC-USD/book?level=2"
BUCKET, BUCKETS = 0.0004, 50  # share of the price per bucket, buckets on each side


def fetch_book() -> None:
    """One real snapshot of who wanted to buy and sell Bitcoin, summed into small price buckets."""
    with urlopen(Request(BOOK, headers={"User-Agent": "market-data-script"}), timeout=20) as response:
        raw = json.load(response)
    middle = (float(raw["bids"][0][0]) + float(raw["asks"][0][0])) / 2.0
    book = {"time": datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC"), "source": "Coinbase Exchange public order book", "price": middle, "bucket": BUCKET}
    for side in ("bids", "asks"):
        dollars, coins = [0.0] * BUCKETS, [0.0] * BUCKETS
        for price, size, _ in raw[side]:
            place = math.floor(abs(float(price) / middle - 1.0) / BUCKET)
            if place < BUCKETS:
                dollars[place] += float(price) * float(size)
                coins[place] += float(size)
        book[side] = {"dollars": [round(value) for value in dollars], "coins": [round(value, 6) for value in coins]}
    output = ROOT / "data" / "raw" / "book.json"
    output.write_text(json.dumps(book), encoding="utf-8")
    print(f"Saved the {book['time']} order book around ${middle:,.0f} to {output.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Download daily coin prices, or one order book snapshot.")
    parser.add_argument("--market", choices=(*SYMBOLS, "book"), default="bitcoin")
    parser.add_argument("--start", default="2014-01-01", help="First day; both coins start later, at their first day on Yahoo.")
    parser.add_argument("--end", default="2026-12-22", help="Exclusive end date; fixed so the run is reproducible.")
    args = parser.parse_args()
    if args.market == "book":
        fetch_book()
        return
    symbol = SYMBOLS[args.market]
    data = yf.download(
        symbol,
        start=args.start,
        end=args.end,
        auto_adjust=True,
        actions=False,
        progress=False,
        threads=False,
        timeout=20,
        multi_level_index=False,
    )
    if data is None or data.empty:
        raise SystemExit(f"Yahoo Finance returned no {symbol} rows; check connectivity and the requested date range.")
    data.index.name = "date"
    data.columns = [str(column).strip().lower().replace(" ", "_") for column in data.columns]
    required = {"open", "high", "low", "close", "volume"}
    missing = required.difference(data.columns)
    if missing:
        raise SystemExit(f"The provider response is missing expected fields: {', '.join(sorted(missing))}")
    output = ROOT / "data" / "raw" / f"{args.market}.csv"
    output.parent.mkdir(parents=True, exist_ok=True)
    data.to_csv(output, float_format="%.8f")
    print(f"Saved {len(data):,} adjusted daily {symbol} rows to {output.relative_to(ROOT)}")
    print(f"Period: {data.index.min().date()} to {data.index.max().date()}")


if __name__ == "__main__":
    main()
