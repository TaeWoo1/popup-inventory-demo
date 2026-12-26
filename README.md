# Popup Inventory

**Can one sale reduce stock twice?** I sold Seoul’s last keyring, restocked three, then sent the same sale again. Seoul still had **3**. Busan kept **2** throughout.

**[Live demo ↗](https://taewoo1.github.io/popup-inventory-demo/)** · [Event log](#follow-the-requests) · [Tests](#run-the-tests)

## What visitors see

**Seoul 1 → 0 → 3** · Busan stays at 2

<img src="restock.png" width="360" alt="Korean visitor page after restocking. Seoul has 3 keyrings and Busan has 2.">

<details>
<summary>See the first two screens</summary>

**Before the sale**

<img src="opening.png" width="360" alt="The visitor page shows one keyring in Seoul and two in Busan.">

**After the sale**

<img src="sold.png" width="360" alt="Seoul is sold out. Busan still has two keyrings.">

</details>

I captured these screens from my local prototype with synthetic stock. Visitors refresh the page to see updated counts.

## Try the six events

[Open the demo](https://taewoo1.github.io/popup-inventory-demo/) in English or 한국어. No sign-in required.

1. Sell the last keyring. Retry that sale, then try a new sale.
2. Receive three keyrings. Retry the receipt, then resend the first sale.
3. Check the final count. **Why are there still three?**

The demo simulates requests in your browser and shows the matching screen capture. It uses the [same inventory logic](example/inventory.mjs) as the Node.js example. For offline use, download the raw [HTML file](docs/index.html) and open it in your browser.

## Follow the requests

The server records each accepted event ID. When sale **S1** arrives again after restocking, the server recognizes it and leaves all three keyrings on the shelf.

| Request | Result | Seoul |
| --- | --- | ---: |
| Sell S1 | Sold | 1 → 0 |
| Retry S1 | Replay | 0 → 0 |
| Sell S2 | Sold out | 0 → 0 |
| Receive R1 | Added 3 | 0 → 3 |
| Retry R1 | Replay | 3 → 3 |
| **Late S1** | **Replay** | **3 → 3** |

Busan stays at **2**. The server returns HTTP `409` for S2 and `200` for the other five requests.

<details>
<summary>Retries and conflicts</summary>

Send `POST /api/sales` with `{"id":"S1","venue":"seoul"}`. The first sale returns `{"replayed":false}`. Matching retries return `{"replayed":true}`. A separate `GET /api/stock` reads the current counts.

- **Check the ID first.** Sales and receipts have separate histories. Try moving S1 to Busan or changing R1 to four units. Both return `409`.
- **Check stock for new events.** A sale removes one unit. A receipt adds a positive whole number of units.
- **Record accepted events only.** S2 failed when Seoul was empty. Sending S2 after restocking can still sell a unit.

</details>

## Run the tests

From the repository root, run the [inventory and HTTP tests](example/inventory.test.mjs) with Node.js 20 or later. No dependencies are required.

```sh
node --test
```

One test sends two different sales for the last keyring at the same time. In one Node.js process, one succeeds and the other gets `409`. Seoul ends at zero and Busan stays at two.

<details>
<summary>Replay the delayed sale with curl</summary>

Start a fresh [local server](example/server.mjs) in one terminal.

```sh
node example/server.mjs
```

In a second terminal, run these commands with curl 7.82 or later.

```sh
api=127.0.0.1:8787/api
sale='{"id":"S1",
"venue":"seoul"}'

curl -sS "$api/sales" \
  --json "$sale"

item='팝업 한정 아크릴 키링'
item="$item (합성 데이터)"
curl -sS --json @- \
  "$api/receipts" <<JSON
{
  "id":"R1",
  "venue":"seoul",
  "item":"$item",
  "quantity":3
}
JSON

curl -sS "$api/sales" \
  --json "$sale"
curl -sS "$api/stock"
```

The last sale returns `{"replayed":true}`. The final stock response includes `"venues":{"seoul":3,"busan":2}`.

</details>

## Scope

This example tracks one synthetic item at two venues. Stock and accepted IDs reset when the process restarts. The local HTTP server serves JSON only. It has no live POS connection, persistent storage or coordination across servers.
