# Projections may ask for ground heights (WASM-HOST H13)

Nalati's weather reads the ground under a dozen points in one request
(its strike pick and its GET LOW test), and Pine's perch reads it too.
A v1 return program asks its host synchronously; the v2 project lane
had no way to ask at all. A row that declares `queries: ['groundHeight']`
now gets the same miss and reply banks the numeric frame has (kinds 11,
12 and 13): the guest records each height it lacks, the owner host
answers every one, and the request runs again (8 rounds at most). Rows
without `queries` keep the frame and ioBytes they had.

## Batches (same day)

The weather host projects the same step once per other listener (34
calls on Nalati's steady tick, H21), and the chapter host runs one
carried round per seat. A projection that declares `batch: {requests,
rows}` answers up to `requests` independent requests in one call: each
request names its signal and its slice of sparse field rows in three
parameters, and each output row carries its request index. Rows
without `batch` keep their frame.

## Weather programs carry a candidate

The weather reaction rows (`WeatherReactionsSchema`) were the one
return-program document without a `v2` slot. They now take an optional
ABI-2 candidate beside the ABI-1 witness, checked by the projection
schema, so a shard's weather program can move to v2 (and batch its
broadcast) in the same release. `weather-reactions-v2.test.ts` keeps a
row without one, keeps a well-formed one and refuses a malformed one.
