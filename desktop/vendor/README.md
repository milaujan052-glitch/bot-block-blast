`koffi.node` comes from `@koromix/koffi-win32-x64@3.5.1` (MIT, see KOFFI-LICENSE.txt).
The Windows desktop process uses its Node-API bindings for User32 and GDI.
To verify the binary from the npm package, run in a temporary directory:

```sh
npm pack --ignore-scripts @koromix/koffi-win32-x64@3.5.1
tar xOf koromix-koffi-win32-x64-3.5.1.tgz package/win32_x64/koffi.node | sha256sum
```

Expected SHA-256: 196305a93e64abcdbf4eec855df93546903c2dc31c511e076e609c9ceb7856e1
