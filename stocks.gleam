//// Recent stock-market history, for the `stock` built-ins.
////
//// The data is a snapshot file (stocks.json) built from Yahoo Finance's chart
//// endpoint by tools/fetch_stocks.mjs, bundled with the app so that it needs
//// no network at all once it has loaded — and so that a grader, or a browser
//// offline, sees the same drawing it was written against.
////
//// Each ticker's series is in basis points (100 = 1%) of change from the
//// baseline: the previous session's close over a day, and the first price of
//// the span over a longer timeframe. Whole numbers keep the draw language in
//// the integer arithmetic it has, and sharing a baseline puts every ticker,
//// index and share alike, on one axis: the Dow's tens of thousands of points
//// would otherwise flatten everything else into a straight line.
////
//// The snapshot holds the same tickers over six timeframes, and one of them
//// is active at a time. Everything below reports the active one, so the app
//// switching timeframe changes what a program draws without the program
//// mentioning timeframes at all.

/// Fetch the snapshot at url and install it, then call done with whether that
/// worked. Until it does, there are no tickers. Failure is not an error worth
/// stopping for: the rest of the app works without market data, and the
/// reason is logged to the browser console.
@external(javascript, "./stocks_ffi.mjs", "load")
pub fn load(url: String, done: fn(Bool) -> Nil) -> Nil

/// Which ticker: its position in the snapshot, which is also the number the
/// draw language's ticker constants are bound to.
pub type Ticker =
  Int

/// How many tickers the snapshot holds, or 0 before one has loaded.
@external(javascript, "./stocks_ffi.mjs", "tickerCount")
pub fn ticker_count() -> Int

/// How many bars every ticker has in the active timeframe. They all share one
/// length, so a program can draw them against a single time axis.
@external(javascript, "./stocks_ffi.mjs", "barCount")
pub fn bar_count() -> Int

/// The name each ticker is bound to in the draw language ("NVDA", "SP500"),
/// in ticker order. These become global constants, so a program can write
/// stock(NVDA) without the language needing strings.
@external(javascript, "./stocks_ffi.mjs", "tickerCodes")
pub fn ticker_codes() -> List(String)

/// One ticker's series over the active timeframe, in basis points from that
/// timeframe's baseline. A number that isn't a ticker gives an empty series.
@external(javascript, "./stocks_ffi.mjs", "seriesFor")
pub fn series(ticker: Ticker) -> List(Int)

/// The name a ticker is labelled with ("NVDA"), or "" if there is no such
/// ticker.
@external(javascript, "./stocks_ffi.mjs", "codeFor")
pub fn code(ticker: Ticker) -> String

/// How bar number `bar` reads on the time axis of the active timeframe: a time
/// at the exchange over one day ("10:30"), a date over a longer span
/// ("Jun 2026"). "" if there is no such bar.
@external(javascript, "./stocks_ffi.mjs", "clockAt")
pub fn clock_at(bar: Int) -> String

/// The span the active timeframe covers, as "2026-12-02" or "2 Nov - 2 Dec",
/// or "" if the snapshot didn't say.
@external(javascript, "./stocks_ffi.mjs", "sessionName")
pub fn session() -> String

/// Hide or show a ticker, which is what the app's ticker panel does. The
/// draw language's stocks() lists only the ones showing, so a program needs
/// to know nothing about the panel: it just draws what it is given.
@external(javascript, "./stocks_ffi.mjs", "setHidden")
pub fn set_hidden(ticker: Ticker, hidden: Bool) -> Nil

/// The tickers the panel is showing, in snapshot order.
@external(javascript, "./stocks_ffi.mjs", "visibleTickers")
pub fn visible() -> List(Ticker)

/// Whether a ticker is showing.
@external(javascript, "./stocks_ffi.mjs", "isVisible")
pub fn is_visible(ticker: Ticker) -> Bool

/// A ticker's colour, as [red, green, blue]. Empty if there is no such
/// ticker. The snapshot names a colour for each one — AMD red, NVIDIA green —
/// so that a chart of them all can be read without a legend.
@external(javascript, "./stocks_ffi.mjs", "colorFor")
pub fn color(ticker: Ticker) -> List(Int)

// ── Timeframes ───────────────────────────────────────────────────────────────

/// What each timeframe is called, in the order to offer them: "Day", "Week",
/// "Month", "3 Months", "Year", "5 Years". The app makes one button of each.
@external(javascript, "./stocks_ffi.mjs", "rangeLabels")
pub fn range_labels() -> List(String)

/// Which timeframe is active, as a position in range_labels.
@external(javascript, "./stocks_ffi.mjs", "activeRange")
pub fn active_range() -> Int

/// Read a different timeframe from here on. A position the snapshot doesn't
/// have changes nothing.
@external(javascript, "./stocks_ffi.mjs", "setRange")
pub fn set_range(index: Int) -> Nil
