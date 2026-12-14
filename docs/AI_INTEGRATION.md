# AI integration

The model explains a calculation. It does not produce one.

## Configuration

Set these on the API process. They are read by `backend/app/core/config.py`.

| Variable | Role |
| --- | --- |
| `ANTHROPIC_API_KEY` | Server credential. Empty means the model is not called. |
| `ANTHROPIC_MODEL` | Model id. Default `claude-sonnet-4-5`. |
| `AI_PROVIDER` | `auto`, `anthropic`, `demo`, or `rules`. Default `auto`. |
| `NEXT_PUBLIC_APP_URL` | Server-side app URL. It is not a secret and it is not sent to the browser as a key. |
| `AI_TIMEOUT_SECONDS` | Default 20. |
| `AI_RETRIES` | Extra attempts after a timeout, rate limit, or connection error. Default 2. |
| `RATE_LIMIT_PER_MINUTE` | Process-local cap on model calls. Default 20. |
| `MAX_REQUEST_BYTES` | Rejects a write whose `Content-Length` is larger. Default 80000. |

Install the SDK with `pip install -e ".[ai]"`. Tests inject a fake client and do not call the network.

`auto` uses Claude when the key is present, including for a fictional demo. Without a key, a fictional profile gets `source: demo` and any other profile gets `source: rules`. `anthropic` without a key falls back the same way. The fallback is never labeled `ai`.

## What is sent

`build_prompt` sends the industry, business model, size band, goal, challenge ids, which practices are on, whether the main financial fields are known, the opportunity ids already discovered, the missing-field names, and the free-text description inside `untrusted_business_description`. It does not send customer names. The description is data. The system prompt tells the model to ignore instructions inside it.

## What must come back

One JSON object with `executive_summary`, `strengths`, `challenges`, `opportunity_notes`, `quick_wins`, `strategic`, `recommendations`, `industry_examples`, `experiments`, `success_metrics`, `risks`, and `missing_information`. Each note uses an `opportunity_id` from the analysis. Unknown ids are dropped. HTML tags are stripped. The prompt forbids digits because the screen renders money from the engine. If any digit remains, or the summary is empty, the response is rejected with `unsupported_financial_claims` and the user sees the rule text with `source: unavailable`.

## Failures

Timeouts, rate limits, and invalid JSON keep the financial analysis and set `error_code` to `ai_unavailable`, `rate_limited`, or `invalid_ai_response`. The analysis screen can retry the narrative without repeating the assessment. Identical calls are cached in memory for ten minutes, keyed by profile id, update time, analysis id, language, and model. The rate limit is a process-local token bucket. It resets on restart and does not coordinate across instances. A public deployment needs a gateway or a shared limiter in front of the API.

The API does not log the business payload. `GET /api/health` returns `ai_configured` as a boolean and does not return the key, the prompt, or a stack trace.
