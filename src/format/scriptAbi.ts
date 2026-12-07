/** Core numeric script caps v2 modules share (scriptModuleV2, scriptFuelV2). WASM-HOST H26: the v0 import and export
 *  tables went with ABI 0; `version: 0` names the cap set, not an admitted ABI. */
export const SCRIPT_ABI: Readonly<{ version: 0; assemblyscript: "0.28.20"; binaryen: "132.0.0"; maxBytes: 262144; memoryPages: 64; maxFunctions: 512; maxGlobals: 128; maxLocals: 1024; callDepth: 64; }> = Object.freeze({ version: 0, assemblyscript: '0.28.20', binaryen: '132.0.0', maxBytes: 262144, memoryPages: 64, maxFunctions: 512, maxGlobals: 128, maxLocals: 1024, callDepth: 64 });
/** Read-only declared numeric parameters; the host supplies the host-owned calling entity to the query adapter. */
export const SCRIPT_PARAMETER_QUERY = 410;
