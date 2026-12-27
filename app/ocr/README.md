# The picture reader's engine

These files let the PFT interpreter read the numbers off a picture of a report **inside the page**. The picture and its text are never sent anywhere: `worker.js` fetches only the files in this folder.

| File | From | Bytes | SHA-256 |
|---|---|---|---|
| `tesseract-core-simd-lstm.js` | naptha/tesseract.js-core 7.0.0 (commit acffef2b66eb) | 89271 | `e48e2f02ddae3716c8dd24bf41cd290d4efa96892d689cdc4013c2545d63f469` |
| `tesseract-core-simd-lstm.wasm` | naptha/tesseract.js-core 7.0.0 (commit acffef2b66eb) | 2857601 | `34e8d50cac216427d86bf397d610fdd9f49492539bbcdfbfccc4eda20c810bea` |
| `tesseract-core-lstm.js` | naptha/tesseract.js-core 7.0.0 (commit acffef2b66eb) | 89261 | `6510efc4e8b45c5465df30679b9911ffe0071cd2ee982fa064e6f5136ef2de85` |
| `tesseract-core-lstm.wasm` | naptha/tesseract.js-core 7.0.0 (commit acffef2b66eb) | 2855361 | `66b17df6e20c5329a17ffa9c202a47eaa3e32500b253d4c7f38e7f2bc01457c3` |
| `eng.traineddata.gz` | naptha/tessdata, `4.0.0_best_int/` (commit 806cd9adc8c6) | 2952873 | `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91` |

The engine is Tesseract compiled to WebAssembly by the Tesseract.js project; the language file is Tesseract's English model. Both repositories carry the Apache License 2.0; `LICENSE` here is the engine's copy. They are copied here unchanged, 26 December 2026. `worker.js` is this project's own: it starts the engine (the SIMD build where the browser has it), reads one picture and returns the words with their positions.

Not packaged in the desktop app, whose security policy allows neither a worker nor WebAssembly.
