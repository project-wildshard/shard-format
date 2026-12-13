import { expect, test } from 'vitest';
import { GRAPH_ADMISSION_LIMITS, graphAdmissionErrors, validateGraph } from './materialGraph.ts';

test('array length stays outside JSON byte and node counts at exact limits', () => {
  const exact = ['x'.repeat(GRAPH_ADMISSION_LIMITS.bytes - 4)];
  expect(new TextEncoder().encode(JSON.stringify(exact))).toHaveLength(GRAPH_ADMISSION_LIMITS.bytes);
  expect(graphAdmissionErrors(exact)).toEqual([]);
  expect(graphAdmissionErrors([`${exact[0]}x`])).toEqual(['graph: JSON byte size exceeds admission cap']);
  expect(graphAdmissionErrors({ nodes: [0, 1] }, 2)).toEqual([]);
  expect(graphAdmissionErrors({ nodes: [0, 1] }, 1)).toEqual(['budget: 2 nodes (at most 1); all nested nodes counted']);
  // Ordinary objects' length properties are real data, not array bookkeeping.
  expect(graphAdmissionErrors({ nodes: { length: 0, first: 1 } }, 1)).toEqual(['budget: 2 nodes (at most 1); all nested nodes counted']);
});

test('sparse and extended arrays retain the original structural refusal', () => {
  const sparse: number[] = []; sparse.length = 1;
  expect(graphAdmissionErrors(sparse)).toEqual(['graph: sparse JSON arrays refused']);
  const extended = [0]; Object.defineProperty(extended, 'extra', { value: 1, enumerable: true });
  expect(graphAdmissionErrors(extended)).toEqual(['graph: sparse JSON arrays refused']);
  const symbolic = [0]; Object.defineProperty(symbolic, Symbol('hidden'), { value: 1 });
  expect(graphAdmissionErrors(symbolic)).toEqual(['graph: plain JSON data required']);
});

test('descriptor admission never invokes getters or toJSON and rejects hidden fields', () => {
  let calls = 0;
  const accessor = Object.defineProperty({}, 'field', { enumerable: true, get: () => { calls++; return 1; } });
  expect(graphAdmissionErrors(accessor)).toEqual(['graph: JSON accessors and hidden properties refused']);
  const hidden = Object.defineProperty({}, 'field', { value: 1 });
  expect(graphAdmissionErrors(hidden)).toEqual(['graph: JSON accessors and hidden properties refused']);
  expect(graphAdmissionErrors({ toJSON: () => { calls++; return null; } })).toEqual(['graph: plain JSON data required']);
  expect(calls).toBe(0);
});

test('depth, active cycles and finite-number fences remain independent', () => {
  let value: unknown = 0;
  for (let depth = 0; depth < GRAPH_ADMISSION_LIMITS.depth; depth++) value = [value];
  expect(graphAdmissionErrors(value)).toEqual([]);
  expect(graphAdmissionErrors([value])).toEqual(['graph: JSON depth exceeds admission cap']);
  const cyclic: { self?: object } = {}; cyclic.self = cyclic;
  expect(graphAdmissionErrors(cyclic)).toEqual(['graph: JSON cycle refused']);
  const shared = { value: 1 };
  expect(graphAdmissionErrors([shared, shared])).toEqual([]);
  for (const invalid of [Number.NaN, Infinity, -Infinity, -0]) expect(graphAdmissionErrors([invalid])).toEqual(['graph: finite JSON numbers required']);
});


test.each(['repeat', 'é🌿', 'quote"\\\n', '\uD800'])('repeated string bytes count each occurrence exactly (%s)', word => {
  const shared = { op: word, in: [word, word] };
  const value = { nodes: Array.from({ length: 80 }, () => shared), pad: '' };
  const bytes = (): number => new TextEncoder().encode(JSON.stringify(value)).length;
  value.pad = 'x'.repeat(GRAPH_ADMISSION_LIMITS.bytes - bytes());
  expect(bytes()).toBe(GRAPH_ADMISSION_LIMITS.bytes);
  expect(graphAdmissionErrors(value, 80)).toEqual([]);
  expect(graphAdmissionErrors(value, 79)).toEqual(['budget: 80 nodes (at most 79); all nested nodes counted']);
  value.pad += 'x';
  expect(bytes()).toBe(GRAPH_ADMISSION_LIMITS.bytes + 1);
  expect(graphAdmissionErrors(value, 80)).toEqual(['graph: JSON byte size exceeds admission cap']);
  // Every call observes the current input; successful admissions cannot conceal later shape changes.
  value.pad = '';
  Object.defineProperty(shared, 'hidden', { value: word });
  expect(graphAdmissionErrors(value, 80)).toEqual(['graph: JSON accessors and hidden properties refused']);
});

test('viewRay is a post input: a world direction for sky detail, refused on a mesh', (): void => {
  const post = { version: 1, kind: 'post', nodes: { scene: { op: 'sceneColour' }, rgb: { op: 'swizzle', in: ['scene'], mask: 'xyz' }, ray: { op: 'viewRay' }, up: { op: 'swizzle', in: ['ray'], mask: 'y' }, out: { op: 'mul', in: ['rgb', 'up'] } }, stages: { post: { colour: 'out' } } };
  const admitted = validateGraph(post);
  expect(admitted.ok ? [] : admitted.errors).toEqual([]);
  const mesh = { version: 1, kind: 'material', nodes: { ray: { op: 'viewRay' } }, stages: { fragment: { colour: 'ray' } } };
  const refused = validateGraph(mesh);
  expect(refused.ok).toBe(false);
});

// HOST-AUDIT HA12: Pine's undergrowth tints its back-light by the key light in its ambient stage (where `sunColour`
// can't run) and fades around the player; both were params its cover field wrote each frame
test('keyLightColour and viewerPosition are inputs in every mesh place, the ambient stage included', (): void => {
  const lit = { version: 1, kind: 'material', model: 'standard',
    nodes: { sun: { op: 'sunColour' }, key: { op: 'keyLightColour' }, irr: { op: 'irradiance' }, amb: { op: 'mul', in: ['irr', 'key'] },
      viewer: { op: 'viewerPosition' }, origin: { op: 'objectOrigin' }, gap: { op: 'sub', in: ['origin', 'viewer'] },
      far: { op: 'length', in: ['gap'] }, fade: { op: 'smoothstep', in: [40, 60, 'far'] },
      local: { op: 'positionLocal' }, offset: { op: 'mul', in: ['local', 'fade'] }, white: { op: 'const', value: [1, 1, 1] } },
    stages: { 'vertex.offset': { offset: 'offset' }, surface: { colour: 'white' }, lighting: { sun: 'sun', ambient: 'amb' } } };
  const admitted = validateGraph(lit);
  expect(admitted.ok ? [] : admitted.errors).toEqual([]);
});

// HOST-AUDIT HA12 (cabin life, `hearth`): Pine's hearth smoke read the sky's lamp curve and night as params its forest
// page wrote each frame; as inputs, a look on generic scene rows reads them itself
test('lampLevel and nightLevel are float inputs in every place', (): void => {
  const smoke = { version: 1, kind: 'material', model: 'unlit',
    nodes: { lamps: { op: 'lampLevel' }, night: { op: 'nightLevel' }, dim: { op: 'mul', in: ['night', 0.8] },
      shade: { op: 'sub', in: [1, 'dim'] }, glow: { op: 'mul', in: ['lamps', 'shade'] }, key: { op: 'keyLightColour' },
      colour: { op: 'mul', in: ['key', 'glow'] } },
    stages: { surface: { colour: 'colour' } } };
  const admitted = validateGraph(smoke);
  expect(admitted.ok ? [] : admitted.errors).toEqual([]);
});
