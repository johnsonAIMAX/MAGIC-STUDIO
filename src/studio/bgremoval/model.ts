/*
 * Background-removal model: ISNet, int8-quantised ONNX export, published as chenjindu/isnet-web.
 *
 * Licence: declared Apache-2.0 on the model card ("Apache-2.0 (model weights and code)").
 * The card does not name its source weights; its pre/post-processing matches the official IS-Net
 * (xuebinqin/DIS, code Apache-2.0). See public/licenses/THIRD_PARTY_NOTICES.txt.
 *
 * The model is fetched from Hugging Face only when 「AI 去背」 is first used. Only the model is
 * downloaded; product photos never leave the device. Each part is verified against its SHA-256 and
 * then kept in Cache Storage, so later uses work without downloading again.
 */

/** Pinned to an exact commit, so the weights cannot change underneath the app. */
export const MODEL_REVISION = 'cda7d26ab33047a109639812bee5fe6a3c2f8a0d'
export const MODEL_BASE_URL = `https://huggingface.co/chenjindu/isnet-web/resolve/${MODEL_REVISION}/`

/** SHA-256 of each part, from the Hugging Face API (lfs.oid) for this revision. */
export const MODEL_PARTS = [
  { name: 'isnet-w8.part00', bytes: 20_971_520, sha256: '4a9400b963ab3c6b6458026afe0e5e0d0d62b5a80d9373ea9b292835df3b3081' },
  { name: 'isnet-w8.part01', bytes: 20_971_520, sha256: '0486a7019b37b985504a70ecbe378b103feb1555bc43c0bc543c703503a98296' },
  { name: 'isnet-w8.part02', bytes: 4_771_450, sha256: '84fa00f9b72f85fb6af7833c54560d635cc05d0dfad7bce6ce623145fe6acc27' },
] as const

export const MODEL_TOTAL_BYTES = MODEL_PARTS.reduce((sum, p) => sum + p.bytes, 0)

/** Cache Storage bucket. Bump the suffix if the model ever changes. */
export const MODEL_CACHE = `magic-studio-isnet-${MODEL_REVISION.slice(0, 7)}`

/** IS-Net works on a fixed 1024 × 1024 input; the mask is scaled back to the photo's full size. */
export const MODEL_INPUT_SIZE = 1024

/**
 * The cutout is always produced at the photo's ORIGINAL resolution (never silently reduced).
 * Above this many pixels the device would likely run out of memory, so the user is told instead.
 */
export const MAX_SOURCE_PIXELS = 50_000_000
