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


## Version 2 progress (26 December 2026)
- Added a browser-side CSV import path for broker-exported historical OHLCV data (`technical.js`).
- Calculates RSI(14), MACD(12,26,9), EMA(20/50), SMA(20/50/200), Bollinger Bands(20,2), ATR(14), 20-bar support/resistance and basic candle formations.
- Daily, weekly and monthly views are supported by aggregating uploaded daily candles. CSV data stays in the user's browser and is not sent to a server.
- This is an initial technical module, not a live broker API connection. ADX, Fibonacci, advanced chart-pattern detection, financials, news, brokerage reports, AI scenarios and the full 0–10 scoring system remain pending.
- CSV format: headers should include Date, Open, High, Low, Close; Volume is recommended. Use a sufficiently long daily history, especially for weekly/monthly and 200-period averages.


## Angel One SmartAPI integration scaffold (Version 2)

The repository now contains a personal-account backend under backend/:
- POST /api/angel/login: forwards the user's PIN and current 6-digit TOTP to Angel One; it does not log or persist either value.
- POST /api/angel/candles: retrieves historical candles for a supplied NSE/BSE instrument token and interval.
- GET /health: reports whether the backend environment is configured.
- No order placement, modification or cancellation endpoints exist.

### Deploy the private backend
1. Sign in to Render and choose New → Blueprint; connect this repository.
2. Render reads render.yaml and creates the backend service. The free service may sleep when idle.
3. In the Render service's Environment settings, set ANGEL_API_KEY, ANGEL_CLIENT_CODE, CLIENT_LOCAL_IP, CLIENT_PUBLIC_IP, and MAC_ADDRESS using values from your own SmartAPI app/account and hosting environment. Never put these in this repository or send them in chat.
4. Keep ALLOWED_ORIGIN set to the exact deployed frontend origin. The current value is the GitHub Pages origin for this repository.
5. Open the Render service URL plus /health. It should return ok: true and credentialsConfigured: true after all required variables are set.

### Important limitations
- This is a backend integration scaffold; it is not yet connected to a broker account and has not been live-tested with account credentials.
- Angel One SmartAPI login needs the user's own account PIN and current TOTP. Enter these only in a future secure login form served over HTTPS; never share them with anyone.
- Historical candle requests require Angel One's numeric instrument token. The app still needs an instrument-master lookup and broker UI wiring.
- SmartAPI rate limits and service availability apply. Historical data may be throttled; handle errors and cache responsibly.
- Use SmartAPI only for your own account and in accordance with Angel One's terms. No trading/order endpoints are included.
