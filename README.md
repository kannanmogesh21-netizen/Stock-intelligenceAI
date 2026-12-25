# Stock Intelligence AI

Mobile-friendly NSE/BSE stock research dashboard.

## Included in this first release
- Stock ticker selector and embedded TradingView chart.
- Dedicated modules for daily/weekly/monthly candlestick analysis and technical indicators.
- Fundamental analysis compared with sector peers.
- Trusted-source company/sector news module.
- Dated and attributable brokerage target-price module.
- AI 12-month sector outlook module.
- Watchlist page based on the user's supplied portfolio.
- Research-only; no order placement.

## Data status
This is the initial dashboard foundation. TradingView chart embedding is active. Verified OHLCV history, calculated indicators and patterns, audited financials/sector peers, live news, brokerage research and AI forecast/scoring services are not yet connected. The overall rating is intentionally blank until those data feeds and a transparent scoring engine are implemented. Do not treat pending fields as signals.

## Deploy
In repository Settings → Pages, select GitHub Actions as the build/deployment source. The workflow in `.github/workflows/pages.yml` publishes the static dashboard on pushes to `main`.

## Next engineering milestones
1. Integrate reliable/licensed NSE/BSE market data and adjusted OHLCV history.
2. Implement 1D/1W/1M indicators and candle/classical pattern detection.
3. Add company financials, sector mapping and peer comparison.
4. Integrate dated exchange/company news and attributable brokerage targets.
5. Build secure backend services for data providers, caching, AI sector scenarios and explainable 0–10 scoring.
6. Add data freshness, tests and validation.

Never commit API keys, broker credentials or personal tokens to this public repository.
