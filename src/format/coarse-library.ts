/** The file kinds a coarse tile may share with the library (meta ZONE-SIZE-LIMITS D3): images, not models. */
const LIBRARY_IMAGE_KINDS: ReadonlySet<string> = new Set(['image', 'ktx2'])

/** True when a coarse tile's closure names a library file that is not an image (a model, a script): refused. */
export function coarseLibraryModel(
  roots: Iterable<string>,
  library: ReadonlySet<string>,
  kindOf: (ref: string) => string | undefined,
): boolean {
  for (const ref of roots) {
    if (library.has(ref) && !LIBRARY_IMAGE_KINDS.has(kindOf(ref) ?? '')) {
      return true
    }
  }
  return false
}
