# Popup Inventory

A visitor wants to know whether a limited-edition acrylic keyring is still available before crossing town. I built a local inventory prototype for two pop-ups in Seoul and Busan.

**What happens when a sale arrives twice?** I sold the last unit in Seoul, received three more, then resent the first sale. The visitor page still showed **three in Seoul and two in Busan**.

**[Launch the interactive demo](https://taewoo1.github.io/popup-inventory-demo/)** · [Try the six events](#try-the-six-events) · [Follow the requests](#follow-the-requests) · [Run the tests](#run-the-tests)

## What visitors see

| Before the sale | Sold out in Seoul | After restocking |
| --- | --- | --- |
| ![Korean visitor page showing 1 in Seoul and 2 in Busan](opening.png) | ![Korean visitor page showing Seoul sold out and 2 in Busan](sold.png) | ![Korean visitor page showing 3 in Seoul and 2 in Busan](restock.png) |

I captured the Korean visitor page from the local prototype with synthetic inventory. Each view is a fresh page request. An open page needs a refresh to show new stock.

## Try the six events

[Open the demo in your browser](https://taewoo1.github.io/popup-inventory-demo/) and choose English or 한국어. No sign-in or setup is required. To run it offline, use **Download raw file** on [index.html](docs/index.html) and open the saved file.

1. Sell the last keyring. Retry the same sale, then attempt a new sale.
2. Receive three units. Retry the receipt, then send the original sale again.
3. Try reusing an accepted ID with a different store or quantity.

The English and Korean walkthrough runs offline. It simulates requests using the [same inventory logic](example/inventory.mjs) as the standalone Node.js example and selects the matching screen capture. The controls and request inspector are part of the walkthrough.

## Follow the requests

| Event | ID | HTTP | Outcome | Seoul | Busan |
| --- | --- | ---: | --- | ---: | ---: |
| Sell one | S1 | 200 | Applied | 1 → 0 | 2 |
| Retry the sale | S1 | 200 | Replayed | 0 → 0 | 2 |
| Try a new sale | S2 | 409 | Sold out | 0 → 0 | 2 |
| Receive three | R1 | 200 | Applied | 0 → 3 | 2 |
| Retry the receipt | R1 | 200 | Replayed | 3 → 3 | 2 |
| **Retry the first sale after restocking** | **S1** | **200** | **Replayed** | **3 → 3** | **2** |

The last row is the test that matters most. When the shelf is empty, a stock check alone can prevent a second deduction. After restocking, there are three units available to sell. Only the record of S1 tells the handler that this sale already counted.

```http
POST /api/sales
Content-Type: application/json

{"id":"S1","venue":"seoul"}
```

On the first request the handler returns `200` with `{"replayed":false}`. On a matching retry it returns `200` with `{"replayed":true}`. A separate `GET /api/stock` reads the current counts.

- **Match the event first.** Sales and receipts have separate ID histories. Reusing S1 for Busan or changing R1 to four units returns `409`.
- **Check stock for new events.** Each sale takes one unit from its store. Each receipt adds a positive integer quantity of the single item.
- **Record accepted events only.** S2 failed when the store was empty. Sending S2 after restocking can still sell a unit.

## Run the tests

From this directory with Node.js 20 or later, run the [HTTP and inventory tests](example/inventory.test.mjs). No dependencies are required.

```sh
node --test example/inventory.test.mjs
```

The tests include two concurrent requests with different IDs for the last unit. In one Node.js process, one succeeds and the other gets `409`. Seoul ends at zero and Busan stays at two.

To try the [local HTTP server](example/server.mjs), start it in one terminal.

```sh
node example/server.mjs
```

In another terminal, send a sale, a receipt and the delayed retry to a fresh server.

```sh
api=http://127.0.0.1:8787/api
curl -sS "$api/sales" --json '{"id":"S1","venue":"seoul"}'
curl -sS "$api/receipts" --json '{"id":"R1","venue":"seoul","item":"팝업 한정 아크릴 키링 (합성 데이터)","quantity":3}'
curl -sS "$api/sales" --json '{"id":"S1","venue":"seoul"}'
curl -sS "$api/stock"
```

The final response contains `"venues":{"seoul":3,"busan":2}`.

## Scope

This standalone example covers one synthetic item and two venues. Counts and accepted IDs live in memory and reset on restart. The HTTP example serves JSON only. It has no live POS integration, persistent storage or coordination across servers.
