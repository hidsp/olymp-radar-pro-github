import variant from '@jitl/quickjs-wasmfile-release-sync';
import wasmLocation from '@jitl/quickjs-wasmfile-release-sync/wasm?url';
import {
  newVariant,
  newQuickJSWASMModuleFromVariant,
  shouldInterruptAfterDeadline,
} from 'quickjs-emscripten-core';
self.onmessage = async ({ data }) => {
  try {
    const engine = await newQuickJSWASMModuleFromVariant(newVariant(variant, { wasmLocation }));
    const result = engine.evalCode(String(data), {
      memoryLimitBytes: 12 * 1024 * 1024,
      shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 1200),
    });
    self.postMessage(String(JSON.stringify(result) ?? result).slice(0, 6000));
  } catch (err) {
    self.postMessage('Ошибка · ' + String(err).slice(0, 500));
  }
};
