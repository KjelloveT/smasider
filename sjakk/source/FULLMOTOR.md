# Stockfish 19.0.2 Full Single

Stockfish og Stockfish.js er GNU GPL versjon 3. Sjå COPYING og lisensmerknadene i det umodifiserte kjeldearkivet. Det offisielle fullnettet `nn-1a298aa575a0.nnue` har CC0-løyve. Kjelda er den same tagga Stockfish.js-kjelda som for Lite, med fullnettet i staden for Lite-nettet. Det er éin nettlesartråd. Runtime blir henta fyrst etter at brukaren vel Full. Filene til spelet blir leverte frå same nettstad.

## Bygg frå kjelde

Pakk ut `stockfish-js-19.0.2.tar.gz`. Legg `nn-1a298aa575a0.nnue` i `src/` i den utpakka Stockfish-mappa. Med Emscripten 6.0.9 og Node.js, køyr:

```sh
npm install --ignore-scripts --no-audit --no-fund
node build.js --single-threaded --no-split --strict-em-check --do-not-verify-nets
```

Dei ferdige filene er `src/stockfish-19-single.js` og `src/stockfish-19-single.wasm`. Byggjeskriptet i kjeldearkivet inneheld kompilatorflagga. Sjå [utgjeving v19.0.2](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2) og [det offisielle nettet](https://tests.stockfishchess.org/api/nn/nn-1a298aa575a0.nnue). Sjekksummane for distribuerte filer ligg i `install-full.py`.

I ei Vyrdepil-arbeidskopi køyrer du `python3 sjakk/source/install-full.py` for å leggje inn dei stadfesta utgjevingsfilene og lage den separate kjeldenedlastinga. Gje skriptet ei lokal mappe med dei tre originalfilene dersom dei alt er henta. Dersom primærkjeldane er utilgjengelege, prøver skriptet den offisielle npm-utgjevinga og Stockfish sitt LFS-arkiv. Den same SHA-256 må stemme for kvar fil, uansett opphavsstad. Køyr så `node sjakk/source/build-cache.mjs`. Lite-pakka kan køyrast åleine frå ein lokal nettstad.
